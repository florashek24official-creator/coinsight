import type { SupabaseClient } from "@supabase/supabase-js";
import {
  formatPaiseToRupees,
  parsePaiseNumericToBigInt,
} from "../../../../lib/finance/money";
import {
  addDays,
  getTodayInTimezone,
} from "../../../../lib/cash-flow/engine";
import { getCashFlowAnalyticsData } from "../../../../lib/cash-flow/actions";
import { getBudgetsData } from "../../../../lib/budgets/actions";
import { getSavingsGoalsData } from "../../../../lib/savings-goals/actions";
import { getSubscriptionsData } from "../../../../lib/subscriptions/actions";
import {
  getLoansAction,
  getLoansOverviewMetricsAction,
} from "../../../../lib/loans/actions";
import {
  getEmploymentDashboardMetricsAction,
  getEpfDashboardDataAction,
} from "../../../../lib/employment/actions";
import type {
  ClassifiedAssistantIntent,
  ExtractedPeriod,
} from "../assistant/intent";
import { computePeriodDeltaSummary } from "./calculations";
import type { CashFlowPeriodPreset } from "../../../../lib/cash-flow/types";
import type { Database } from "../../../../src/types/database.types";

export interface VerifiedFinancialContext {
  reportingPeriodLabel: string;
  timezone: string;
  summaryLines: string[];
  hasAnyData: boolean;
}

function mapPeriodToCashFlowPreset(period: ExtractedPeriod): CashFlowPeriodPreset {
  switch (period) {
    case "last_month":
      return "last_month";
    case "this_quarter":
      return "this_quarter";
    case "last_quarter":
      return "last_quarter";
    case "this_year":
      return "this_year";
    case "last_year":
      return "last_year";
    case "this_month":
    case "this_week":
    case "ambiguous":
    default:
      return "this_month";
  }
}

function getMonthKeyForPeriod(todayStr: string, period: ExtractedPeriod): string {
  const [yStr, mStr] = todayStr.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (period === "last_month") {
    const prevM = m === 1 ? 12 : m - 1;
    const prevY = m === 1 ? y - 1 : y;
    return `${prevY}-${String(prevM).padStart(2, "0")}`;
  }
  return `${y}-${String(m).padStart(2, "0")}`;
}

/**
 * Pure BigInt helper for computing absolute & safe percentage deltas between two periods.
 */
// Re-export pure BigInt calculation helper for server callers
export { computePeriodDeltaSummary };

/**
 * Server-side, RLS-enforced financial data access layer for Stage 2 Assistant.
 * Never accepts a client-supplied userId; derives userId strictly from the
 * authenticated Supabase session and fetches only the domains needed.
 */
export async function fetchVerifiedFinancialContext(
  supabase: SupabaseClient<Database>,
  userId: string,
  intent: ClassifiedAssistantIntent
): Promise<VerifiedFinancialContext> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId)
    .maybeSingle();

  const timezone = profile?.timezone || "Asia/Kolkata";
  const todayStr = getTodayInTimezone(timezone);
  const summaryLines: string[] = [];
  let hasAnyData = false;

  const preset = mapPeriodToCashFlowPreset(intent.period);
  const domains = intent.requestedDomains;

  // Run only required domain queries in parallel
  const [
    accountsData,
    netWorthData,
    cashFlowData,
    lastPeriodCashFlowData,
    budgetsData,
    savingsData,
    subscriptionsData,
    loansMetricsRes,
    loansListRes,
    employmentMetricsRes,
    epfDataRes,
    weeklyTxData,
  ] = await Promise.all([
    domains.has("accounts")
      ? supabase
          .from("account_balances")
          .select("account_name, account_type, current_balance, is_active")
          .eq("user_id", userId)
          .eq("is_active", true)
          .order("current_balance", { ascending: false })
      : Promise.resolve(null),
    domains.has("accounts")
      ? supabase
          .from("net_worth_summary")
          .select("net_worth, total_assets, total_liabilities, active_accounts_count")
          .eq("user_id", userId)
          .maybeSingle()
      : Promise.resolve(null),
    domains.has("cash_flow") || domains.has("comparison")
      ? getCashFlowAnalyticsData({ preset })
      : Promise.resolve(null),
    domains.has("comparison")
      ? getCashFlowAnalyticsData({
          preset: preset === "this_year" ? "last_year" : "last_month",
        })
      : Promise.resolve(null),
    domains.has("budgets")
      ? getBudgetsData(getMonthKeyForPeriod(todayStr, intent.period))
      : Promise.resolve(null),
    domains.has("savings") ? getSavingsGoalsData() : Promise.resolve(null),
    domains.has("subscriptions") ? getSubscriptionsData() : Promise.resolve(null),
    domains.has("loans") ? getLoansOverviewMetricsAction() : Promise.resolve(null),
    domains.has("loans") ? getLoansAction() : Promise.resolve(null),
    domains.has("employment") ? getEmploymentDashboardMetricsAction() : Promise.resolve(null),
    domains.has("epf") ? getEpfDashboardDataAction() : Promise.resolve(null),
    domains.has("weekly_expenses")
      ? supabase
          .from("transactions")
          .select("amount, type, transaction_date, reversal_of_transaction_id, categories(name)")
          .eq("user_id", userId)
          .eq("type", "expense")
          .gte("transaction_date", addDays(todayStr, -6))
          .lte("transaction_date", todayStr)
      : Promise.resolve(null),
  ]);

  // 1. Accounts & Net Worth
  if (accountsData && !accountsData.error) {
    const activeAccounts = accountsData.data ?? [];
    const nw = netWorthData?.data;
    if (activeAccounts.length > 0 || nw) {
      hasAnyData = true;
      const netWorthPaise = parsePaiseNumericToBigInt(nw?.net_worth ?? "0");
      const assetsPaise = parsePaiseNumericToBigInt(nw?.total_assets ?? "0");
      const liabilitiesPaise = parsePaiseNumericToBigInt(nw?.total_liabilities ?? "0");

      summaryLines.push(
        `ACCOUNTS & NET WORTH (${activeAccounts.length} active accounts):`,
        `- Net Worth (Assets minus Liabilities): ${formatPaiseToRupees(netWorthPaise)}`,
        `- Total Assets: ${formatPaiseToRupees(assetsPaise)} | Total Liabilities: ${formatPaiseToRupees(liabilitiesPaise)}`
      );

      for (const acc of activeAccounts.slice(0, 8)) {
        summaryLines.push(
          `- ${acc.account_name} (${acc.account_type}): ${formatPaiseToRupees(
            parsePaiseNumericToBigInt(acc.current_balance)
          )}`
        );
      }
    } else {
      summaryLines.push("ACCOUNTS: No active accounts configured yet.");
    }
  }

  // 2. Weekly Expenses (Last 7 days)
  if (weeklyTxData && !weeklyTxData.error) {
    const rows = weeklyTxData.data ?? [];
    const reversedIds = new Set(
      rows
        .map((r) => r.reversal_of_transaction_id)
        .filter((id): id is string => Boolean(id))
    );

    let totalWeeklyPaise = BigInt(0);
    const byCat = new Map<string, bigint>();
    let count = 0;

    for (const r of rows) {
      if (r.reversal_of_transaction_id) continue;
      if (reversedIds.size > 0 && reversedIds.has(String(r.reversal_of_transaction_id))) continue;
      const amt = parsePaiseNumericToBigInt(r.amount);
      totalWeeklyPaise += amt;
      count++;
      const catObj = r.categories as { name?: string } | null;
      const catName = catObj?.name || "Uncategorized";
      byCat.set(catName, (byCat.get(catName) ?? BigInt(0)) + amt);
    }

    if (count > 0) hasAnyData = true;
    const topCats = Array.from(byCat.entries())
      .sort((a, b) => (b[1] > a[1] ? 1 : b[1] < a[1] ? -1 : 0))
      .slice(0, 5)
      .map(([name, amt]) => `${name}: ${formatPaiseToRupees(amt)}`);

    summaryLines.push(
      `LAST 7 DAYS EXPENSES (${addDays(todayStr, -6)} to ${todayStr}):`,
      `- Confirmed Expenses: ${formatPaiseToRupees(totalWeeklyPaise)} across ${count} entries`,
      topCats.length > 0 ? `- Top categories: ${topCats.join(", ")}` : "- No category expenses recorded in this 7-day window."
    );
  }

  // 3. Cash Flow, Income, Expenses & Categories
  if (cashFlowData) {
    const m = cashFlowData.metrics;
    const opIn = parsePaiseNumericToBigInt(m.operatingInflowsPaise);
    const opOut = parsePaiseNumericToBigInt(m.operatingOutflowsPaise);
    const netOp = parsePaiseNumericToBigInt(m.netOperatingCashFlowPaise);
    const totIn = parsePaiseNumericToBigInt(m.totalInflowsPaise);
    const totOut = parsePaiseNumericToBigInt(m.totalOutflowsPaise);
    const netCf = parsePaiseNumericToBigInt(m.netCashFlowPaise);

    if (totIn > BigInt(0) || totOut > BigInt(0) || cashFlowData.expenseCategories.length > 0) {
      hasAnyData = true;
    }

    summaryLines.push(
      `CASH FLOW & INCOME/EXPENSES (${cashFlowData.filters.startDate} to ${cashFlowData.filters.endDate}):`,
      `- Operating Income (excludes internal transfers): ${formatPaiseToRupees(opIn)}`,
      `- Operating Expenses (excludes internal transfers & loan principal): ${formatPaiseToRupees(opOut)}`,
      `- Net Operating Cash Flow (Saved / Leftover): ${netOp >= BigInt(0) ? "+" : "-"}${formatPaiseToRupees(netOp < BigInt(0) ? -netOp : netOp)}`,
      `- Total Inflows (Operating + Financing): ${formatPaiseToRupees(totIn)} | Total Outflows: ${formatPaiseToRupees(totOut)}`,
      `- Net Cash Flow: ${netCf >= BigInt(0) ? "+" : "-"}${formatPaiseToRupees(netCf < BigInt(0) ? -netCf : netCf)}`,
      `- Opening Liquid Balance: ${formatPaiseToRupees(parsePaiseNumericToBigInt(m.openingLiquidBalancePaise))} | Closing Liquid Balance: ${formatPaiseToRupees(parsePaiseNumericToBigInt(m.closingLiquidBalancePaise))}`
    );

    if (cashFlowData.expenseCategories.length > 0) {
      const topExp = cashFlowData.expenseCategories
        .slice(0, 5)
        .map(
          (c) =>
            `${c.categoryName}: ${formatPaiseToRupees(parsePaiseNumericToBigInt(c.totalPaise))} (${c.percentageOfTotal.toFixed(1)}%)`
        );
      summaryLines.push(`- Top Expense Categories: ${topExp.join(" | ")}`);
    } else {
      summaryLines.push("- Top Expense Categories: None recorded in this period.");
    }

    if (intent.targetAmountRupees !== null) {
      const targetPaise = BigInt(Math.round(intent.targetAmountRupees * 100));
      const canAffordFromLeftover = netOp >= targetPaise;
      summaryLines.push(
        `- Affordability Check for ${formatPaiseToRupees(targetPaise)}: Current net operating cash flow is ${formatPaiseToRupees(netOp)} (${canAffordFromLeftover ? "sufficient based on recorded period leftover" : "shortfall based on recorded period leftover"}; external accounts/upcoming bills not tracked in this figure unless listed below).`
      );
    }
  }

  // 4. Period Comparison
  if (cashFlowData && lastPeriodCashFlowData) {
    const curOut = parsePaiseNumericToBigInt(cashFlowData.metrics.operatingOutflowsPaise);
    const prevOut = parsePaiseNumericToBigInt(lastPeriodCashFlowData.metrics.operatingOutflowsPaise);
    const curIn = parsePaiseNumericToBigInt(cashFlowData.metrics.operatingInflowsPaise);
    const prevIn = parsePaiseNumericToBigInt(lastPeriodCashFlowData.metrics.operatingInflowsPaise);

    const expDelta = computePeriodDeltaSummary(curOut, prevOut);
    const incDelta = computePeriodDeltaSummary(curIn, prevIn);

    summaryLines.push(
      `PERIOD COMPARISON (${cashFlowData.filters.startDate}..${cashFlowData.filters.endDate} vs ${lastPeriodCashFlowData.filters.startDate}..${lastPeriodCashFlowData.filters.endDate}):`,
      `- Expenses: ${formatPaiseToRupees(curOut)} vs ${formatPaiseToRupees(prevOut)} (${expDelta.deltaPaise >= BigInt(0) ? "+" : "-"}${formatPaiseToRupees(expDelta.deltaPaise < BigInt(0) ? -expDelta.deltaPaise : expDelta.deltaPaise)}${expDelta.percentChange !== null ? `, ${expDelta.percentChange >= 0 ? "+" : ""}${expDelta.percentChange.toFixed(1)}%` : ", baseline was ₹0.00"})`,
      `- Income: ${formatPaiseToRupees(curIn)} vs ${formatPaiseToRupees(prevIn)} (${incDelta.deltaPaise >= BigInt(0) ? "+" : "-"}${formatPaiseToRupees(incDelta.deltaPaise < BigInt(0) ? -incDelta.deltaPaise : incDelta.deltaPaise)}${incDelta.percentChange !== null ? `, ${incDelta.percentChange >= 0 ? "+" : ""}${incDelta.percentChange.toFixed(1)}%` : ", baseline was ₹0.00"})`
    );
  }

  // 5. Budgets
  if (budgetsData) {
    const o = budgetsData.overview;
    if (o.totalBudgetsCount > 0) {
      hasAnyData = true;
      summaryLines.push(
        `BUDGETS (${o.monthLabel}):`,
        `- Total Budgeted: ${formatPaiseToRupees(o.totalBudgetPaise)} | Spent: ${formatPaiseToRupees(o.totalSpentPaise)} (${o.overallUtilizationPercentage.toFixed(1)}%) | Remaining: ${formatPaiseToRupees(o.remainingBudgetPaise)}`,
        `- Status: ${o.overBudgetCount} over budget, ${o.approachingLimitCount} nearing limit (80%+), ${o.onTrackCount} on track`
      );
      const alertBudgets = budgetsData.budgets
        .filter((b) => b.status !== "on_track")
        .slice(0, 5)
        .map(
          (b) =>
            `${b.categoryName}: ${formatPaiseToRupees(b.spentPaise)} / ${formatPaiseToRupees(b.allocatedPaise)} (${b.utilizationPercentage.toFixed(0)}%, ${b.status})`
        );
      if (alertBudgets.length > 0) {
        summaryLines.push(`- Attention Budgets: ${alertBudgets.join(" | ")}`);
      }
    } else {
      summaryLines.push(`BUDGETS (${o.monthLabel}): No budgets set for this month.`);
    }
  }

  // 6. Savings Goals
  if (savingsData) {
    const o = savingsData.overview;
    if (o.activeGoalsCount > 0 || o.completedGoalsCount > 0) {
      hasAnyData = true;
      summaryLines.push(
        `SAVINGS GOALS:`,
        `- Active Goals: ${o.activeGoalsCount} | Completed: ${o.completedGoalsCount} | Paused: ${o.pausedGoalsCount}`,
        `- Saved across active goals: ${formatPaiseToRupees(o.totalSavedAmountPaise)} of ${formatPaiseToRupees(o.combinedTargetAmountPaise)} (${o.overallProgressPercentage.toFixed(1)}%) | Remaining: ${formatPaiseToRupees(o.totalRemainingAmountPaise)}`
      );
      const topGoals = savingsData.goals
        .filter((g) => g.status === "active")
        .slice(0, 4)
        .map(
          (g) =>
            `${g.name}: ${formatPaiseToRupees(g.savedAmountPaise)} / ${formatPaiseToRupees(g.targetAmountPaise)} (${g.progressPercentage.toFixed(1)}%)`
        );
      if (topGoals.length > 0) {
        summaryLines.push(`- Active Goal Breakdown: ${topGoals.join(" | ")}`);
      }
    } else {
      summaryLines.push("SAVINGS GOALS: No savings goals created yet.");
    }
  }

  // 7. Upcoming Subscriptions
  if (subscriptionsData) {
    const o = subscriptionsData.overview;
    if (o.activeSubscriptionsCount + o.trialSubscriptionsCount > 0) {
      hasAnyData = true;
      summaryLines.push(
        `SUBSCRIPTIONS (Expected / Scheduled — not completed charges until paid):`,
        `- Active: ${o.activeSubscriptionsCount} | Trials: ${o.trialSubscriptionsCount} | Monthly Recurring Est.: ${formatPaiseToRupees(o.totalMonthlyRecurringCostPaiseText)}/mo`,
        `- Due Next 30 Days: ${formatPaiseToRupees(o.upcoming30DaysTotalPaiseText)} across ${o.upcoming30DaysCount} scheduled renewals | Overdue alerts: ${o.overduePaymentsCount}`
      );
      const upcoming = subscriptionsData.analytics.upcomingPayments
        .slice(0, 5)
        .map(
          (s) =>
            `${s.name}: ${formatPaiseToRupees(s.amountPaiseText)} due ${s.nextBillingDate}`
        );
      if (upcoming.length > 0) {
        summaryLines.push(`- Next Scheduled: ${upcoming.join(" | ")}`);
      }
    } else {
      summaryLines.push("SUBSCRIPTIONS: No active subscriptions or trials.");
    }
  }

  // 8. Loans & Debts
  if (loansMetricsRes?.success && loansMetricsRes.data) {
    const m = loansMetricsRes.data;
    const loans = loansListRes?.success && loansListRes.data ? loansListRes.data : [];
    if (m.activeLoansCount > 0 || m.settledLoansCount > 0) {
      hasAnyData = true;
      summaryLines.push(
        `LOANS & DEBTS:`,
        `- Outstanding Money Borrowed (Debt you owe): ${formatPaiseToRupees(m.outstandingBorrowedPaise)} (Total borrowed: ${formatPaiseToRupees(m.totalBorrowedPaise)})`,
        `- Outstanding Money Lent (Owed to you): ${formatPaiseToRupees(m.outstandingLentPaise)} (Total lent: ${formatPaiseToRupees(m.totalLentPaise)})`,
        `- Active Loans: ${m.activeLoansCount} (${m.overdueLoansCount} overdue) | Settled: ${m.settledLoansCount}`,
        `- Interest Received: ${formatPaiseToRupees(m.totalInterestReceivedPaise)} | Interest Paid: ${formatPaiseToRupees(m.totalInterestPaidPaise)}`
      );
      const activeLoanRows = loans
        .filter((l) => l.status !== "settled" && l.status !== "closed")
        .slice(0, 4)
        .map(
          (l) =>
            `${l.contact_name} (${l.type}): ${formatPaiseToRupees(l.outstanding_principal)} outstanding${l.due_date ? `, due ${l.due_date}` : ""}`
        );
      if (activeLoanRows.length > 0) {
        summaryLines.push(`- Active Agreements: ${activeLoanRows.join(" | ")}`);
      }
    } else {
      summaryLines.push("LOANS & DEBTS: No loan or debt records found.");
    }
  }

  // 9. Employment & EPF
  if (employmentMetricsRes?.success && employmentMetricsRes.data) {
    const e = employmentMetricsRes.data;
    if (e.activeProfilesCount > 0 || e.totalSalaryReceivedYtdPaise > BigInt(0)) {
      hasAnyData = true;
      summaryLines.push(
        `EMPLOYMENT & SALARY (Confirmed vs Expected):`,
        `- Confirmed Salary Received YTD: ${formatPaiseToRupees(e.totalSalaryReceivedYtdPaise)} (Confirmed Bonus YTD: ${formatPaiseToRupees(e.totalBonusReceivedYtdPaise)})`,
        `- Expected Monthly Net Take-Home: ${formatPaiseToRupees(e.expectedMonthlyNetPaise)} (Gross: ${formatPaiseToRupees(e.currentMonthlyGrossPaise)})`,
        `- Pending / Unsettled Salary Payslips: ${formatPaiseToRupees(e.outstandingSalaryPaise)}`
      );
    } else {
      summaryLines.push("EMPLOYMENT & SALARY: No employment profile or confirmed salary payments found.");
    }
  }

  if (epfDataRes?.success && epfDataRes.data) {
    const epf = epfDataRes.data;
    let corpusTotal = BigInt(0);
    let empTotal = BigInt(0);
    let emprTotal = BigInt(0);
    let vpfTotal = BigInt(0);
    let intTotal = BigInt(0);
    let wdTotal = BigInt(0);

    for (const acc of epf.accounts) {
      corpusTotal += parsePaiseNumericToBigInt(acc.total_current_balance_paise);
      empTotal += parsePaiseNumericToBigInt(acc.total_employee_contributions_paise);
      emprTotal += parsePaiseNumericToBigInt(acc.total_employer_contributions_paise);
      vpfTotal += parsePaiseNumericToBigInt(acc.total_vpf_contributions_paise);
      intTotal +=
        parsePaiseNumericToBigInt(acc.total_employee_interest_paise) +
        parsePaiseNumericToBigInt(acc.total_employer_interest_paise);
      wdTotal += parsePaiseNumericToBigInt(acc.total_withdrawals_paise);
    }
    if (epf.accounts.length > 0) {
      hasAnyData = true;
      summaryLines.push(
        `EPF RETIREMENT CORPUS (Employer EPF is retirement benefit, NOT cash received):`,
        `- Total EPF Corpus: ${formatPaiseToRupees(corpusTotal)}`,
        `- Employee Contribution: ${formatPaiseToRupees(empTotal)} | Employer Contribution: ${formatPaiseToRupees(emprTotal)} | VPF: ${formatPaiseToRupees(vpfTotal)}`,
        `- Interest Earned: ${formatPaiseToRupees(intTotal)} | Withdrawals: ${formatPaiseToRupees(wdTotal)}`
      );
    } else {
      summaryLines.push("EPF: No EPF accounts configured.");
    }
  }

  const reportingPeriodLabel =
    intent.period === "this_week"
      ? `Last 7 days (${addDays(todayStr, -6)} to ${todayStr})`
      : cashFlowData
        ? `${cashFlowData.filters.startDate} to ${cashFlowData.filters.endDate}`
        : todayStr;

  return {
    reportingPeriodLabel,
    timezone,
    summaryLines,
    hasAnyData,
  };
}
