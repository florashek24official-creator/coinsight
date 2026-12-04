import {
  formatPaiseToRupees,
  parsePaiseNumericToBigInt,
  parseRupeesToPaise,
} from "../finance/money";
import type {
  AccountCashFlowRow,
  CashFlowAnalyticsPayload,
  CashFlowEventSource,
  CashFlowFilters,
  CashFlowPeriodPreset,
  CashFlowStatementData,
  CashFlowStatementGranularity,
  CategoryCashFlowRow,
  ComparisonDelta,
  ExpenseCompositionData,
  HistoricalComparisonSummary,
  IncomeAnalysisData,
  IncomeSourceBreakdownRow,
  MonthlyTrendPoint,
  NormalizedCashFlowEvent,
  PeriodComparisons,
  PeriodMetricsSummary,
  RawAccountRow,
  RawCategoryRow,
  RawLinkMaps,
  RawLoanPrincipalMovementRow,
  RawTransactionRow,
  RawTransferRow,
  RecurringCommitmentItem,
  RecurringCommitmentsData,
  SavingsAnalysisData,
  SavingsGoalSummaryRow,
} from "./types";

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatMonthLabel(periodMonth: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodMonth);
  if (!m) return periodMonth;
  const idx = parseInt(m[2], 10) - 1;
  if (idx < 0 || idx > 11) return periodMonth;
  return `${MONTH_SHORT[idx]} ${m[1]}`;
}

export function getTodayInTimezone(timezone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone || "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function diffDaysInclusive(startDate: string, endDate: string): number {
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const s = Date.UTC(sy, sm - 1, sd);
  const e = Date.UTC(ey, em - 1, ed);
  return Math.max(1, Math.round((e - s) / 86_400_000) + 1);
}

export function getDateRangeForPreset(
  preset: CashFlowPeriodPreset,
  todayDateStr: string,
  customStart?: string,
  customEnd?: string
): { startDate: string; endDate: string } {
  const [y, m] = todayDateStr.split("-").map(Number);

  switch (preset) {
    case "this_month": {
      const lastDay = daysInMonth(y, m);
      return {
        startDate: `${y}-${pad2(m)}-01`,
        endDate: `${y}-${pad2(m)}-${pad2(lastDay)}`,
      };
    }
    case "last_month": {
      const prevM = m === 1 ? 12 : m - 1;
      const prevY = m === 1 ? y - 1 : y;
      const lastDay = daysInMonth(prevY, prevM);
      return {
        startDate: `${prevY}-${pad2(prevM)}-01`,
        endDate: `${prevY}-${pad2(prevM)}-${pad2(lastDay)}`,
      };
    }
    case "this_quarter": {
      const qStartM = Math.floor((m - 1) / 3) * 3 + 1;
      const qEndM = qStartM + 2;
      const lastDay = daysInMonth(y, qEndM);
      return {
        startDate: `${y}-${pad2(qStartM)}-01`,
        endDate: `${y}-${pad2(qEndM)}-${pad2(lastDay)}`,
      };
    }
    case "last_quarter": {
      const curQStartM = Math.floor((m - 1) / 3) * 3 + 1;
      const prevQEndM = curQStartM === 1 ? 12 : curQStartM - 1;
      const prevQY = curQStartM === 1 ? y - 1 : y;
      const prevQStartM = prevQEndM - 2;
      const lastDay = daysInMonth(prevQY, prevQEndM);
      return {
        startDate: `${prevQY}-${pad2(prevQStartM)}-01`,
        endDate: `${prevQY}-${pad2(prevQEndM)}-${pad2(lastDay)}`,
      };
    }
    case "this_year":
      return {
        startDate: `${y}-01-01`,
        endDate: `${y}-12-31`,
      };
    case "last_year":
      return {
        startDate: `${y - 1}-01-01`,
        endDate: `${y - 1}-12-31`,
      };
    case "custom": {
      const start =
        customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart)
          ? customStart
          : `${y}-${pad2(m)}-01`;
      const end =
        customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd)
          ? customEnd
          : todayDateStr;
      return start <= end
        ? { startDate: start, endDate: end }
        : { startDate: end, endDate: start };
    }
  }
}

export function getPreviousEquivalentRange(
  preset: CashFlowPeriodPreset,
  startDate: string,
  endDate: string
): { startDate: string; endDate: string } {
  const [sy, sm] = startDate.split("-").map(Number);

  if (preset === "this_month" || preset === "last_month") {
    const prevM = sm === 1 ? 12 : sm - 1;
    const prevY = sm === 1 ? sy - 1 : sy;
    return {
      startDate: `${prevY}-${pad2(prevM)}-01`,
      endDate: `${prevY}-${pad2(prevM)}-${pad2(daysInMonth(prevY, prevM))}`,
    };
  }

  if (preset === "this_quarter" || preset === "last_quarter") {
    const prevQEndM = sm === 1 ? 12 : sm - 1;
    const prevQY = sm === 1 ? sy - 1 : sy;
    const prevQStartM = prevQEndM - 2;
    return {
      startDate: `${prevQY}-${pad2(prevQStartM)}-01`,
      endDate: `${prevQY}-${pad2(prevQEndM)}-${pad2(daysInMonth(prevQY, prevQEndM))}`,
    };
  }

  if (preset === "this_year" || preset === "last_year") {
    return {
      startDate: `${sy - 1}-01-01`,
      endDate: `${sy - 1}-12-31`,
    };
  }

  const spanDays = diffDaysInclusive(startDate, endDate);
  const prevEnd = addDays(startDate, -1);
  const prevStart = addDays(prevEnd, -(spanDays - 1));
  return { startDate: prevStart, endDate: prevEnd };
}

export function enumerateMonths(startDate: string, endDate: string): string[] {
  const [sy, sm] = startDate.split("-").map(Number);
  const [ey, em] = endDate.split("-").map(Number);
  const out: string[] = [];
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard < 120) {
    out.push(`${y}-${pad2(m)}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return out;
}

/**
 * Computes percentage change using BigInt basis-point arithmetic (1 decimal place).
 * Handles zero previous periods without division-by-zero or NaN/Infinity.
 */
export function computeComparisonDelta(
  currentPaise: bigint,
  previousPaise: bigint
): ComparisonDelta {
  const delta = currentPaise - previousPaise;
  const direction: "up" | "down" | "flat" =
    delta > BigInt(0) ? "up" : delta < BigInt(0) ? "down" : "flat";

  if (previousPaise === BigInt(0)) {
    return {
      currentPaise: currentPaise.toString(),
      previousPaise: "0",
      deltaPaise: delta.toString(),
      changePercent: currentPaise === BigInt(0) ? 0 : null,
      direction,
      isPreviousZero: true,
    };
  }

  const absPrev = previousPaise < BigInt(0) ? -previousPaise : previousPaise;
  const tenthsPercent = (delta * BigInt(1000)) / absPrev;
  const changePercent = Number(tenthsPercent) / 10;

  return {
    currentPaise: currentPaise.toString(),
    previousPaise: previousPaise.toString(),
    deltaPaise: delta.toString(),
    changePercent,
    direction,
    isPreviousZero: false,
  };
}

export function computePercentOfTotal(
  partPaise: bigint,
  totalPaise: bigint
): number {
  if (totalPaise <= BigInt(0) || partPaise <= BigInt(0)) return 0;
  const tenths = (partPaise * BigInt(1000)) / totalPaise;
  return Number(tenths) / 10;
}

/**
 * Identifies both sides of any compensating reversal pair in `public.transactions`.
 */
export function buildReversedTransactionIdSet(
  transactions: RawTransactionRow[]
): Set<string> {
  const reversed = new Set<string>();
  for (const tx of transactions) {
    if (tx.reversal_of_transaction_id) {
      reversed.add(tx.id);
      reversed.add(tx.reversal_of_transaction_id);
    }
  }
  return reversed;
}

/**
 * Classifies an active transaction into its Cash Flow Event Source.
 */
export function classifyTransactionEventSource(
  tx: RawTransactionRow,
  categoryName: string,
  links: RawLinkMaps
): CashFlowEventSource {
  if (tx.type === "income") {
    if (links.salaryTxIds.has(tx.id)) return "salary";
    if (links.bonusTxIds.has(tx.id)) return "bonus";
    if (links.epfWithdrawalTxIds.has(tx.id)) return "epf_withdrawal";
    if (links.loanInterestIncomeTxIds.has(tx.id)) return "interest_received";

    const catLower = categoryName.toLowerCase();
    if (catLower.includes("salary")) return "salary";
    if (catLower.includes("bonus")) return "bonus";
    if (catLower.includes("interest") || catLower.includes("investment")) {
      return "interest_received";
    }
    if (catLower.includes("freelance") || catLower.includes("business")) {
      return "freelance_business";
    }
    return "other_income";
  }

  // Expense
  if (links.subscriptionTxIds.has(tx.id)) return "subscription";
  if (links.loanInterestExpenseTxIds.has(tx.id)) return "interest_paid";

  const catLower = categoryName.toLowerCase();
  if (catLower.includes("subscription")) return "subscription";
  if (catLower.includes("interest")) return "interest_paid";
  return "ordinary_expense";
}

export function classifyPrincipalMovementSource(
  pm: RawLoanPrincipalMovementRow
): CashFlowEventSource {
  if (pm.loan_type === "borrowed") {
    return pm.movement_type === "disbursement"
      ? "loan_principal_received"
      : "loan_principal_repaid";
  }
  return pm.movement_type === "disbursement"
    ? "loan_lent_disbursement"
    : "loan_lent_recovered";
}

function isWithinRange(dateStr: string, startDate: string, endDate: string): boolean {
  return dateStr >= startDate && dateStr <= endDate;
}

/**
 * Computes exact liquid account balances at `startDate - 1` and `endDate`,
 * reconciling directly against `account_balances.current_balance`.
 */
function computeAccountBalancesForRange(
  account: RawAccountRow,
  allTransactions: RawTransactionRow[],
  allTransfers: RawTransferRow[],
  allPrincipalMovements: RawLoanPrincipalMovementRow[],
  startDate: string,
  endDate: string
): {
  openingAtStartPaise: bigint;
  closingAtEndPaise: bigint;
  liveBalancePaise: bigint;
  reconciled: boolean;
} {
  let balanceAtStart = parsePaiseNumericToBigInt(account.opening_balance);
  let netDuringPeriod = BigInt(0);
  let netAfterPeriod = BigInt(0);

  for (const tx of allTransactions) {
    if (tx.account_id !== account.account_id) continue;
    const amt = parsePaiseNumericToBigInt(tx.amount);
    const signed = tx.type === "income" ? amt : -amt;

    if (tx.transaction_date < startDate) {
      balanceAtStart += signed;
    } else if (tx.transaction_date <= endDate) {
      netDuringPeriod += signed;
    } else {
      netAfterPeriod += signed;
    }
  }

  for (const tr of allTransfers) {
    if (
      tr.from_account_id !== account.account_id &&
      tr.to_account_id !== account.account_id
    ) {
      continue;
    }
    const amt = parsePaiseNumericToBigInt(tr.amount);
    let signed = BigInt(0);
    if (tr.to_account_id === account.account_id) signed += amt;
    if (tr.from_account_id === account.account_id) signed -= amt;

    if (tr.transfer_date < startDate) {
      balanceAtStart += signed;
    } else if (tr.transfer_date <= endDate) {
      netDuringPeriod += signed;
    } else {
      netAfterPeriod += signed;
    }
  }

  for (const pm of allPrincipalMovements) {
    if (pm.account_id !== account.account_id) continue;
    const amt = parsePaiseNumericToBigInt(pm.amount);
    const signed = pm.direction === "inflow" ? amt : -amt;

    if (pm.movement_date < startDate) {
      balanceAtStart += signed;
    } else if (pm.movement_date <= endDate) {
      netDuringPeriod += signed;
    } else {
      netAfterPeriod += signed;
    }
  }

  const closingAtEnd = balanceAtStart + netDuringPeriod;
  const computedLiveBalance = closingAtEnd + netAfterPeriod;
  const liveBalancePaise = parsePaiseNumericToBigInt(account.current_balance);

  return {
    openingAtStartPaise: balanceAtStart,
    closingAtEndPaise: closingAtEnd,
    liveBalancePaise,
    reconciled: computedLiveBalance === liveBalancePaise,
  };
}

export interface BuildCashFlowInput {
  timezone: string;
  todayDateStr: string;
  filters: CashFlowFilters;
  accounts: RawAccountRow[];
  categories: RawCategoryRow[];
  transactions: RawTransactionRow[];
  transfers: RawTransferRow[];
  loanPrincipalMovements: RawLoanPrincipalMovementRow[];
  links: RawLinkMaps;
  unpaidSalaryPeriods: Array<{
    id: string;
    period_month: string;
    expected_payday: string;
    company_name: string;
    outstanding_paise: number;
    receiving_account_id: string | null;
    status: string;
  }>;
  pendingBonuses: Array<{
    id: string;
    title: string;
    expected_date: string;
    amount_paise: number;
    bonus_type: string;
  }>;
  subscriptions: Array<{
    id: string;
    name: string;
    amount: number;
    billing_frequency: string;
    billing_interval: number;
    custom_interval_unit: string | null;
    next_billing_date: string;
    status: string;
    is_archived: boolean;
    account_id: string | null;
  }>;
  activeLoans: Array<{
    loan_id: string;
    type: "lent" | "borrowed";
    contact_name: string;
    outstanding_principal: number;
    due_date: string | null;
    status: string;
  }>;
  savingsGoals: Array<{
    id: string;
    name: string;
    status: string;
    target_amount: number;
    saved_amount: string | number;
  }>;
  savingsGoalEntries: Array<{
    id: string;
    goal_id: string;
    entry_type: "contribution" | "withdrawal";
    amount: number;
    entry_date: string;
  }>;
  epfAccounts: Array<{
    epf_account_id: string;
    total_current_balance_paise: number;
  }>;
  epfContributions: Array<{
    contribution_month: string;
    employee_share_paise: number;
    employer_share_paise: number;
    vpf_share_paise: number;
  }>;
  epfInterests: Array<{
    credit_date: string;
    employee_interest_paise: number;
    employer_interest_paise: number;
  }>;
  statementGranularity?: CashFlowStatementGranularity;
}

export function normalizeMonthlySubscriptionPaise(
  amountPaise: bigint,
  frequency: string,
  interval: number,
  customUnit: string | null
): bigint {
  const safeInterval = BigInt(Math.max(1, interval || 1));
  switch (frequency) {
    case "daily":
      return amountPaise * BigInt(30);
    case "weekly":
      return (amountPaise * BigInt(52)) / BigInt(12);
    case "monthly":
      return amountPaise;
    case "quarterly":
      return amountPaise / BigInt(3);
    case "half_yearly":
      return amountPaise / BigInt(6);
    case "yearly":
      return amountPaise / BigInt(12);
    case "custom": {
      if (customUnit === "days") return (amountPaise * BigInt(30)) / safeInterval;
      if (customUnit === "weeks") return (amountPaise * BigInt(4)) / safeInterval;
      if (customUnit === "years") return amountPaise / (BigInt(12) * safeInterval);
      return amountPaise / safeInterval;
    }
    default:
      return amountPaise;
  }
}

export function buildCashFlowAnalyticsPayload(
  input: BuildCashFlowInput
): CashFlowAnalyticsPayload {
  const {
    timezone,
    todayDateStr,
    filters,
    accounts,
    categories,
    transactions,
    transfers,
    loanPrincipalMovements,
    links,
  } = input;

  const accountMap = new Map<string, RawAccountRow>();
  for (const acc of accounts) accountMap.set(acc.account_id, acc);

  const categoryMap = new Map<string, RawCategoryRow>();
  for (const cat of categories) categoryMap.set(cat.id, cat);

  // Determine selected account scope
  const scopedAccounts = accounts.filter((acc) => {
    if (filters.accountType !== "all" && acc.account_type !== filters.accountType) {
      return false;
    }
    if (filters.accountIds.length > 0 && !filters.accountIds.includes(acc.account_id)) {
      return false;
    }
    return acc.is_active || filters.accountIds.includes(acc.account_id);
  });
  const selectedAccountIds = new Set(scopedAccounts.map((a) => a.account_id));
  const isAllActiveAccountsSelected =
    filters.accountIds.length === 0 &&
    filters.accountType === "all";

  // Identify reversed pairs so they are never counted as active cash flows
  const reversedTxIds = buildReversedTransactionIdSet(transactions);

  const minAmtResult = filters.minAmountRupees?.trim()
    ? parseRupeesToPaise(filters.minAmountRupees.trim())
    : null;
  const maxAmtResult = filters.maxAmountRupees?.trim()
    ? parseRupeesToPaise(filters.maxAmountRupees.trim())
    : null;
  const minAmtPaise = minAmtResult?.success ? minAmtResult.paiseBigInt : null;
  const maxAmtPaise = maxAmtResult?.success ? maxAmtResult.paiseBigInt : null;
  const searchLower = filters.searchQuery?.trim().toLowerCase() || "";

  const previousRange = getPreviousEquivalentRange(
    filters.preset,
    filters.startDate,
    filters.endDate
  );

  // Helper to aggregate a date window cleanly
  function evaluateWindow(startDate: string, endDate: string, collectEvents: boolean) {
    let operatingInflows = BigInt(0);
    let operatingOutflows = BigInt(0);
    let financingInflows = BigInt(0);
    let financingOutflows = BigInt(0);
    let boundaryTransfersNet = BigInt(0);
    let reversalAdjustment = BigInt(0);

    let salaryAndWages = BigInt(0);
    let bonusesAndIncentives = BigInt(0);
    let epfWithdrawalsReceived = BigInt(0);
    let interestReceived = BigInt(0);
    let otherOperatingIncome = BigInt(0);
    let ordinaryExpenses = BigInt(0);
    let subscriptionPayments = BigInt(0);
    let interestPaid = BigInt(0);

    let loanPrincipalReceived = BigInt(0);
    let loanPrincipalRepaid = BigInt(0);
    let moneyLentOut = BigInt(0);
    let principalRecovered = BigInt(0);

    const events: NormalizedCashFlowEvent[] = [];

    // 1. Transactions (Operating Inflows & Outflows)
    for (const tx of transactions) {
      if (!selectedAccountIds.has(tx.account_id)) continue;
      if (!isWithinRange(tx.transaction_date, startDate, endDate)) continue;

      const amt = parsePaiseNumericToBigInt(tx.amount);

      // If part of a reversed pair:
      if (reversedTxIds.has(tx.id)) {
        // Check if the partner transaction is ALSO in this exact date window;
        // if not, record the net cash impact as a reversal adjustment so Opening + Net = Closing still reconciles!
        const partnerId = tx.reversal_of_transaction_id
          ? tx.reversal_of_transaction_id
          : transactions.find((other) => other.reversal_of_transaction_id === tx.id)?.id;
        const partner = partnerId
          ? transactions.find((other) => other.id === partnerId)
          : undefined;

        const partnerInSameWindow =
          partner &&
          selectedAccountIds.has(partner.account_id) &&
          isWithinRange(partner.transaction_date, startDate, endDate);

        if (!partnerInSameWindow) {
          reversalAdjustment += tx.type === "income" ? amt : -amt;
        }
        continue;
      }

      const cat = tx.category_id ? categoryMap.get(tx.category_id) : undefined;
      const categoryName = cat?.name ?? "Uncategorized";
      const eventSource = classifyTransactionEventSource(tx, categoryName, links);

      // Apply interactive filters (category, flowType, classification, amount, search)
      if (filters.classification !== "all" && filters.classification !== "operating") {
        continue;
      }
      if (filters.categoryId !== "all" && (tx.category_id ?? "uncategorized") !== filters.categoryId) {
        continue;
      }
      if (filters.flowType === "inflow" && tx.type !== "income") continue;
      if (filters.flowType === "outflow" && tx.type !== "expense") continue;
      if (minAmtPaise !== null && amt < minAmtPaise) continue;
      if (maxAmtPaise !== null && amt > maxAmtPaise) continue;

      const desc = tx.description?.trim() || categoryName;
      if (
        searchLower &&
        !desc.toLowerCase().includes(searchLower) &&
        !(tx.merchant?.toLowerCase().includes(searchLower) ?? false) &&
        !categoryName.toLowerCase().includes(searchLower)
      ) {
        continue;
      }

      if (tx.type === "income") {
        operatingInflows += amt;
        if (eventSource === "salary") salaryAndWages += amt;
        else if (eventSource === "bonus") bonusesAndIncentives += amt;
        else if (eventSource === "epf_withdrawal") epfWithdrawalsReceived += amt;
        else if (eventSource === "interest_received") interestReceived += amt;
        else otherOperatingIncome += amt;
      } else {
        operatingOutflows += amt;
        if (eventSource === "subscription") subscriptionPayments += amt;
        else if (eventSource === "interest_paid") interestPaid += amt;
        else ordinaryExpenses += amt;
      }

      if (collectEvents) {
        events.push({
          id: tx.id,
          sourceTable: "transaction",
          eventDate: tx.transaction_date,
          periodMonth: tx.transaction_date.slice(0, 7),
          accountId: tx.account_id,
          accountName: accountMap.get(tx.account_id)?.account_name ?? "Account",
          counterpartyAccountId: null,
          counterpartyAccountName: null,
          categoryId: tx.category_id ?? "uncategorized",
          categoryName,
          categoryColor: cat?.color ?? null,
          cashFlowClass: "operating",
          eventSource,
          direction: tx.type === "income" ? "inflow" : "outflow",
          amountPaise: amt.toString(),
          description: desc,
          merchant: tx.merchant,
          isRecurring: eventSource === "subscription" || eventSource === "salary",
          isBoundaryTransfer: false,
        });
      }
    }

    // 2. Loan Principal Movements (Financing Inflows & Outflows)
    for (const pm of loanPrincipalMovements) {
      if (!selectedAccountIds.has(pm.account_id)) continue;
      if (!isWithinRange(pm.movement_date, startDate, endDate)) continue;
      if (pm.movement_type === "repayment_reversal") continue;
      if (pm.repayment_id && links.reversedRepaymentIds.has(pm.repayment_id)) {
        continue;
      }

      if (filters.classification !== "all" && filters.classification !== "financing") {
        continue;
      }
      if (filters.categoryId !== "all") continue;
      if (filters.flowType === "inflow" && pm.direction !== "inflow") continue;
      if (filters.flowType === "outflow" && pm.direction !== "outflow") continue;

      const amt = parsePaiseNumericToBigInt(pm.amount);
      if (minAmtPaise !== null && amt < minAmtPaise) continue;
      if (maxAmtPaise !== null && amt > maxAmtPaise) continue;

      const eventSource = classifyPrincipalMovementSource(pm);
      const desc =
        pm.notes?.trim() ||
        (eventSource === "loan_principal_received"
          ? `Loan borrowed from ${pm.contact_name}`
          : eventSource === "loan_principal_repaid"
            ? `Loan principal repaid to ${pm.contact_name}`
            : eventSource === "loan_lent_disbursement"
              ? `Money lent to ${pm.contact_name}`
              : `Principal recovered from ${pm.contact_name}`);

      if (
        searchLower &&
        !desc.toLowerCase().includes(searchLower) &&
        !pm.contact_name.toLowerCase().includes(searchLower)
      ) {
        continue;
      }

      if (pm.direction === "inflow") {
        financingInflows += amt;
        if (eventSource === "loan_principal_received") loanPrincipalReceived += amt;
        else principalRecovered += amt;
      } else {
        financingOutflows += amt;
        if (eventSource === "loan_principal_repaid") loanPrincipalRepaid += amt;
        else moneyLentOut += amt;
      }

      if (collectEvents) {
        events.push({
          id: pm.id,
          sourceTable: "loan_principal_movement",
          eventDate: pm.movement_date,
          periodMonth: pm.movement_date.slice(0, 7),
          accountId: pm.account_id,
          accountName: accountMap.get(pm.account_id)?.account_name ?? "Account",
          counterpartyAccountId: null,
          counterpartyAccountName: pm.contact_name,
          categoryId: null,
          categoryName:
            pm.direction === "inflow" ? "Financing Inflow" : "Financing Outflow",
          categoryColor: "#8b5cf6",
          cashFlowClass: "financing",
          eventSource,
          direction: pm.direction,
          amountPaise: amt.toString(),
          description: desc,
          merchant: pm.contact_name,
          isRecurring: false,
          isBoundaryTransfer: false,
        });
      }
    }

    // 3. Transfers (Internal to selected accounts = excluded from consolidated net;
    //    Boundary-crossing transfers when viewing a subset of accounts = cash movement across boundary)
    for (const tr of transfers) {
      if (!isWithinRange(tr.transfer_date, startDate, endDate)) continue;
      const fromIn = selectedAccountIds.has(tr.from_account_id);
      const toIn = selectedAccountIds.has(tr.to_account_id);
      if (!fromIn && !toIn) continue;

      const isInternalToSelection = fromIn && toIn;
      const isBoundary = !isInternalToSelection;
      const amt = parsePaiseNumericToBigInt(tr.amount);

      if (isBoundary) {
        boundaryTransfersNet += toIn ? amt : -amt;
      }

      if (collectEvents) {
        const shouldIncludeEvent =
          filters.classification === "all" || filters.classification === "transfer";
        if (
          shouldIncludeEvent &&
          filters.categoryId === "all" &&
          (minAmtPaise === null || amt >= minAmtPaise) &&
          (maxAmtPaise === null || amt <= maxAmtPaise)
        ) {
          const fromName = accountMap.get(tr.from_account_id)?.account_name ?? "Account";
          const toName = accountMap.get(tr.to_account_id)?.account_name ?? "Account";
          const desc = tr.description?.trim() || `${fromName} → ${toName}`;
          if (!searchLower || desc.toLowerCase().includes(searchLower)) {
            events.push({
              id: tr.id,
              sourceTable: "transfer",
              eventDate: tr.transfer_date,
              periodMonth: tr.transfer_date.slice(0, 7),
              accountId: fromIn ? tr.from_account_id : tr.to_account_id,
              accountName: fromIn ? fromName : toName,
              counterpartyAccountId: fromIn ? tr.to_account_id : tr.from_account_id,
              counterpartyAccountName: fromIn ? toName : fromName,
              categoryId: null,
              categoryName: isBoundary ? "External Transfer" : "Internal Transfer",
              categoryColor: "#38bdf8",
              cashFlowClass: "transfer",
              eventSource: "internal_transfer",
              direction: toIn && !fromIn ? "inflow" : "outflow",
              amountPaise: amt.toString(),
              description: desc,
              merchant: null,
              isRecurring: false,
              isBoundaryTransfer: isBoundary,
            });
          }
        }
      }
    }

    const totalInflows =
      operatingInflows +
      financingInflows +
      (boundaryTransfersNet > BigInt(0) ? boundaryTransfersNet : BigInt(0));
    const totalOutflows =
      operatingOutflows +
      financingOutflows +
      (boundaryTransfersNet < BigInt(0) ? -boundaryTransfersNet : BigInt(0));
    const netCashFlow = totalInflows - totalOutflows + reversalAdjustment;

    return {
      operatingInflows,
      operatingOutflows,
      netOperatingCashFlow: operatingInflows - operatingOutflows,
      financingInflows,
      financingOutflows,
      netFinancingCashFlow: financingInflows - financingOutflows,
      boundaryTransfersNet,
      reversalAdjustment,
      totalInflows,
      totalOutflows,
      netCashFlow,
      salaryAndWages,
      bonusesAndIncentives,
      epfWithdrawalsReceived,
      interestReceived,
      otherOperatingIncome,
      ordinaryExpenses,
      subscriptionPayments,
      interestPaid,
      loanPrincipalReceived,
      loanPrincipalRepaid,
      moneyLentOut,
      principalRecovered,
      events,
    };
  }

  const currentWin = evaluateWindow(filters.startDate, filters.endDate, true);
  const prevWin = evaluateWindow(previousRange.startDate, previousRange.endDate, false);

  // Opening & Closing liquid balances across scoped accounts
  let totalOpeningBalance = BigInt(0);
  let totalClosingBalance = BigInt(0);
  let allAccountsReconciled = true;
  const periodMonths = enumerateMonths(filters.startDate, filters.endDate);
  const monthCount = BigInt(Math.max(1, periodMonths.length));

  const accountSummaries: AccountCashFlowRow[] = scopedAccounts.map((acc) => {
    const bal = computeAccountBalancesForRange(
      acc,
      transactions,
      transfers,
      loanPrincipalMovements,
      filters.startDate,
      filters.endDate
    );
    if (!bal.reconciled) allAccountsReconciled = false;
    totalOpeningBalance += bal.openingAtStartPaise;
    totalClosingBalance += bal.closingAtEndPaise;

    let opIn = BigInt(0);
    let opOut = BigInt(0);
    let finIn = BigInt(0);
    let finOut = BigInt(0);
    let trIn = BigInt(0);
    let trOut = BigInt(0);
    let txCount = 0;

    for (const tx of transactions) {
      if (tx.account_id !== acc.account_id) continue;
      if (!isWithinRange(tx.transaction_date, filters.startDate, filters.endDate)) {
        continue;
      }
      if (reversedTxIds.has(tx.id)) continue;
      const amt = parsePaiseNumericToBigInt(tx.amount);
      txCount += 1;
      if (tx.type === "income") opIn += amt;
      else opOut += amt;
    }

    for (const pm of loanPrincipalMovements) {
      if (pm.account_id !== acc.account_id) continue;
      if (!isWithinRange(pm.movement_date, filters.startDate, filters.endDate)) {
        continue;
      }
      if (pm.movement_type === "repayment_reversal") continue;
      if (pm.repayment_id && links.reversedRepaymentIds.has(pm.repayment_id)) {
        continue;
      }
      const amt = parsePaiseNumericToBigInt(pm.amount);
      txCount += 1;
      if (pm.direction === "inflow") finIn += amt;
      else finOut += amt;
    }

    for (const tr of transfers) {
      if (!isWithinRange(tr.transfer_date, filters.startDate, filters.endDate)) {
        continue;
      }
      const amt = parsePaiseNumericToBigInt(tr.amount);
      if (tr.to_account_id === acc.account_id) {
        trIn += amt;
        txCount += 1;
      }
      if (tr.from_account_id === acc.account_id) {
        trOut += amt;
        txCount += 1;
      }
    }

    const totalAccIn = opIn + finIn + trIn;
    const totalAccOut = opOut + finOut + trOut;
    const netMove = bal.closingAtEndPaise - bal.openingAtStartPaise;

    return {
      accountId: acc.account_id,
      accountName: acc.account_name,
      accountType: acc.account_type,
      currency: acc.currency,
      isActive: acc.is_active,
      openingBalancePaise: bal.openingAtStartPaise.toString(),
      totalInflowsPaise: totalAccIn.toString(),
      totalOutflowsPaise: totalAccOut.toString(),
      operatingInflowsPaise: opIn.toString(),
      operatingOutflowsPaise: opOut.toString(),
      financingInflowsPaise: finIn.toString(),
      financingOutflowsPaise: finOut.toString(),
      transferInflowsPaise: trIn.toString(),
      transferOutflowsPaise: trOut.toString(),
      netMovementPaise: netMove.toString(),
      closingBalancePaise: bal.closingAtEndPaise.toString(),
      liveAccountBalancePaise: bal.liveBalancePaise.toString(),
      reconciled: bal.reconciled,
      transactionCount: txCount,
      averageMonthlyMovementPaise: (netMove / monthCount).toString(),
    };
  });

  // Note: If filters.categoryId or searchQuery is active, metrics reflect the filtered slice,
  // while Opening/Closing balances reflect the true account balances.
  const isUnfilteredFlowSlice =
    filters.categoryId === "all" &&
    filters.flowType === "all" &&
    filters.classification === "all" &&
    minAmtPaise === null &&
    maxAmtPaise === null &&
    !searchLower;

  const statementReconciles =
    allAccountsReconciled &&
    (!isUnfilteredFlowSlice ||
      totalOpeningBalance + currentWin.netCashFlow === totalClosingBalance);

  const metrics: PeriodMetricsSummary = {
    totalInflowsPaise: currentWin.totalInflows.toString(),
    totalOutflowsPaise: currentWin.totalOutflows.toString(),
    netCashFlowPaise: currentWin.netCashFlow.toString(),
    operatingInflowsPaise: currentWin.operatingInflows.toString(),
    operatingOutflowsPaise: currentWin.operatingOutflows.toString(),
    netOperatingCashFlowPaise: currentWin.netOperatingCashFlow.toString(),
    financingInflowsPaise: currentWin.financingInflows.toString(),
    financingOutflowsPaise: currentWin.financingOutflows.toString(),
    netFinancingCashFlowPaise: currentWin.netFinancingCashFlow.toString(),
    openingLiquidBalancePaise: totalOpeningBalance.toString(),
    closingLiquidBalancePaise: totalClosingBalance.toString(),
    reversalAdjustmentPaise: currentWin.reversalAdjustment.toString(),
    reconciledWithAccounts: statementReconciles,
    unclassifiedEventsCount: 0,
  };

  const comparisons: PeriodComparisons = {
    totalInflows: computeComparisonDelta(currentWin.totalInflows, prevWin.totalInflows),
    totalOutflows: computeComparisonDelta(currentWin.totalOutflows, prevWin.totalOutflows),
    netCashFlow: computeComparisonDelta(currentWin.netCashFlow, prevWin.netCashFlow),
    operatingInflows: computeComparisonDelta(
      currentWin.operatingInflows,
      prevWin.operatingInflows
    ),
    operatingOutflows: computeComparisonDelta(
      currentWin.operatingOutflows,
      prevWin.operatingOutflows
    ),
    netOperatingCashFlow: computeComparisonDelta(
      currentWin.netOperatingCashFlow,
      prevWin.netOperatingCashFlow
    ),
    financingInflows: computeComparisonDelta(
      currentWin.financingInflows,
      prevWin.financingInflows
    ),
    financingOutflows: computeComparisonDelta(
      currentWin.financingOutflows,
      prevWin.financingOutflows
    ),
  };

  // Monthly Trends across the selected period
  let runningBalance = totalOpeningBalance;
  let cumulativeNet = BigInt(0);
  let prevMonthOpIn: bigint | null = null;
  let prevMonthOpOut: bigint | null = null;

  const monthlyTrends: MonthlyTrendPoint[] = periodMonths.map((monthStr) => {
    const mStart = `${monthStr}-01`;
    const [my, mm] = monthStr.split("-").map(Number);
    const mEnd = `${monthStr}-${pad2(daysInMonth(my, mm))}`;
    const effStart = mStart < filters.startDate ? filters.startDate : mStart;
    const effEnd = mEnd > filters.endDate ? filters.endDate : mEnd;

    const mWin = evaluateWindow(effStart, effEnd, false);
    const openBal = runningBalance;
    const closeBal = openBal + mWin.netCashFlow;
    runningBalance = closeBal;
    cumulativeNet += mWin.netCashFlow;

    const incomeGrowthPercent =
      prevMonthOpIn !== null
        ? computeComparisonDelta(mWin.operatingInflows, prevMonthOpIn).changePercent
        : null;
    const expenseGrowthPercent =
      prevMonthOpOut !== null
        ? computeComparisonDelta(mWin.operatingOutflows, prevMonthOpOut).changePercent
        : null;

    prevMonthOpIn = mWin.operatingInflows;
    prevMonthOpOut = mWin.operatingOutflows;

    return {
      periodMonth: monthStr,
      label: formatMonthLabel(monthStr),
      operatingInflowsPaise: mWin.operatingInflows.toString(),
      operatingOutflowsPaise: mWin.operatingOutflows.toString(),
      financingInflowsPaise: mWin.financingInflows.toString(),
      financingOutflowsPaise: mWin.financingOutflows.toString(),
      totalInflowsPaise: mWin.totalInflows.toString(),
      totalOutflowsPaise: mWin.totalOutflows.toString(),
      netCashFlowPaise: mWin.netCashFlow.toString(),
      cumulativeNetCashFlowPaise: cumulativeNet.toString(),
      openingBalancePaise: openBal.toString(),
      closingBalancePaise: closeBal.toString(),
      incomeGrowthPercent,
      expenseGrowthPercent,
    };
  });

  // Income Analysis
  const sourceTotals: Array<{
    key: string;
    label: string;
    amount: bigint;
    count: number;
  }> = [
    { key: "salary", label: "Salary Received", amount: currentWin.salaryAndWages, count: 0 },
    {
      key: "bonus",
      label: "Bonuses & Incentives",
      amount: currentWin.bonusesAndIncentives,
      count: 0,
    },
    {
      key: "freelance_business",
      label: "Freelance & Business",
      amount: BigInt(0),
      count: 0,
    },
    {
      key: "interest_received",
      label: "Interest & Investment Income",
      amount: currentWin.interestReceived,
      count: 0,
    },
    {
      key: "epf_withdrawal",
      label: "EPF Withdrawals Received",
      amount: currentWin.epfWithdrawalsReceived,
      count: 0,
    },
    {
      key: "other_income",
      label: "Other Income",
      amount: BigInt(0),
      count: 0,
    },
  ];

  const sourceMap = new Map(sourceTotals.map((s) => [s.key, s]));
  const activeIncomeMonthsSet = new Set<string>();

  for (const ev of currentWin.events) {
    if (ev.cashFlowClass !== "operating" || ev.direction !== "inflow") continue;
    activeIncomeMonthsSet.add(ev.periodMonth);
    const amt = parsePaiseNumericToBigInt(ev.amountPaise);
    if (ev.eventSource === "freelance_business") {
      const entry = sourceMap.get("freelance_business")!;
      entry.amount += amt;
      entry.count += 1;
    } else if (ev.eventSource === "other_income") {
      const entry = sourceMap.get("other_income")!;
      entry.amount += amt;
      entry.count += 1;
    } else {
      const entry = sourceMap.get(ev.eventSource);
      if (entry) entry.count += 1;
    }
  }

  const incomeSources: IncomeSourceBreakdownRow[] = sourceTotals
    .filter((s) => s.amount > BigInt(0))
    .map((s) => ({
      key: s.key,
      label: s.label,
      amountPaise: s.amount.toString(),
      percentage: computePercentOfTotal(s.amount, currentWin.operatingInflows),
      count: s.count,
    }))
    .sort((a, b) =>
      parsePaiseNumericToBigInt(b.amountPaise) >
      parsePaiseNumericToBigInt(a.amountPaise)
        ? 1
        : -1
    );

  const expectedUnpaidSalaryPaise = input.unpaidSalaryPeriods.reduce(
    (acc, p) => acc + parsePaiseNumericToBigInt(p.outstanding_paise),
    BigInt(0)
  );
  const expectedPendingBonusPaise = input.pendingBonuses.reduce(
    (acc, b) => acc + parsePaiseNumericToBigInt(b.amount_paise),
    BigInt(0)
  );

  const largestInflows = currentWin.events
    .filter((e) => e.cashFlowClass === "operating" && e.direction === "inflow")
    .sort((a, b) =>
      parsePaiseNumericToBigInt(b.amountPaise) >
      parsePaiseNumericToBigInt(a.amountPaise)
        ? 1
        : -1
    )
    .slice(0, 8);

  const consistencyScorePercent =
    periodMonths.length > 0
      ? Math.round((activeIncomeMonthsSet.size / periodMonths.length) * 100)
      : 0;

  const incomeAnalysis: IncomeAnalysisData = {
    totalActualIncomePaise: currentWin.operatingInflows.toString(),
    expectedUnpaidSalaryPaise: expectedUnpaidSalaryPaise.toString(),
    expectedPendingBonusPaise: expectedPendingBonusPaise.toString(),
    sources: incomeSources,
    largestInflows,
    consistencyScorePercent,
    activeIncomeMonths: activeIncomeMonthsSet.size,
    totalPeriodMonths: periodMonths.length,
  };

  // Expense Analysis
  const largestExpenses = currentWin.events
    .filter((e) => e.cashFlowClass === "operating" && e.direction === "outflow")
    .sort((a, b) =>
      parsePaiseNumericToBigInt(b.amountPaise) >
      parsePaiseNumericToBigInt(a.amountPaise)
        ? 1
        : -1
    )
    .slice(0, 8);

  const recurringExpensesPaise = currentWin.subscriptionPayments;
  const oneTimeExpensesPaise =
    currentWin.operatingOutflows >= recurringExpensesPaise
      ? currentWin.operatingOutflows - recurringExpensesPaise
      : BigInt(0);

  const expenseAnalysis: ExpenseCompositionData = {
    totalExpensesPaise: currentWin.operatingOutflows.toString(),
    recurringExpensesPaise: recurringExpensesPaise.toString(),
    oneTimeExpensesPaise: oneTimeExpensesPaise.toString(),
    interestPaidPaise: currentWin.interestPaid.toString(),
    recurringSharePercent: computePercentOfTotal(
      recurringExpensesPaise,
      currentWin.operatingOutflows
    ),
    largestExpenses,
  };

  // Category Analysis (Operating only — never transfers or principal movements)
  function buildCategoryRows(direction: "inflow" | "outflow"): CategoryCashFlowRow[] {
    const curAgg = new Map<
      string,
      { name: string; color: string | null; total: bigint; count: number }
    >();
    const prevAgg = new Map<string, bigint>();

    for (const ev of currentWin.events) {
      if (ev.cashFlowClass !== "operating" || ev.direction !== direction) continue;
      const cid = ev.categoryId ?? "uncategorized";
      const existing = curAgg.get(cid) ?? {
        name: ev.categoryName,
        color: ev.categoryColor,
        total: BigInt(0),
        count: 0,
      };
      existing.total += parsePaiseNumericToBigInt(ev.amountPaise);
      existing.count += 1;
      curAgg.set(cid, existing);
    }

    for (const tx of transactions) {
      if (!selectedAccountIds.has(tx.account_id)) continue;
      if (!isWithinRange(tx.transaction_date, previousRange.startDate, previousRange.endDate)) {
        continue;
      }
      if (reversedTxIds.has(tx.id)) continue;
      if (direction === "inflow" && tx.type !== "income") continue;
      if (direction === "outflow" && tx.type !== "expense") continue;
      const cid = tx.category_id ?? "uncategorized";
      prevAgg.set(
        cid,
        (prevAgg.get(cid) ?? BigInt(0)) + parsePaiseNumericToBigInt(tx.amount)
      );
    }

    const grandTotal =
      direction === "inflow"
        ? currentWin.operatingInflows
        : currentWin.operatingOutflows;

    return Array.from(curAgg.entries())
      .map(([cid, info]) => {
        const prevTotal = prevAgg.get(cid) ?? BigInt(0);
        const delta = computeComparisonDelta(info.total, prevTotal);
        return {
          categoryId: cid,
          categoryName: info.name,
          categoryType: (direction === "inflow" ? "income" : "expense") as "income" | "expense",
          color: info.color,
          totalPaise: info.total.toString(),
          previousTotalPaise: prevTotal.toString(),
          deltaPaise: delta.deltaPaise,
          changePercent: delta.changePercent,
          percentageOfTotal: computePercentOfTotal(info.total, grandTotal),
          transactionCount: info.count,
          averageTransactionPaise:
            info.count > 0 ? (info.total / BigInt(info.count)).toString() : "0",
        };
      })
      .sort((a, b) =>
        parsePaiseNumericToBigInt(b.totalPaise) >
        parsePaiseNumericToBigInt(a.totalPaise)
          ? 1
          : -1
      );
  }

  const incomeCategories = buildCategoryRows("inflow");
  const expenseCategories = buildCategoryRows("outflow");

  // Recurring Commitments (Strictly Projected / Expected — NEVER mixed with historical actuals)
  const commitmentItems: RecurringCommitmentItem[] = [];
  let subscriptionMonthlyPaise = BigInt(0);
  let loanMonthlyOutflowEstimatePaise = BigInt(0);

  for (const sub of input.subscriptions) {
    if (sub.is_archived || (sub.status !== "active" && sub.status !== "trial")) {
      continue;
    }
    const amt = parsePaiseNumericToBigInt(sub.amount);
    const normMonthly = normalizeMonthlySubscriptionPaise(
      amt,
      sub.billing_frequency,
      sub.billing_interval,
      sub.custom_interval_unit
    );
    subscriptionMonthlyPaise += normMonthly;
    commitmentItems.push({
      id: sub.id,
      kind: "subscription",
      title: sub.name,
      direction: "outflow",
      amountPaise: amt.toString(),
      normalizedMonthlyPaise: normMonthly.toString(),
      nextDate: sub.next_billing_date,
      frequencyLabel: sub.billing_frequency.replace("_", " "),
      accountName: sub.account_id
        ? accountMap.get(sub.account_id)?.account_name ?? null
        : null,
      statusLabel: sub.status === "trial" ? "Expected (Trial)" : "Expected",
    });
  }

  for (const loan of input.activeLoans) {
    if (loan.type !== "borrowed" || loan.outstanding_principal <= 0) continue;
    const outstanding = parsePaiseNumericToBigInt(loan.outstanding_principal);
    commitmentItems.push({
      id: loan.loan_id,
      kind: "loan_repayment",
      title: `Loan repayment: ${loan.contact_name}`,
      direction: "outflow",
      amountPaise: outstanding.toString(),
      normalizedMonthlyPaise: "0",
      nextDate: loan.due_date,
      frequencyLabel: "Outstanding Principal",
      accountName: null,
      statusLabel: "Expected Obligation",
    });
    loanMonthlyOutflowEstimatePaise += BigInt(0);
  }

  for (const sp of input.unpaidSalaryPeriods) {
    const amt = parsePaiseNumericToBigInt(sp.outstanding_paise);
    if (amt <= BigInt(0)) continue;
    commitmentItems.push({
      id: sp.id,
      kind: "expected_salary",
      title: `${sp.company_name} (${formatMonthLabel(sp.period_month)})`,
      direction: "inflow",
      amountPaise: amt.toString(),
      normalizedMonthlyPaise: amt.toString(),
      nextDate: sp.expected_payday,
      frequencyLabel: "Monthly Salary",
      accountName: sp.receiving_account_id
        ? accountMap.get(sp.receiving_account_id)?.account_name ?? null
        : null,
      statusLabel: "Expected Receipt",
    });
  }

  for (const b of input.pendingBonuses) {
    const amt = parsePaiseNumericToBigInt(b.amount_paise);
    if (amt <= BigInt(0)) continue;
    commitmentItems.push({
      id: b.id,
      kind: "pending_bonus",
      title: b.title,
      direction: "inflow",
      amountPaise: amt.toString(),
      normalizedMonthlyPaise: "0",
      nextDate: b.expected_date,
      frequencyLabel: b.bonus_type.replace("_", " "),
      accountName: null,
      statusLabel: "Expected Bonus",
    });
  }

  const recurringCommitments: RecurringCommitmentsData = {
    monthlyOutflowCommitmentPaise: (
      subscriptionMonthlyPaise + loanMonthlyOutflowEstimatePaise
    ).toString(),
    annualOutflowCommitmentPaise: (
      (subscriptionMonthlyPaise + loanMonthlyOutflowEstimatePaise) *
      BigInt(12)
    ).toString(),
    monthlyExpectedSalaryPaise: expectedUnpaidSalaryPaise.toString(),
    pendingBonusesPaise: expectedPendingBonusPaise.toString(),
    subscriptionMonthlyPaise: subscriptionMonthlyPaise.toString(),
    loanMonthlyOutflowEstimatePaise: loanMonthlyOutflowEstimatePaise.toString(),
    items: commitmentItems.sort((a, b) =>
      (a.nextDate || "9999-99-99").localeCompare(b.nextDate || "9999-99-99")
    ),
  };

  // Savings Analysis (Liquid Cash Retained vs Goal Allocations vs Non-Liquid EPF)
  let goalContributionsInPeriod = BigInt(0);
  let goalWithdrawalsInPeriod = BigInt(0);
  const goalPeriodContribMap = new Map<string, bigint>();

  for (const entry of input.savingsGoalEntries) {
    if (!isWithinRange(entry.entry_date, filters.startDate, filters.endDate)) {
      continue;
    }
    const amt = parsePaiseNumericToBigInt(entry.amount);
    if (entry.entry_type === "contribution") {
      goalContributionsInPeriod += amt;
      goalPeriodContribMap.set(
        entry.goal_id,
        (goalPeriodContribMap.get(entry.goal_id) ?? BigInt(0)) + amt
      );
    } else {
      goalWithdrawalsInPeriod += amt;
    }
  }

  const goalsSummaryRows: SavingsGoalSummaryRow[] = input.savingsGoals.map((g) => {
    const target = parsePaiseNumericToBigInt(g.target_amount);
    const saved = parsePaiseNumericToBigInt(g.saved_amount);
    const progressPercent =
      target > BigInt(0)
        ? Math.min(100, Number((saved * BigInt(1000)) / target) / 10)
        : 0;
    return {
      id: g.id,
      name: g.name,
      status: g.status,
      targetAmountPaise: target.toString(),
      savedAmountPaise: saved.toString(),
      periodContributionPaise: (goalPeriodContribMap.get(g.id) ?? BigInt(0)).toString(),
      progressPercent,
    };
  });

  const startMonth = filters.startDate.slice(0, 7);
  const endMonth = filters.endDate.slice(0, 7);
  let epfEmployeePeriod = BigInt(0);
  let epfEmployerPeriod = BigInt(0);

  for (const c of input.epfContributions) {
    if (c.contribution_month >= startMonth && c.contribution_month <= endMonth) {
      epfEmployeePeriod +=
        parsePaiseNumericToBigInt(c.employee_share_paise) +
        parsePaiseNumericToBigInt(c.vpf_share_paise);
      epfEmployerPeriod += parsePaiseNumericToBigInt(c.employer_share_paise);
    }
  }

  let epfInterestCredited = BigInt(0);
  for (const intr of input.epfInterests) {
    if (isWithinRange(intr.credit_date, filters.startDate, filters.endDate)) {
      epfInterestCredited +=
        parsePaiseNumericToBigInt(intr.employee_interest_paise) +
        parsePaiseNumericToBigInt(intr.employer_interest_paise);
    }
  }

  const epfTotalCorpus = input.epfAccounts.reduce(
    (acc, a) => acc + parsePaiseNumericToBigInt(a.total_current_balance_paise),
    BigInt(0)
  );

  const operatingCashRetained = currentWin.netOperatingCashFlow;
  const financingAdjustedCashRetained = currentWin.netCashFlow;

  const savingsRatePercent =
    currentWin.operatingInflows > BigInt(0)
      ? Number((operatingCashRetained * BigInt(1000)) / currentWin.operatingInflows) /
        10
      : 0;
  const financingAdjustedSavingsRatePercent =
    currentWin.totalInflows > BigInt(0)
      ? Number(
          (financingAdjustedCashRetained * BigInt(1000)) / currentWin.totalInflows
        ) / 10
      : 0;

  const monthlySavingsSeries = monthlyTrends.map((mt) => {
    const opIn = parsePaiseNumericToBigInt(mt.operatingInflowsPaise);
    const opOut = parsePaiseNumericToBigInt(mt.operatingOutflowsPaise);
    const retained = opIn - opOut;
    const rate =
      opIn > BigInt(0) ? Number((retained * BigInt(1000)) / opIn) / 10 : 0;
    return {
      periodMonth: mt.periodMonth,
      label: mt.label,
      operatingRetainedPaise: retained.toString(),
      savingsRatePercent: rate,
    };
  });

  const savingsAnalysis: SavingsAnalysisData = {
    operatingCashRetainedPaise: operatingCashRetained.toString(),
    financingAdjustedCashRetainedPaise: financingAdjustedCashRetained.toString(),
    savingsRatePercent,
    financingAdjustedSavingsRatePercent,
    goalContributionsInPeriodPaise: goalContributionsInPeriod.toString(),
    goalWithdrawalsInPeriodPaise: goalWithdrawalsInPeriod.toString(),
    epfEmployeePeriodPaise: epfEmployeePeriod.toString(),
    epfEmployerPeriodPaise: epfEmployerPeriod.toString(),
    epfTotalCorpusPaise: epfTotalCorpus.toString(),
    epfInterestCreditedPaise: epfInterestCredited.toString(),
    goals: goalsSummaryRows,
    monthlySavingsSeries,
  };

  // Structured Cash Flow Statement
  const statement: CashFlowStatementData = {
    granularity:
      input.statementGranularity ??
      (filters.preset === "this_year" || filters.preset === "last_year"
        ? "annual"
        : filters.preset === "this_quarter" || filters.preset === "last_quarter"
          ? "quarterly"
          : filters.preset === "custom"
            ? "custom"
            : "monthly"),
    startDate: filters.startDate,
    endDate: filters.endDate,
    openingLiquidBalancePaise: totalOpeningBalance.toString(),
    operating: {
      salaryAndWagesPaise: currentWin.salaryAndWages.toString(),
      bonusesAndIncentivesPaise: currentWin.bonusesAndIncentives.toString(),
      otherOperatingIncomePaise: currentWin.otherOperatingIncome.toString(),
      interestReceivedPaise: currentWin.interestReceived.toString(),
      epfWithdrawalsReceivedPaise: currentWin.epfWithdrawalsReceived.toString(),
      totalOperatingInflowsPaise: currentWin.operatingInflows.toString(),
      ordinaryExpensesPaise: currentWin.ordinaryExpenses.toString(),
      subscriptionPaymentsPaise: currentWin.subscriptionPayments.toString(),
      interestPaidPaise: currentWin.interestPaid.toString(),
      totalOperatingOutflowsPaise: currentWin.operatingOutflows.toString(),
      netOperatingCashFlowPaise: currentWin.netOperatingCashFlow.toString(),
    },
    financing: {
      loanPrincipalReceivedPaise: currentWin.loanPrincipalReceived.toString(),
      principalRecoveredFromBorrowersPaise: currentWin.principalRecovered.toString(),
      totalFinancingInflowsPaise: currentWin.financingInflows.toString(),
      loanPrincipalRepaidPaise: currentWin.loanPrincipalRepaid.toString(),
      moneyLentOutPaise: currentWin.moneyLentOut.toString(),
      totalFinancingOutflowsPaise: currentWin.financingOutflows.toString(),
      netFinancingCashFlowPaise: currentWin.netFinancingCashFlow.toString(),
    },
    other: {
      reversalAdjustmentsPaise: currentWin.reversalAdjustment.toString(),
      boundaryTransfersNetPaise: isAllActiveAccountsSelected
        ? "0"
        : currentWin.boundaryTransfersNet.toString(),
    },
    netChangeInCashPaise: currentWin.netCashFlow.toString(),
    closingLiquidBalancePaise: totalClosingBalance.toString(),
    reconcilesWithBalances: statementReconciles,
  };

  // Historical Comparisons Summary
  let highestInflowMonth: HistoricalComparisonSummary["highestInflowMonth"] = null;
  let highestOutflowMonth: HistoricalComparisonSummary["highestOutflowMonth"] = null;
  let bestNetMonth: HistoricalComparisonSummary["bestNetMonth"] = null;
  let worstNetMonth: HistoricalComparisonSummary["worstNetMonth"] = null;

  for (const mt of monthlyTrends) {
    const inf = parsePaiseNumericToBigInt(mt.totalInflowsPaise);
    const out = parsePaiseNumericToBigInt(mt.totalOutflowsPaise);
    const net = parsePaiseNumericToBigInt(mt.netCashFlowPaise);

    if (
      !highestInflowMonth ||
      inf > parsePaiseNumericToBigInt(highestInflowMonth.amountPaise)
    ) {
      highestInflowMonth = {
        periodMonth: mt.periodMonth,
        label: mt.label,
        amountPaise: inf.toString(),
      };
    }
    if (
      !highestOutflowMonth ||
      out > parsePaiseNumericToBigInt(highestOutflowMonth.amountPaise)
    ) {
      highestOutflowMonth = {
        periodMonth: mt.periodMonth,
        label: mt.label,
        amountPaise: out.toString(),
      };
    }
    if (!bestNetMonth || net > parsePaiseNumericToBigInt(bestNetMonth.amountPaise)) {
      bestNetMonth = {
        periodMonth: mt.periodMonth,
        label: mt.label,
        amountPaise: net.toString(),
      };
    }
    if (!worstNetMonth || net < parsePaiseNumericToBigInt(worstNetMonth.amountPaise)) {
      worstNetMonth = {
        periodMonth: mt.periodMonth,
        label: mt.label,
        amountPaise: net.toString(),
      };
    }
  }

  const historicalComparison: HistoricalComparisonSummary = {
    currentPeriodLabel: `${filters.startDate} to ${filters.endDate}`,
    previousPeriodLabel: `${previousRange.startDate} to ${previousRange.endDate}`,
    isCurrentIncomplete: filters.endDate >= todayDateStr,
    highestInflowMonth,
    highestOutflowMonth,
    bestNetMonth,
    worstNetMonth,
    averageMonthlyInflowPaise: (currentWin.totalInflows / monthCount).toString(),
    averageMonthlyOutflowPaise: (currentWin.totalOutflows / monthCount).toString(),
    averageMonthlyNetPaise: (currentWin.netCashFlow / monthCount).toString(),
  };

  return {
    timezone,
    todayDateStr,
    filters,
    previousRange,
    accounts,
    categories,
    metrics,
    comparisons,
    monthlyTrends,
    incomeAnalysis,
    expenseAnalysis,
    incomeCategories,
    expenseCategories,
    accountSummaries,
    recurringCommitments,
    savingsAnalysis,
    statement,
    historicalComparison,
    events: currentWin.events.sort((a, b) => b.eventDate.localeCompare(a.eventDate)),
  };
}

/**
 * Generates RFC-4180 compliant CSV for the structured Cash Flow Statement.
 */
export function generateCashFlowStatementCsv(
  statement: CashFlowStatementData
): string {
  const fmt = (paise: string) =>
    formatPaiseToRupees(paise, { showCurrencySymbol: false });
  const rows: Array<[string, string, string]> = [
    ["Section", "Line Item", "Amount (INR)"],
    ["Balance", "Opening Liquid Balance", fmt(statement.openingLiquidBalancePaise)],
    ["Operating Inflows", "Salary & Wages Received", fmt(statement.operating.salaryAndWagesPaise)],
    ["Operating Inflows", "Bonuses & Incentives Received", fmt(statement.operating.bonusesAndIncentivesPaise)],
    ["Operating Inflows", "Interest & Investment Income", fmt(statement.operating.interestReceivedPaise)],
    ["Operating Inflows", "EPF Withdrawals Received", fmt(statement.operating.epfWithdrawalsReceivedPaise)],
    ["Operating Inflows", "Other Operating Income", fmt(statement.operating.otherOperatingIncomePaise)],
    ["Operating Inflows", "Total Operating Cash Inflows", fmt(statement.operating.totalOperatingInflowsPaise)],
    ["Operating Outflows", "Ordinary Living & Other Expenses", `-${fmt(statement.operating.ordinaryExpensesPaise)}`],
    ["Operating Outflows", "Subscription Payments", `-${fmt(statement.operating.subscriptionPaymentsPaise)}`],
    ["Operating Outflows", "Interest Paid on Debt", `-${fmt(statement.operating.interestPaidPaise)}`],
    ["Operating Outflows", "Total Operating Cash Outflows", `-${fmt(statement.operating.totalOperatingOutflowsPaise)}`],
    ["Operating Summary", "Net Operating Cash Flow", fmt(statement.operating.netOperatingCashFlowPaise)],
    ["Financing Inflows", "Loan Principal Received (Borrowed)", fmt(statement.financing.loanPrincipalReceivedPaise)],
    ["Financing Inflows", "Loan Principal Recovered (Lent)", fmt(statement.financing.principalRecoveredFromBorrowersPaise)],
    ["Financing Inflows", "Total Financing Cash Inflows", fmt(statement.financing.totalFinancingInflowsPaise)],
    ["Financing Outflows", "Loan Principal Repaid", `-${fmt(statement.financing.loanPrincipalRepaidPaise)}`],
    ["Financing Outflows", "Money Lent Out", `-${fmt(statement.financing.moneyLentOutPaise)}`],
    ["Financing Outflows", "Total Financing Cash Outflows", `-${fmt(statement.financing.totalFinancingOutflowsPaise)}`],
    ["Financing Summary", "Net Financing Cash Flow", fmt(statement.financing.netFinancingCashFlowPaise)],
    ["Other Adjustments", "Boundary Account Transfers (Net)", fmt(statement.other.boundaryTransfersNetPaise)],
    ["Other Adjustments", "Cross-Period Reversal Adjustments", fmt(statement.other.reversalAdjustmentsPaise)],
    ["Summary", "Net Change in Liquid Cash", fmt(statement.netChangeInCashPaise)],
    ["Summary", "Closing Liquid Balance", fmt(statement.closingLiquidBalancePaise)],
  ];

  return rows
    .map((cols) =>
      cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")
    )
    .join("\n");
}

/**
 * Generates RFC-4180 compliant CSV for drill-down cash flow events.
 */
export function generateEventsCsv(events: NormalizedCashFlowEvent[]): string {
  const header = [
    "Date",
    "Class",
    "Source",
    "Direction",
    "Account",
    "Category",
    "Description",
    "Amount (INR)",
  ];
  const lines = [
    header.join(","),
    ...events.map((ev) =>
      [
        ev.eventDate,
        ev.cashFlowClass,
        ev.eventSource,
        ev.direction,
        ev.accountName,
        ev.categoryName,
        ev.description,
        formatPaiseToRupees(ev.amountPaise, { showCurrencySymbol: false }),
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(",")
    ),
  ];
  return lines.join("\n");
}
