"use server";

import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  buildCashFlowAnalyticsPayload,
  getDateRangeForPreset,
  getTodayInTimezone,
} from "./engine";
import type {
  CashFlowAnalyticsPayload,
  CashFlowFilters,
  CashFlowPeriodPreset,
  CashFlowStatementGranularity,
  RawAccountRow,
  RawCategoryRow,
  RawLinkMaps,
  RawLoanPrincipalMovementRow,
  RawTransactionRow,
  RawTransferRow,
} from "./types";

interface LoanPrincipalJoinedRow {
  id: string;
  loan_id: string;
  user_id: string;
  account_id: string;
  movement_type: "disbursement" | "repayment" | "repayment_reversal";
  direction: "inflow" | "outflow";
  amount: number;
  movement_date: string;
  repayment_id: string | null;
  notes: string | null;
  loans: {
    type: "lent" | "borrowed";
    loan_contacts: { name: string } | null;
  } | null;
}

export interface GetCashFlowOptions {
  preset?: CashFlowPeriodPreset;
  startDate?: string;
  endDate?: string;
  accountIds?: string[];
  accountType?: CashFlowFilters["accountType"];
  categoryId?: string;
  flowType?: CashFlowFilters["flowType"];
  classification?: CashFlowFilters["classification"];
  minAmountRupees?: string;
  maxAmountRupees?: string;
  searchQuery?: string;
  statementGranularity?: CashFlowStatementGranularity;
}

export async function getCashFlowAnalyticsData(
  options: GetCashFlowOptions = {}
): Promise<CashFlowAnalyticsPayload> {
  const user = await requireAuth();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  const timezone = profile?.timezone || "Asia/Kolkata";
  const todayDateStr = getTodayInTimezone(timezone);
  const preset: CashFlowPeriodPreset = options.preset ?? "this_month";
  const range = getDateRangeForPreset(
    preset,
    todayDateStr,
    options.startDate,
    options.endDate
  );

  const filters: CashFlowFilters = {
    preset,
    startDate: range.startDate,
    endDate: range.endDate,
    accountIds: options.accountIds ?? [],
    accountType: options.accountType ?? "all",
    categoryId: options.categoryId ?? "all",
    flowType: options.flowType ?? "all",
    classification: options.classification ?? "all",
    minAmountRupees: options.minAmountRupees,
    maxAmountRupees: options.maxAmountRupees,
    searchQuery: options.searchQuery,
  };

  // Parallel RLS-enforced queries across all authoritative financial sources
  const [
    accountsRes,
    categoriesRes,
    transactionsRes,
    transfersRes,
    loanPmRes,
    salaryPaymentsRes,
    salaryBonusesRes,
    epfWithdrawalsRes,
    subscriptionPaymentsRes,
    loanRepaymentsRes,
    salaryPeriodsRes,
    subscriptionsRes,
    loansRes,
    savingsGoalsListRes,
    savingsGoalsSummaryRes,
    savingsEntriesRes,
    epfAccountsRes,
    epfContributionsRes,
    epfInterestRes,
  ] = await Promise.all([
    supabase
      .from("account_balances")
      .select(
        "account_id, account_name, account_type, currency, is_active, opening_balance, current_balance"
      )
      .eq("user_id", user.id)
      .order("account_name", { ascending: true }),
    supabase
      .from("categories")
      .select("id, name, type, icon, color")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select(
        "id, user_id, account_id, category_id, type, amount, description, merchant, transaction_date, notes, source, reversal_of_transaction_id, created_at"
      )
      .eq("user_id", user.id)
      .order("transaction_date", { ascending: false }),
    supabase
      .from("transfers")
      .select(
        "id, user_id, from_account_id, to_account_id, currency, amount, transfer_date, description, notes, created_at"
      )
      .eq("user_id", user.id)
      .order("transfer_date", { ascending: false }),
    supabase
      .from("loan_principal_movements")
      .select(
        "id, loan_id, user_id, account_id, movement_type, direction, amount, movement_date, repayment_id, notes, loans(type, loan_contacts(name))"
      )
      .eq("user_id", user.id)
      .order("movement_date", { ascending: false }),
    supabase
      .from("salary_payments")
      .select("transaction_id, is_reversed")
      .eq("user_id", user.id)
      .eq("is_reversed", false),
    supabase
      .from("salary_bonuses")
      .select("id, title, expected_date, amount_paise, bonus_type, status, transaction_id")
      .eq("user_id", user.id),
    supabase
      .from("epf_withdrawals")
      .select("transaction_id, status")
      .eq("user_id", user.id)
      .eq("status", "settled"),
    supabase
      .from("subscription_payments")
      .select("transaction_id")
      .eq("user_id", user.id),
    supabase
      .from("loan_repayments")
      .select("id, interest_transaction_id, is_reversed, loans(type)")
      .eq("user_id", user.id),
    supabase
      .from("salary_period_summaries")
      .select(
        "salary_period_id, period_month, expected_payday, company_name, outstanding_paise, receiving_account_id, status"
      )
      .eq("user_id", user.id)
      .gt("outstanding_paise", 0)
      .not("status", "in", "(paid,skipped,cancelled)"),
    supabase
      .from("subscriptions")
      .select(
        "id, name, amount, billing_frequency, billing_interval, custom_interval_unit, next_billing_date, status, is_archived, account_id"
      )
      .eq("user_id", user.id),
    supabase
      .from("loan_summaries")
      .select("loan_id, type, contact_name, outstanding_principal, due_date, status")
      .eq("user_id", user.id)
      .in("status", ["active", "partially_paid"]),
    supabase
      .from("savings_goals")
      .select("id, name, status, target_amount")
      .eq("user_id", user.id),
    supabase
      .from("savings_goal_summaries")
      .select("goal_id, saved_amount_paise")
      .eq("user_id", user.id),
    supabase
      .from("savings_goal_entries")
      .select("id, goal_id, entry_type, amount, entry_date")
      .eq("user_id", user.id),
    supabase
      .from("epf_account_summaries")
      .select("epf_account_id, total_current_balance_paise")
      .eq("user_id", user.id),
    supabase
      .from("epf_contributions")
      .select("contribution_month, employee_share_paise, employer_share_paise, vpf_share_paise")
      .eq("user_id", user.id),
    supabase
      .from("epf_interest")
      .select("credit_date, employee_interest_paise, employer_interest_paise")
      .eq("user_id", user.id),
  ]);

  if (accountsRes.error) {
    throw new Error(`Failed to load accounts: ${accountsRes.error.message}`);
  }
  if (transactionsRes.error) {
    throw new Error(`Failed to load transactions: ${transactionsRes.error.message}`);
  }

  const salaryTxIds = new Set<string>(
    (salaryPaymentsRes.data ?? [])
      .map((r) => r.transaction_id)
      .filter((id): id is string => Boolean(id))
  );

  const bonusTxIds = new Set<string>(
    (salaryBonusesRes.data ?? [])
      .filter((b) => b.status === "paid" && b.transaction_id)
      .map((b) => b.transaction_id!)
  );

  const pendingBonuses = (salaryBonusesRes.data ?? [])
    .filter((b) => b.status === "pending")
    .map((b) => ({
      id: b.id,
      title: b.title,
      expected_date: b.expected_date,
      amount_paise: b.amount_paise,
      bonus_type: b.bonus_type,
    }));

  const epfWithdrawalTxIds = new Set<string>(
    (epfWithdrawalsRes.data ?? [])
      .map((w) => w.transaction_id)
      .filter((id): id is string => Boolean(id))
  );

  const subscriptionTxIds = new Set<string>(
    (subscriptionPaymentsRes.data ?? [])
      .map((s) => s.transaction_id)
      .filter((id): id is string => Boolean(id))
  );

  const loanInterestIncomeTxIds = new Set<string>();
  const loanInterestExpenseTxIds = new Set<string>();
  const reversedRepaymentIds = new Set<string>();

  for (const lr of (loanRepaymentsRes.data ?? []) as unknown as Array<{
    id: string;
    interest_transaction_id: string | null;
    is_reversed: boolean;
    loans: { type: "lent" | "borrowed" } | null;
  }>) {
    if (lr.is_reversed) {
      reversedRepaymentIds.add(lr.id);
      continue;
    }
    if (lr.interest_transaction_id) {
      if (lr.loans?.type === "lent") {
        loanInterestIncomeTxIds.add(lr.interest_transaction_id);
      } else {
        loanInterestExpenseTxIds.add(lr.interest_transaction_id);
      }
    }
  }

  const links: RawLinkMaps = {
    salaryTxIds,
    bonusTxIds,
    epfWithdrawalTxIds,
    subscriptionTxIds,
    loanInterestIncomeTxIds,
    loanInterestExpenseTxIds,
    reversedRepaymentIds,
  };

  const loanPrincipalMovements: RawLoanPrincipalMovementRow[] = (
    (loanPmRes.data ?? []) as unknown as LoanPrincipalJoinedRow[]
  ).map((row) => ({
    id: row.id,
    loan_id: row.loan_id,
    user_id: row.user_id,
    account_id: row.account_id,
    movement_type: row.movement_type,
    direction: row.direction,
    amount: row.amount,
    movement_date: row.movement_date,
    repayment_id: row.repayment_id,
    notes: row.notes,
    loan_type: row.loans?.type ?? "borrowed",
    contact_name: row.loans?.loan_contacts?.name ?? "Counterparty",
  }));

  const unpaidSalaryPeriods = (salaryPeriodsRes.data ?? []).map((p) => ({
    id: p.salary_period_id,
    period_month: p.period_month,
    expected_payday: p.expected_payday,
    company_name: p.company_name,
    outstanding_paise: p.outstanding_paise,
    receiving_account_id: p.receiving_account_id,
    status: p.status,
  }));

  const savedByGoalId = new Map<string, string | number>();
  for (const row of savingsGoalsSummaryRes.data ?? []) {
    savedByGoalId.set(row.goal_id, row.saved_amount_paise);
  }

  const savingsGoals = (savingsGoalsListRes.data ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    status: g.status,
    target_amount: g.target_amount,
    saved_amount: savedByGoalId.get(g.id) ?? 0,
  }));

  return buildCashFlowAnalyticsPayload({
    timezone,
    todayDateStr,
    filters,
    accounts: (accountsRes.data ?? []) as RawAccountRow[],
    categories: (categoriesRes.data ?? []) as RawCategoryRow[],
    transactions: (transactionsRes.data ?? []) as RawTransactionRow[],
    transfers: (transfersRes.data ?? []) as RawTransferRow[],
    loanPrincipalMovements,
    links,
    unpaidSalaryPeriods,
    pendingBonuses,
    subscriptions: subscriptionsRes.data ?? [],
    activeLoans: (loansRes.data ?? []) as Array<{
      loan_id: string;
      type: "lent" | "borrowed";
      contact_name: string;
      outstanding_principal: number;
      due_date: string | null;
      status: string;
    }>,
    savingsGoals,
    savingsGoalEntries: (savingsEntriesRes.data ?? []) as Array<{
      id: string;
      goal_id: string;
      entry_type: "contribution" | "withdrawal";
      amount: number;
      entry_date: string;
    }>,
    epfAccounts: epfAccountsRes.data ?? [],
    epfContributions: epfContributionsRes.data ?? [],
    epfInterests: epfInterestRes.data ?? [],
    statementGranularity: options.statementGranularity,
  });
}
