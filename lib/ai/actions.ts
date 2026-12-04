"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { parseRupeesToPaise } from "@/lib/finance/money";
import {
  confirmAiTransactionsRequestSchema,
  type ConfirmAiTransactionsRequest,
} from "@/lib/validations/ai-transactions";
import { checkAndClaimIdempotencyKey } from "./rate-limit";

export interface ConfirmAiTransactionsResult {
  success: boolean;
  savedCount: number;
  createdTransactionIds: string[];
  createdTransferIds: string[];
  error?: string;
}

/**
 * Step B of AI Transaction Entry:
 * Re-validates every edited preview on the server, verifies user ownership & active status
 * of all accounts/categories, converts rupees to integer paise safely, and writes via
 * Coinsight's existing `transactions` (source='ai') and `transfers` tables.
 */
export async function confirmAiTransactionsAction(
  rawInput: ConfirmAiTransactionsRequest
): Promise<ConfirmAiTransactionsResult> {
  const user = await requireAuth();

  const validation = confirmAiTransactionsRequestSchema.safeParse(rawInput);
  if (!validation.success) {
    return {
      success: false,
      savedCount: 0,
      createdTransactionIds: [],
      createdTransferIds: [],
      error: "Please fix invalid or missing fields in the transaction preview.",
    };
  }

  const { idempotencyKey, items } = validation.data;

  // Claim idempotency key to prevent duplicate saves on double-clicks
  const claimed = await checkAndClaimIdempotencyKey(user.id, idempotencyKey);
  if (!claimed) {
    return {
      success: false,
      savedCount: 0,
      createdTransactionIds: [],
      createdTransferIds: [],
      error: "This transaction batch has already been submitted.",
    };
  }

  const supabase = await createClient();

  // Load user's active accounts and categories for strict ownership & compatibility checks
  const [accountsRes, categoriesRes] = await Promise.all([
    supabase
      .from("accounts")
      .select("id, name, account_type, currency, is_active")
      .eq("user_id", user.id),
    supabase
      .from("categories")
      .select("id, type, is_active")
      .eq("user_id", user.id),
  ]);

  if (accountsRes.error || categoriesRes.error) {
    return {
      success: false,
      savedCount: 0,
      createdTransactionIds: [],
      createdTransferIds: [],
      error: "Failed to verify account and category ownership.",
    };
  }

  const accountMap = new Map(
    (accountsRes.data ?? []).map((a) => [a.id, a])
  );
  const categoryMap = new Map(
    (categoriesRes.data ?? []).map((c) => [c.id, c])
  );

  // Pre-validate every item before inserting anything
  const txInserts: Array<{
    user_id: string;
    account_id: string;
    category_id: string | null;
    type: "income" | "expense";
    amount: number;
    description: string | null;
    merchant: string | null;
    transaction_date: string;
    notes: string | null;
    source: "ai";
  }> = [];

  const transferInserts: Array<{
    user_id: string;
    from_account_id: string;
    to_account_id: string;
    currency: string;
    amount: number;
    transfer_date: string;
    description: string | null;
    notes: string | null;
  }> = [];

  for (const item of items) {
    const parsedMoney = parseRupeesToPaise(item.amountRupees);
    if (!parsedMoney.success || parsedMoney.paise <= 0) {
      return {
        success: false,
        savedCount: 0,
        createdTransactionIds: [],
        createdTransferIds: [],
        error: parsedMoney.success
          ? "Transaction amount must be greater than zero."
          : parsedMoney.error,
      };
    }

    if (item.transactionType === "transfer") {
      const fromAcc = accountMap.get(item.fromAccountId);
      const toAcc = accountMap.get(item.toAccountId);

      if (!fromAcc || !fromAcc.is_active) {
        return {
          success: false,
          savedCount: 0,
          createdTransactionIds: [],
          createdTransferIds: [],
          error: "Selected source account is invalid or archived.",
        };
      }
      if (!toAcc || !toAcc.is_active) {
        return {
          success: false,
          savedCount: 0,
          createdTransactionIds: [],
          createdTransferIds: [],
          error: "Selected destination account is invalid or archived.",
        };
      }
      if (fromAcc.currency !== toAcc.currency) {
        return {
          success: false,
          savedCount: 0,
          createdTransactionIds: [],
          createdTransferIds: [],
          error: `Transfers require matching account currencies (${fromAcc.currency} vs ${toAcc.currency}).`,
        };
      }

      transferInserts.push({
        user_id: user.id,
        from_account_id: fromAcc.id,
        to_account_id: toAcc.id,
        currency: fromAcc.currency,
        amount: parsedMoney.paise,
        transfer_date: item.transactionDate,
        description: item.description || null,
        notes: item.notes || null,
      });
    } else {
      const acc = accountMap.get(item.accountId);
      if (!acc || !acc.is_active) {
        return {
          success: false,
          savedCount: 0,
          createdTransactionIds: [],
          createdTransferIds: [],
          error: "Selected account is invalid or archived.",
        };
      }

      if (item.categoryId) {
        const cat = categoryMap.get(item.categoryId);
        if (!cat || cat.is_active === false) {
          return {
            success: false,
            savedCount: 0,
            createdTransactionIds: [],
            createdTransferIds: [],
            error: "Selected category is invalid or archived.",
          };
        }
        if (cat.type !== item.transactionType) {
          return {
            success: false,
            savedCount: 0,
            createdTransactionIds: [],
            createdTransferIds: [],
            error: `Category type mismatch: cannot assign ${cat.type} category to ${item.transactionType}.`,
          };
        }
      }

      txInserts.push({
        user_id: user.id,
        account_id: acc.id,
        category_id: item.categoryId || null,
        type: item.transactionType,
        amount: parsedMoney.paise,
        description: item.description || null,
        merchant: item.merchant || null,
        transaction_date: item.transactionDate,
        notes: item.notes || null,
        source: "ai",
      });
    }
  }

  const createdTransactionIds: string[] = [];
  const createdTransferIds: string[] = [];

  if (txInserts.length > 0) {
    const { data: insertedTx, error: txErr } = await supabase
      .from("transactions")
      .insert(txInserts)
      .select("id");

    if (txErr) {
      return {
        success: false,
        savedCount: 0,
        createdTransactionIds: [],
        createdTransferIds: [],
        error: "Failed to save transactions. Please verify your entries and try again.",
      };
    }

    for (const row of insertedTx ?? []) {
      createdTransactionIds.push(row.id);
    }
  }

  if (transferInserts.length > 0) {
    const { data: insertedTr, error: trErr } = await supabase
      .from("transfers")
      .insert(transferInserts)
      .select("id");

    if (trErr) {
      return {
        success: false,
        savedCount: createdTransactionIds.length,
        createdTransactionIds,
        createdTransferIds: [],
        error: "Failed to save transfer. Please verify your source and destination accounts.",
      };
    }

    for (const row of insertedTr ?? []) {
      createdTransferIds.push(row.id);
    }
  }

  revalidatePath("/transactions");
  revalidatePath("/categories");
  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
  revalidatePath("/cash-flow");

  return {
    success: true,
    savedCount: createdTransactionIds.length + createdTransferIds.length,
    createdTransactionIds,
    createdTransferIds,
  };
}
