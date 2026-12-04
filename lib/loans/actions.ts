"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseRupeesToPaise } from "@/lib/finance/money";
import {
  loanContactSchema,
  loanDisburseFormSchema,
  loanFormSchema,
  loanMetadataUpdateSchema,
  loanRepaymentFormSchema,
  loanReversalFormSchema,
  type LoanContactFormData,
  type LoanDisburseFormData,
  type LoanFormData,
  type LoanMetadataUpdateFormData,
  type LoanRepaymentFormData,
  type LoanReversalFormData,
} from "@/lib/validations/loans";
import { calculateLoanInterest } from "./interest";
import type {
  LoanContact,
  LoanDisbursement,
  LoanPrincipalMovement,
  LoanRepayment,
  LoanSummary,
} from "@/src/types/database.types";

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

export interface LoansFilterOptions {
  type?: "all" | "lent" | "borrowed";
  status?: "all" | "active" | "partially_paid" | "settled" | "closed" | "overdue";
  contactId?: string;
  searchQuery?: string;
}

export interface LoansOverviewMetrics {
  totalLentPaise: bigint;
  totalBorrowedPaise: bigint;
  outstandingLentPaise: bigint;
  outstandingBorrowedPaise: bigint;
  totalInterestReceivedPaise: bigint;
  totalInterestPaidPaise: bigint;
  activeLoansCount: number;
  overdueLoansCount: number;
  settledLoansCount: number;
}

/**
 * Fetches all loan summaries for the authenticated user with optional filtering.
 */
export async function getLoansAction(
  filters?: LoansFilterOptions
): Promise<ActionResult<LoanSummary[]>> {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required to view loans." };
    }

    let query = supabase
      .from("loan_summaries")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (filters?.type && filters.type !== "all") {
      query = query.eq("type", filters.type);
    }

    if (filters?.contactId) {
      query = query.eq("contact_id", filters.contactId);
    }

    if (filters?.status && filters.status !== "all") {
      if (filters.status === "overdue") {
        query = query.eq("is_overdue", true);
      } else {
        query = query.eq("status", filters.status);
      }
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    let result = (data || []) as LoanSummary[];

    if (filters?.searchQuery && filters.searchQuery.trim() !== "") {
      const q = filters.searchQuery.toLowerCase().trim();
      result = result.filter(
        (l) =>
          l.contact_name?.toLowerCase().includes(q) ||
          l.notes?.toLowerCase().includes(q)
      );
    }

    return { success: true, data: result };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load loans.";
    return { success: false, error: message };
  }
}

/**
 * Computes consolidated dashboard metrics for Loans & Debts.
 */
export async function getLoansOverviewMetricsAction(): Promise<
  ActionResult<LoansOverviewMetrics>
> {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { data, error } = await supabase
      .from("loan_summaries")
      .select("*")
      .eq("user_id", user.id);

    if (error) {
      return { success: false, error: error.message };
    }

    const loans = (data || []) as LoanSummary[];

    let totalLentPaise = BigInt(0);
    let totalBorrowedPaise = BigInt(0);
    let outstandingLentPaise = BigInt(0);
    let outstandingBorrowedPaise = BigInt(0);
    let totalInterestReceivedPaise = BigInt(0);
    let totalInterestPaidPaise = BigInt(0);
    let activeLoansCount = 0;
    let overdueLoansCount = 0;
    let settledLoansCount = 0;

    for (const loan of loans) {
      const disbursed = BigInt(loan.disbursed_principal || 0);
      const outstanding = BigInt(loan.outstanding_principal || 0);
      const interestPaid = BigInt(loan.total_interest_paid || 0);

      if (loan.type === "lent") {
        totalLentPaise += disbursed;
        outstandingLentPaise += outstanding;
        totalInterestReceivedPaise += interestPaid;
      } else {
        totalBorrowedPaise += disbursed;
        outstandingBorrowedPaise += outstanding;
        totalInterestPaidPaise += interestPaid;
      }

      if (loan.status === "active" || loan.status === "partially_paid") {
        activeLoansCount++;
      }
      if (loan.status === "settled") {
        settledLoansCount++;
      }
      if (loan.is_overdue) {
        overdueLoansCount++;
      }
    }

    return {
      success: true,
      data: {
        totalLentPaise,
        totalBorrowedPaise,
        outstandingLentPaise,
        outstandingBorrowedPaise,
        totalInterestReceivedPaise,
        totalInterestPaidPaise,
        activeLoansCount,
        overdueLoansCount,
        settledLoansCount,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load metrics.";
    return { success: false, error: message };
  }
}

/**
 * Fetches a single loan with complete ledger history and live calculated interest.
 */
export async function getLoanByIdAction(loanId: string) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    // 1. Fetch loan summary
    const { data: loan, error: loanErr } = await supabase
      .from("loan_summaries")
      .select("*")
      .eq("loan_id", loanId)
      .eq("user_id", user.id)
      .single();

    if (loanErr || !loan) {
      return { success: false, error: "Loan not found." };
    }

    // 2. Fetch disbursements
    const { data: disbursements } = await supabase
      .from("loan_disbursements")
      .select("*, accounts(name, currency)")
      .eq("loan_id", loanId)
      .eq("user_id", user.id)
      .order("disbursement_date", { ascending: true });

    // 3. Fetch repayments
    const { data: repayments } = await supabase
      .from("loan_repayments")
      .select("*, accounts(name, currency)")
      .eq("loan_id", loanId)
      .eq("user_id", user.id)
      .order("repayment_date", { ascending: true });

    // 4. Fetch principal movements
    const { data: movements } = await supabase
      .from("loan_principal_movements")
      .select("*, accounts(name, currency)")
      .eq("loan_id", loanId)
      .eq("user_id", user.id)
      .order("movement_date", { ascending: true })
      .order("created_at", { ascending: true });

    // 5. Calculate live interest metrics
    const repaymentIntervalEntries = (repayments || []).map((r) => ({
      date: r.repayment_date,
      principalPaidPaise: BigInt(r.principal_amount || 0),
      isReversed: r.is_reversed,
    }));

    const interestMetrics = calculateLoanInterest({
      principalPaise: loan.disbursed_principal || loan.principal_amount,
      interestType: loan.interest_type,
      interestRatePercent: loan.interest_rate,
      interestPeriod: loan.interest_period,
      fixedInterestAmountPaise: loan.fixed_interest_amount,
      startDate: loan.start_date,
      dueDate: loan.due_date,
      repayments: repaymentIntervalEntries,
      totalInterestPaidPaise: loan.total_interest_paid,
    });

    return {
      success: true,
      data: {
        loan: loan as LoanSummary,
        disbursements: (disbursements || []) as (LoanDisbursement & {
          accounts: { name: string; currency: string } | null;
        })[],
        repayments: (repayments || []) as (LoanRepayment & {
          accounts: { name: string; currency: string } | null;
        })[],
        movements: (movements || []) as (LoanPrincipalMovement & {
          accounts: { name: string; currency: string } | null;
        })[],
        interestMetrics,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load loan details.";
    return { success: false, error: message };
  }
}

/**
 * Fetches all loan contacts for the user.
 */
export async function getLoanContactsAction(): Promise<ActionResult<LoanContact[]>> {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { data, error } = await supabase
      .from("loan_contacts")
      .select("*")
      .eq("user_id", user.id)
      .order("name", { ascending: true });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: (data || []) as LoanContact[] };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load contacts.";
    return { success: false, error: message };
  }
}

/**
 * Creates a new loan contact.
 */
export async function createLoanContactAction(
  formData: LoanContactFormData
): Promise<ActionResult<LoanContact>> {
  try {
    const validation = loanContactSchema.safeParse(formData);
    if (!validation.success) {
      return {
        success: false,
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { data, error } = await supabase
      .from("loan_contacts")
      .insert({
        user_id: user.id,
        name: validation.data.name.trim(),
        email: validation.data.email?.trim() || null,
        phone: validation.data.phone?.trim() || null,
        notes: validation.data.notes?.trim() || null,
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return { success: false, error: "A contact with this name already exists." };
      }
      return { success: false, error: error.message };
    }

    revalidatePath("/loans");
    return { success: true, data: data as LoanContact };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create contact.";
    return { success: false, error: message };
  }
}

/**
 * Creates a loan atomically via rpc_create_loan.
 */
export async function createLoanAction(
  formData: LoanFormData
): Promise<ActionResult<{ loan_id: string }>> {
  try {
    const validation = loanFormSchema.safeParse(formData);
    if (!validation.success) {
      return {
        success: false,
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    let contactId = validation.data.contactId;

    // Create new contact if requested
    if (!contactId && validation.data.newContactName) {
      const { data: newContact, error: contactErr } = await supabase
        .from("loan_contacts")
        .insert({
          user_id: user.id,
          name: validation.data.newContactName.trim(),
          email: validation.data.newContactEmail?.trim() || null,
          phone: validation.data.newContactPhone?.trim() || null,
        })
        .select("id")
        .single();

      if (contactErr || !newContact) {
        if (contactErr?.code === "23505") {
          return { success: false, error: "A contact with this name already exists. Please select it from the list." };
        }
        return { success: false, error: contactErr?.message || "Failed to create contact." };
      }
      contactId = newContact.id;
    }

    if (!contactId) {
      return { success: false, error: "Contact is required." };
    }

    const principalParsed = parseRupeesToPaise(validation.data.principal);
    if (!principalParsed.success) {
      return { success: false, error: principalParsed.error };
    }

    let fixedInterestPaise = 0;
    if (validation.data.interestType === "fixed" && validation.data.fixedInterestAmount) {
      const fixedParsed = parseRupeesToPaise(validation.data.fixedInterestAmount);
      if (fixedParsed.success) {
        fixedInterestPaise = fixedParsed.paise;
      }
    }

    const interestRateNum = validation.data.interestType === "simple" && validation.data.interestRate
      ? parseFloat(validation.data.interestRate)
      : 0;

    // Call atomic RPC
    const { data: rpcRes, error: rpcErr } = await supabase.rpc("rpc_create_loan", {
      p_contact_id: contactId,
      p_type: validation.data.type,
      p_principal_amount: principalParsed.paise,
      p_interest_type: validation.data.interestType,
      p_interest_rate: interestRateNum,
      p_interest_period: validation.data.interestPeriod,
      p_fixed_interest_amount: fixedInterestPaise,
      p_start_date: validation.data.startDate,
      p_due_date: validation.data.dueDate || null,
      p_account_id: validation.data.disburseNow ? validation.data.accountId || null : null,
      p_disburse_now: validation.data.disburseNow,
      p_notes: validation.data.notes?.trim() || null,
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const parsedRes = rpcRes as { success: boolean; loan_id: string };

    revalidatePath("/loans");
    revalidatePath("/accounts");
    revalidatePath("/dashboard");

    return { success: true, data: { loan_id: parsedRes.loan_id } };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create loan.";
    return { success: false, error: message };
  }
}

/**
 * Disburses an undisbursed loan via rpc_disburse_loan.
 */
export async function disburseLoanAction(
  formData: LoanDisburseFormData
): Promise<ActionResult<{ loan_id: string }>> {
  try {
    const validation = loanDisburseFormSchema.safeParse(formData);
    if (!validation.success) {
      return {
        success: false,
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { error: rpcErr } = await supabase.rpc("rpc_disburse_loan", {
      p_loan_id: validation.data.loanId,
      p_account_id: validation.data.accountId,
      p_disbursement_date: validation.data.disbursementDate,
      p_notes: validation.data.notes?.trim() || null,
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    revalidatePath("/loans");
    revalidatePath(`/loans/${validation.data.loanId}`);
    revalidatePath("/accounts");
    revalidatePath("/dashboard");

    return { success: true, data: { loan_id: validation.data.loanId } };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to disburse loan.";
    return { success: false, error: message };
  }
}

/**
 * Records a repayment atomically via rpc_record_loan_repayment.
 */
export async function recordLoanRepaymentAction(
  formData: LoanRepaymentFormData
): Promise<ActionResult<{ repayment_id: string; idempotent: boolean }>> {
  try {
    const validation = loanRepaymentFormSchema.safeParse(formData);
    if (!validation.success) {
      return {
        success: false,
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const principalParsed = validation.data.principalAmount
      ? parseRupeesToPaise(validation.data.principalAmount)
      : null;
    const interestParsed = validation.data.interestAmount
      ? parseRupeesToPaise(validation.data.interestAmount)
      : null;

    const principalPaise = principalParsed && principalParsed.success ? principalParsed.paise : 0;
    const interestPaise = interestParsed && interestParsed.success ? interestParsed.paise : 0;

    const idempotencyKey =
      validation.data.idempotencyKey ||
      `repay_${validation.data.loanId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    const { data: rpcRes, error: rpcErr } = await supabase.rpc("rpc_record_loan_repayment", {
      p_loan_id: validation.data.loanId,
      p_principal_amount: principalPaise,
      p_interest_amount: interestPaise,
      p_repayment_date: validation.data.repaymentDate,
      p_account_id: validation.data.accountId,
      p_notes: validation.data.notes?.trim() || null,
      p_idempotency_key: idempotencyKey,
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const parsedRes = rpcRes as {
      success: boolean;
      repayment_id: string;
      idempotent: boolean;
    };

    revalidatePath("/loans");
    revalidatePath(`/loans/${validation.data.loanId}`);
    revalidatePath("/accounts");
    revalidatePath("/transactions");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: {
        repayment_id: parsedRes.repayment_id,
        idempotent: parsedRes.idempotent,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to record repayment.";
    return { success: false, error: message };
  }
}

/**
 * Reverses a repayment via compensating transaction and offsetting movement.
 */
export async function reverseLoanRepaymentAction(
  formData: LoanReversalFormData
): Promise<ActionResult<{ repayment_id: string }>> {
  try {
    const validation = loanReversalFormSchema.safeParse(formData);
    if (!validation.success) {
      return {
        success: false,
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { error: rpcErr } = await supabase.rpc("rpc_reverse_loan_repayment", {
      p_repayment_id: validation.data.repaymentId,
      p_reason: validation.data.reason.trim(),
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    revalidatePath("/loans");
    revalidatePath("/accounts");
    revalidatePath("/transactions");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: { repayment_id: validation.data.repaymentId },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reverse repayment.";
    return { success: false, error: message };
  }
}

/**
 * Deletes an undisbursed loan with zero financial history.
 */
export async function deleteLoanAction(
  loanId: string
): Promise<ActionResult<{ loan_id: string }>> {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { error: rpcErr } = await supabase.rpc("rpc_delete_loan", {
      p_loan_id: loanId,
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    revalidatePath("/loans");
    revalidatePath("/dashboard");

    return { success: true, data: { loan_id: loanId } };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete loan.";
    return { success: false, error: message };
  }
}

/**
 * Updates non-financial metadata on a loan.
 */
export async function updateLoanMetadataAction(
  formData: LoanMetadataUpdateFormData
): Promise<ActionResult<{ loan_id: string }>> {
  try {
    const validation = loanMetadataUpdateSchema.safeParse(formData);
    if (!validation.success) {
      return {
        success: false,
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { error: rpcErr } = await supabase.rpc("rpc_update_loan_metadata", {
      p_loan_id: validation.data.loanId,
      p_due_date: validation.data.dueDate || null,
      p_notes: validation.data.notes?.trim() || null,
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    revalidatePath("/loans");
    revalidatePath(`/loans/${validation.data.loanId}`);

    return { success: true, data: { loan_id: validation.data.loanId } };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update loan.";
    return { success: false, error: message };
  }
}
