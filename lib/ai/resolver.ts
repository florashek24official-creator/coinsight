import { parseRupeesToPaise } from "../finance/money";
import type { AiExtractedTransaction } from "../validations/ai-transactions";
import type { AccountType, CategoryType } from "../../src/types/database.types";

export interface ResolvableAccount {
  id: string;
  name: string;
  account_type: AccountType;
  institution: string | null;
  currency: string;
  is_active: boolean;
}

export interface ResolvableCategory {
  id: string;
  name: string;
  type: CategoryType;
  is_active: boolean;
}

export interface ResolvedAiTransactionPreview {
  clientItemId: string;
  transactionType: "income" | "expense" | "transfer" | "unknown";
  amountRupees: string;
  currency: string;
  merchant: string;
  description: string;
  transactionDate: string;
  accountId: string | null;
  fromAccountId: string | null;
  toAccountId: string | null;
  categoryId: string | null;
  accountHint: string | null;
  fromAccountHint: string | null;
  toAccountHint: string | null;
  categorySuggestion: string | null;
  confidence: number;
  unresolvedFields: string[];
  requiresClarification: boolean;
  clarificationMessages: string[];
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripGenericAccountWords(normalized: string): string {
  return normalized
    .replace(
      /\b(account|acc|a\/c|bank|card|credit|debit|wallet|cash|my|the|in|from|to|using|via)\b/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

export interface AccountMatchResult {
  matchedAccountId: string | null;
  ambiguousAccountNames: string[];
}

export function matchAccountDeterministically(
  hint: string | null | undefined,
  accounts: ResolvableAccount[],
  preferredType?: AccountType
): AccountMatchResult {
  const activeAccounts = accounts.filter((a) => a.is_active);
  const rawNorm = normalizeText(hint);
  if (!rawNorm || activeAccounts.length === 0) {
    return { matchedAccountId: null, ambiguousAccountNames: [] };
  }

  const wantsCreditCard =
    preferredType === "credit_card" ||
    /\bcredit\s*card\b|\bcc\b/.test(rawNorm);
  const wantsCash =
    preferredType === "cash" || rawNorm === "cash" || /\bin\s+cash\b/.test(rawNorm);
  const wantsWallet = preferredType === "wallet" || /\bwallet\b/.test(rawNorm);

  // 1. Exact normalized account name match
  const exactMatches = activeAccounts.filter(
    (a) => normalizeText(a.name) === rawNorm
  );
  if (exactMatches.length === 1) {
    return {
      matchedAccountId: exactMatches[0].id,
      ambiguousAccountNames: [],
    };
  }
  if (exactMatches.length > 1) {
    return {
      matchedAccountId: null,
      ambiguousAccountNames: exactMatches.map((a) => a.name),
    };
  }

  // 2. Core keyword / institution / substring matching
  const coreHint = stripGenericAccountWords(rawNorm);
  let candidates = activeAccounts.filter((acc) => {
    const nameNorm = normalizeText(acc.name);
    const instNorm = normalizeText(acc.institution);

    if (wantsCreditCard && acc.account_type !== "credit_card") return false;
    if (wantsCash && acc.account_type !== "cash" && !nameNorm.includes("cash")) {
      return false;
    }
    if (wantsWallet && acc.account_type !== "wallet" && !nameNorm.includes("wallet")) {
      return false;
    }

    if (coreHint) {
      const tokens = coreHint.split(" ").filter((t) => t.length >= 2);
      const haystack = `${nameNorm} ${instNorm}`.trim();
      return (
        haystack.includes(coreHint) ||
        (tokens.length > 0 && tokens.every((t) => haystack.includes(t)))
      );
    }

    // No core keyword (e.g. hint was just "cash" or "credit card" or "wallet")
    return wantsCreditCard || wantsCash || wantsWallet;
  });

  // Fallback without type restriction if strict type filter found nothing
  if (candidates.length === 0 && coreHint) {
    candidates = activeAccounts.filter((acc) => {
      const haystack = `${normalizeText(acc.name)} ${normalizeText(acc.institution)}`;
      return haystack.includes(coreHint);
    });
  }

  if (candidates.length === 1) {
    return {
      matchedAccountId: candidates[0].id,
      ambiguousAccountNames: [],
    };
  }
  if (candidates.length > 1) {
    return {
      matchedAccountId: null,
      ambiguousAccountNames: candidates.map((a) => a.name),
    };
  }

  return { matchedAccountId: null, ambiguousAccountNames: [] };
}

export function matchCategoryDeterministically(
  suggestion: string | null | undefined,
  transactionType: "income" | "expense",
  categories: ResolvableCategory[]
): string | null {
  const compatible = categories.filter(
    (c) => c.is_active && c.type === transactionType
  );
  const norm = normalizeText(suggestion);
  if (!norm || compatible.length === 0) return null;

  // 1. Exact match
  const exact = compatible.find((c) => normalizeText(c.name) === norm);
  if (exact) return exact.id;

  // 2. Substring / token match
  const tokens = norm.split(" ").filter((t) => t.length >= 3);
  const partialMatches = compatible.filter((c) => {
    const cname = normalizeText(c.name);
    return (
      cname.includes(norm) ||
      norm.includes(cname) ||
      (tokens.length > 0 && tokens.some((t) => cname.includes(t)))
    );
  });

  if (partialMatches.length === 1) {
    return partialMatches[0].id;
  }

  return null;
}

export function resolveExtractedTransactions(
  extracted: AiExtractedTransaction[],
  accounts: ResolvableAccount[],
  categories: ResolvableCategory[],
  todayDateStr: string
): ResolvedAiTransactionPreview[] {
  return extracted.map((item, idx) => {
    const unresolvedFields: string[] = [];
    const clarificationMessages: string[] = [];

    if (item.requires_clarification && item.clarification_question) {
      clarificationMessages.push(item.clarification_question);
    }

    // Validate amount string using strict paise parser (never invent amount)
    let amountRupees = "";
    if (item.amount_rupees) {
      const parsed = parseRupeesToPaise(item.amount_rupees);
      if (parsed.success && parsed.paiseBigInt > BigInt(0)) {
        amountRupees = item.amount_rupees.trim();
      } else {
        unresolvedFields.push("amount");
        clarificationMessages.push("Please enter a valid positive amount.");
      }
    } else {
      unresolvedFields.push("amount");
      if (!item.clarification_question) {
        clarificationMessages.push("Amount was not specified.");
      }
    }

    // Validate date (never assume unspecified date; mark unresolved if null)
    let transactionDate = "";
    if (
      item.transaction_date &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.transaction_date)
    ) {
      transactionDate = item.transaction_date;
    } else {
      unresolvedFields.push("transactionDate");
      transactionDate = todayDateStr;
      clarificationMessages.push(
        "Transaction date was not specified — defaulted to today for review."
      );
    }

    const txType = item.transaction_type;
    if (txType === "unknown") {
      unresolvedFields.push("transactionType");
      clarificationMessages.push(
        "Could not determine whether this is an expense, income, or transfer."
      );
    }

    let accountId: string | null = null;
    let fromAccountId: string | null = null;
    let toAccountId: string | null = null;
    let categoryId: string | null = null;

    if (txType === "transfer") {
      const fromMatch = matchAccountDeterministically(
        item.from_account_hint,
        accounts
      );
      const toMatch = matchAccountDeterministically(
        item.to_account_hint,
        accounts
      );

      fromAccountId = fromMatch.matchedAccountId;
      toAccountId = toMatch.matchedAccountId;

      if (!fromAccountId) {
        unresolvedFields.push("fromAccountId");
        if (fromMatch.ambiguousAccountNames.length > 1) {
          clarificationMessages.push(
            `Multiple source accounts match "${item.from_account_hint}": ${fromMatch.ambiguousAccountNames.join(", ")}. Please select one.`
          );
        } else {
          clarificationMessages.push("Please select the source account.");
        }
      }

      if (!toAccountId) {
        unresolvedFields.push("toAccountId");
        if (toMatch.ambiguousAccountNames.length > 1) {
          clarificationMessages.push(
            `Multiple destination accounts match "${item.to_account_hint}": ${toMatch.ambiguousAccountNames.join(", ")}. Please select one.`
          );
        } else {
          clarificationMessages.push("Please select the destination account.");
        }
      }

      if (fromAccountId && toAccountId) {
        if (fromAccountId === toAccountId) {
          unresolvedFields.push("toAccountId");
          clarificationMessages.push(
            "Source and destination accounts cannot be the same."
          );
          toAccountId = null;
        } else {
          const fromAcc = accounts.find((a) => a.id === fromAccountId);
          const toAcc = accounts.find((a) => a.id === toAccountId);
          if (fromAcc && toAcc && fromAcc.currency !== toAcc.currency) {
            unresolvedFields.push("toAccountId");
            clarificationMessages.push(
              `Transfers require matching currencies (${fromAcc.currency} vs ${toAcc.currency}).`
            );
            toAccountId = null;
          }
        }
      }
    } else if (txType === "income" || txType === "expense") {
      const accMatch = matchAccountDeterministically(item.account_hint, accounts);
      accountId = accMatch.matchedAccountId;

      if (!accountId) {
        unresolvedFields.push("accountId");
        if (accMatch.ambiguousAccountNames.length > 1) {
          clarificationMessages.push(
            `Multiple accounts match "${item.account_hint}": ${accMatch.ambiguousAccountNames.join(", ")}. Please select one.`
          );
        } else {
          clarificationMessages.push("Please select an account.");
        }
      }

      categoryId = matchCategoryDeterministically(
        item.category_suggestion,
        txType,
        categories
      );
      if (!categoryId && item.category_suggestion) {
        unresolvedFields.push("categoryId");
      }
    }

    return {
      clientItemId: `ai-item-${idx + 1}`,
      transactionType: txType,
      amountRupees,
      currency: item.currency || "INR",
      merchant: item.merchant ?? "",
      description: item.description ?? "",
      transactionDate,
      accountId,
      fromAccountId,
      toAccountId,
      categoryId,
      accountHint: item.account_hint,
      fromAccountHint: item.from_account_hint,
      toAccountHint: item.to_account_hint,
      categorySuggestion: item.category_suggestion,
      confidence: item.confidence,
      unresolvedFields: Array.from(new Set(unresolvedFields)),
      requiresClarification:
        item.requires_clarification || unresolvedFields.length > 0,
      clarificationMessages: Array.from(new Set(clarificationMessages)),
    };
  });
}
