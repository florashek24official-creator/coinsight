import { z } from "zod";
import type {
  AccountType,
  SavingsGoalEntryType,
  SavingsGoalStatus,
} from "@/src/types/database.types";
import { parsePaiseNumericToBigInt } from "../finance/money";
import { shiftMonthKey, parseMonthBounds } from "./budgets";

export const SAVINGS_GOAL_STATUSES: [
  SavingsGoalStatus,
  ...SavingsGoalStatus[],
] = ["active", "paused", "completed", "archived"];

export const SAVINGS_GOAL_ENTRY_TYPES: [
  SavingsGoalEntryType,
  ...SavingsGoalEntryType[],
] = ["contribution", "withdrawal"];

export type SavingsGoalFilterStatus =
  | "all_unarchived"
  | "active"
  | "paused"
  | "completed"
  | "archived";

export type SavingsGoalSortOption =
  | "progress_desc"
  | "saved_desc"
  | "target_desc"
  | "target_date_asc"
  | "created_desc"
  | "name_asc";

export const SAVINGS_GOAL_PRESET_TEMPLATES = [
  {
    name: "Emergency Fund",
    description:
      "3 to 6 months of essential living expenses set aside for unexpected events.",
    icon: "ShieldCheck",
    color: "#14B8A6",
    suggestedAmount: "150000",
  },
  {
    name: "Wedding Expenses",
    description:
      "Dedicated savings fund for ceremony, venue, and celebration milestones.",
    icon: "Sparkles",
    color: "#EC4899",
    suggestedAmount: "500000",
  },
  {
    name: "Travel",
    description:
      "Flights, accommodation, and experiences for upcoming vacations.",
    icon: "Plane",
    color: "#38BDF8",
    suggestedAmount: "75000",
  },
  {
    name: "Buy a Vehicle",
    description:
      "Down payment or full purchase fund for a car or two-wheeler.",
    icon: "Car",
    color: "#FB923C",
    suggestedAmount: "300000",
  },
  {
    name: "New Laptop",
    description: "Workstation or hardware upgrade fund.",
    icon: "Laptop",
    color: "#6366F1",
    suggestedAmount: "120000",
  },
  {
    name: "General Savings",
    description:
      "Flexible long-term personal reserve for future priorities.",
    icon: "PiggyBank",
    color: "#34D399",
    suggestedAmount: "100000",
  },
] as const;

export const SAVINGS_GOAL_ICON_OPTIONS = [
  { id: "PiggyBank", label: "Piggy Bank" },
  { id: "ShieldCheck", label: "Emergency Shield" },
  { id: "Plane", label: "Travel & Flights" },
  { id: "Car", label: "Vehicle" },
  { id: "Laptop", label: "Laptop & Tech" },
  { id: "Home", label: "Home & Property" },
  { id: "Sparkles", label: "Wedding & Special" },
  { id: "GraduationCap", label: "Education" },
  { id: "HeartPulse", label: "Healthcare" },
  { id: "Gift", label: "Gift & Celebration" },
  { id: "Smartphone", label: "Gadgets" },
  { id: "Briefcase", label: "Career & Business" },
  { id: "Building2", label: "Real Estate" },
  { id: "Landmark", label: "Reserve Fund" },
  { id: "Coins", label: "Wealth Pool" },
  { id: "TrendingUp", label: "Growth Target" },
  { id: "Wallet", label: "Cash Cushion" },
  { id: "Gamepad2", label: "Gaming & Hobby" },
  { id: "Music", label: "Music & Gear" },
  { id: "Dumbbell", label: "Fitness & Wellness" },
] as const;

export const SAVINGS_GOAL_COLOR_OPTIONS = [
  { hex: "#14B8A6", label: "Teal" },
  { hex: "#34D399", label: "Emerald Green" },
  { hex: "#42D6C5", label: "Cyan Mint" },
  { hex: "#38BDF8", label: "Sky Blue" },
  { hex: "#60A5FA", label: "Royal Blue" },
  { hex: "#6366F1", label: "Indigo" },
  { hex: "#818CF8", label: "Soft Violet" },
  { hex: "#8B5CF6", label: "Purple" },
  { hex: "#A855F7", label: "Orchid" },
  { hex: "#EC4899", label: "Pink" },
  { hex: "#F472B6", label: "Rose" },
  { hex: "#F87171", label: "Coral Red" },
  { hex: "#FB923C", label: "Warm Orange" },
  { hex: "#FBBF24", label: "Amber Gold" },
  { hex: "#F59E0B", label: "Ochre Yellow" },
  { hex: "#64748B", label: "Cool Gray" },
] as const;

export interface ComputedSavingsGoalMetrics {
  targetAmountPaise: number;
  targetAmountPaiseText: string;
  totalContributionsPaise: number;
  totalContributionsPaiseText: string;
  totalWithdrawalsPaise: number;
  totalWithdrawalsPaiseText: string;
  savedAmountPaise: number;
  savedAmountPaiseText: string;
  remainingAmountPaise: number;
  remainingAmountPaiseText: string;
  excessAmountPaise: number;
  excessAmountPaiseText: string;
  progressPercentage: number; // 1 decimal precision, can exceed 100%
  progressBarPercent: number; // Visually capped at 0..100
  isTargetReached: boolean;
  contributionCount: number;
  withdrawalCount: number;
}

export interface MonthlyGoalContributionPoint {
  monthKey: string; // "YYYY-MM"
  label: string; // "November 2026"
  shortLabel: string; // "Nov 2026"
  contributionsPaise: number;
  contributionsPaiseText: string;
  withdrawalsPaise: number;
  withdrawalsPaiseText: string;
  netSavedPaise: number;
  netSavedPaiseText: string;
  entryCount: number;
}

export interface GoalCompletionProjection {
  hasEnoughData: boolean;
  isTargetReached: boolean;
  averageMonthlyNetPaise: number;
  averageMonthlyNetPaiseText: string;
  activeMonthsAnalyzed: number;
  totalContributionEntries: number;
  estimatedMonthsRemaining: number | null;
  projectedCompletionMonthKey: string | null;
  projectedCompletionLabel: string | null;
  onTrackForTargetDate: boolean | null;
  guidanceMessage: string;
}

/**
 * Computes exact savings goal balances and progress from database NUMERIC aggregate totals
 * using pure BigInt integer paise arithmetic.
 */
export function computeSavingsGoalMetricsFromAggregates(params: {
  targetAmountPaise: string | number | bigint;
  totalContributionsPaise: string | number | bigint;
  totalWithdrawalsPaise: string | number | bigint;
  contributionCount: number | string;
  withdrawalCount: number | string;
}): ComputedSavingsGoalMetrics {
  const rawTargetBig = parsePaiseNumericToBigInt(params.targetAmountPaise);
  const targetBig = rawTargetBig > BigInt(0) ? rawTargetBig : BigInt(0);

  const rawContribBig = parsePaiseNumericToBigInt(
    params.totalContributionsPaise
  );
  const contributionsBig =
    rawContribBig > BigInt(0) ? rawContribBig : BigInt(0);

  const rawWithdrawBig = parsePaiseNumericToBigInt(
    params.totalWithdrawalsPaise
  );
  const withdrawalsBig =
    rawWithdrawBig > BigInt(0) ? rawWithdrawBig : BigInt(0);

  const contributionCount = Math.max(
    0,
    Math.trunc(Number(params.contributionCount) || 0)
  );
  const withdrawalCount = Math.max(
    0,
    Math.trunc(Number(params.withdrawalCount) || 0)
  );

  const rawSavedBig = contributionsBig - withdrawalsBig;
  const savedBig = rawSavedBig > BigInt(0) ? rawSavedBig : BigInt(0);

  const remainingBig =
    targetBig > savedBig ? targetBig - savedBig : BigInt(0);
  const excessBig =
    savedBig > targetBig ? savedBig - targetBig : BigInt(0);
  const isTargetReached = targetBig > BigInt(0) && savedBig >= targetBig;

  if (targetBig <= BigInt(0)) {
    return {
      targetAmountPaise: 0,
      targetAmountPaiseText: "0",
      totalContributionsPaise: Number(contributionsBig),
      totalContributionsPaiseText: contributionsBig.toString(),
      totalWithdrawalsPaise: Number(withdrawalsBig),
      totalWithdrawalsPaiseText: withdrawalsBig.toString(),
      savedAmountPaise: Number(savedBig),
      savedAmountPaiseText: savedBig.toString(),
      remainingAmountPaise: 0,
      remainingAmountPaiseText: "0",
      excessAmountPaise: Number(savedBig),
      excessAmountPaiseText: savedBig.toString(),
      progressPercentage: savedBig > BigInt(0) ? 100 : 0,
      progressBarPercent: savedBig > BigInt(0) ? 100 : 0,
      isTargetReached: savedBig > BigInt(0),
      contributionCount,
      withdrawalCount,
    };
  }

  // Compute progress percentage with 1-decimal precision using BigInt basis points (1/10th of 1%)
  const basisPointsBig = (savedBig * BigInt(1000)) / targetBig;
  const wholePercentBig = basisPointsBig / BigInt(10);
  const tenthPercentBig = basisPointsBig % BigInt(10);
  let progressPercentage = Number(`${wholePercentBig}.${tenthPercentBig}`);

  // Guard: If savedBig < targetBig, never round display up to 100.0%
  if (savedBig < targetBig && progressPercentage >= 100) {
    progressPercentage = 99.9;
  }
  // Guard: If savedBig > 0 and < 0.1%, display 0.1%
  if (savedBig > BigInt(0) && basisPointsBig === BigInt(0)) {
    progressPercentage = 0.1;
  }

  const progressBarPercent =
    savedBig === BigInt(0)
      ? 0
      : basisPointsBig >= BigInt(1000)
        ? 100
        : Math.max(2, Number((basisPointsBig + BigInt(5)) / BigInt(10)));

  return {
    targetAmountPaise: Number(targetBig),
    targetAmountPaiseText: targetBig.toString(),
    totalContributionsPaise: Number(contributionsBig),
    totalContributionsPaiseText: contributionsBig.toString(),
    totalWithdrawalsPaise: Number(withdrawalsBig),
    totalWithdrawalsPaiseText: withdrawalsBig.toString(),
    savedAmountPaise: Number(savedBig),
    savedAmountPaiseText: savedBig.toString(),
    remainingAmountPaise: Number(remainingBig),
    remainingAmountPaiseText: remainingBig.toString(),
    excessAmountPaise: Number(excessBig),
    excessAmountPaiseText: excessBig.toString(),
    progressPercentage,
    progressBarPercent,
    isTargetReached,
    contributionCount,
    withdrawalCount,
  };
}

/**
 * Computes exact savings goal balances and progress from a list of entries
 * using BigInt integer paise arithmetic.
 */
export function computeSavingsGoalMetrics(
  targetAmountPaise: string | number | bigint,
  entries: ReadonlyArray<{
    entry_type: SavingsGoalEntryType;
    amount: string | number | bigint;
  }>
): ComputedSavingsGoalMetrics {
  let contributionsBig = BigInt(0);
  let withdrawalsBig = BigInt(0);
  let contributionCount = 0;
  let withdrawalCount = 0;

  for (const entry of entries) {
    const rawAmt = parsePaiseNumericToBigInt(entry.amount);
    const amtBig = rawAmt > BigInt(0) ? rawAmt : BigInt(0);
    if (entry.entry_type === "contribution") {
      contributionsBig += amtBig;
      contributionCount += 1;
    } else if (entry.entry_type === "withdrawal") {
      withdrawalsBig += amtBig;
      withdrawalCount += 1;
    }
  }

  return computeSavingsGoalMetricsFromAggregates({
    targetAmountPaise,
    totalContributionsPaise: contributionsBig,
    totalWithdrawalsPaise: withdrawalsBig,
    contributionCount,
    withdrawalCount,
  });
}

/**
 * Computes exact calendar days remaining between todayDateStr (YYYY-MM-DD)
 * and targetDateStr (YYYY-MM-DD).
 * Returns null if targetDateStr is not set or invalid.
 */
export function computeDaysRemaining(
  targetDateStr: string | null | undefined,
  todayDateStr: string
): number | null {
  if (!targetDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(targetDateStr)) {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(todayDateStr)) {
    return null;
  }

  const [tY, tM, tD] = targetDateStr.split("-").map(Number);
  const [cY, cM, cD] = todayDateStr.split("-").map(Number);

  const targetUtc = Date.UTC(tY!, tM! - 1, tD!);
  const todayUtc = Date.UTC(cY!, cM! - 1, cD!);

  const diffMs = targetUtc - todayUtc;
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Builds a 6-month contribution and withdrawal summary from pre-aggregated
 * NUMERIC monthly totals returned by the database view `public.savings_goal_monthly_totals`.
 */
export function computeMonthlyContributionSummaryFromTotals(
  monthlyTotals: ReadonlyArray<{
    month_key: string;
    contributions_paise: string | number | bigint;
    withdrawals_paise: string | number | bigint;
    entry_count: number | string;
  }>,
  currentMonthKey: string,
  monthsCount = 6
): MonthlyGoalContributionPoint[] {
  const monthKeys: string[] = [];
  for (let offset = -(monthsCount - 1); offset <= 0; offset++) {
    monthKeys.push(shiftMonthKey(currentMonthKey, offset));
  }

  const mapByMonth = new Map<
    string,
    { contribBig: bigint; withdrawBig: bigint; count: number }
  >();

  for (const key of monthKeys) {
    mapByMonth.set(key, {
      contribBig: BigInt(0),
      withdrawBig: BigInt(0),
      count: 0,
    });
  }

  for (const row of monthlyTotals) {
    const bucket = mapByMonth.get(row.month_key);
    if (!bucket) continue;
    const cBig = parsePaiseNumericToBigInt(row.contributions_paise);
    const wBig = parsePaiseNumericToBigInt(row.withdrawals_paise);
    if (cBig > BigInt(0)) bucket.contribBig += cBig;
    if (wBig > BigInt(0)) bucket.withdrawBig += wBig;
    bucket.count += Math.max(0, Math.trunc(Number(row.entry_count) || 0));
  }

  return monthKeys.map((mKey) => {
    const bounds = parseMonthBounds(mKey);
    const bucket = mapByMonth.get(mKey)!;
    const netBig = bucket.contribBig - bucket.withdrawBig;

    return {
      monthKey: mKey,
      label: bounds?.label ?? mKey,
      shortLabel: bounds?.shortLabel ?? mKey,
      contributionsPaise: Number(bucket.contribBig),
      contributionsPaiseText: bucket.contribBig.toString(),
      withdrawalsPaise: Number(bucket.withdrawBig),
      withdrawalsPaiseText: bucket.withdrawBig.toString(),
      netSavedPaise: Number(netBig),
      netSavedPaiseText: netBig.toString(),
      entryCount: bucket.count,
    };
  });
}

/**
 * Builds a 6-month contribution and withdrawal summary ending at currentMonthKey ("YYYY-MM")
 * from raw entries using BigInt integer paise arithmetic.
 */
export function computeMonthlyContributionSummary(
  entries: ReadonlyArray<{
    entry_type: SavingsGoalEntryType;
    amount: string | number | bigint;
    entry_date: string;
  }>,
  currentMonthKey: string,
  monthsCount = 6
): MonthlyGoalContributionPoint[] {
  const agg = new Map<
    string,
    { contribBig: bigint; withdrawBig: bigint; count: number }
  >();

  for (const entry of entries) {
    const mKey = (entry.entry_date || "").slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(mKey)) continue;
    const cur = agg.get(mKey) ?? {
      contribBig: BigInt(0),
      withdrawBig: BigInt(0),
      count: 0,
    };
    const rawAmt = parsePaiseNumericToBigInt(entry.amount);
    const amtBig = rawAmt > BigInt(0) ? rawAmt : BigInt(0);
    if (entry.entry_type === "contribution") {
      cur.contribBig += amtBig;
    } else if (entry.entry_type === "withdrawal") {
      cur.withdrawBig += amtBig;
    }
    cur.count += 1;
    agg.set(mKey, cur);
  }

  const rows = Array.from(agg.entries()).map(([month_key, v]) => ({
    month_key,
    contributions_paise: v.contribBig,
    withdrawals_paise: v.withdrawBig,
    entry_count: v.count,
  }));

  return computeMonthlyContributionSummaryFromTotals(
    rows,
    currentMonthKey,
    monthsCount
  );
}

/**
 * Computes a target completion projection from database-aggregated NUMERIC monthly totals
 * and goal summary stats without loading all historical entries into memory.
 */
export function computeGoalCompletionProjectionFromTotals(params: {
  targetAmountPaise: string | number | bigint;
  savedAmountPaise: string | number | bigint;
  remainingAmountPaise: string | number | bigint;
  targetDate: string | null;
  currentMonthKey: string;
  totalContributionEntries: number;
  earliestEntryDate: string | null;
  monthlySummary: ReadonlyArray<MonthlyGoalContributionPoint>;
}): GoalCompletionProjection {
  const {
    targetAmountPaise,
    savedAmountPaise,
    remainingAmountPaise,
    targetDate,
    currentMonthKey,
    totalContributionEntries,
    earliestEntryDate,
    monthlySummary,
  } = params;

  const targetBig = parsePaiseNumericToBigInt(targetAmountPaise);
  const savedBig = parsePaiseNumericToBigInt(savedAmountPaise);
  const remainingBig = parsePaiseNumericToBigInt(remainingAmountPaise);

  if (targetBig > BigInt(0) && savedBig >= targetBig) {
    return {
      hasEnoughData: true,
      isTargetReached: true,
      averageMonthlyNetPaise: 0,
      averageMonthlyNetPaiseText: "0",
      activeMonthsAnalyzed: 0,
      totalContributionEntries,
      estimatedMonthsRemaining: 0,
      projectedCompletionMonthKey: currentMonthKey,
      projectedCompletionLabel: "Target Reached",
      onTrackForTargetDate: true,
      guidanceMessage:
        "You have reached 100% of this savings goal target. You can mark the goal as completed or continue adding funds.",
    };
  }

  // Require at least 2 contribution entries to establish an actual historical pattern
  if (totalContributionEntries < 2 || savedBig <= BigInt(0)) {
    return {
      hasEnoughData: false,
      isTargetReached: false,
      averageMonthlyNetPaise: 0,
      averageMonthlyNetPaiseText: "0",
      activeMonthsAnalyzed: 0,
      totalContributionEntries,
      estimatedMonthsRemaining: null,
      projectedCompletionMonthKey: null,
      projectedCompletionLabel: null,
      onTrackForTargetDate: null,
      guidanceMessage:
        totalContributionEntries === 0
          ? "No contributions recorded yet. Add at least 2 contributions over time to unlock a projected completion date."
          : "Insufficient historical data for a reliable projection. Record at least one more contribution to estimate your completion timeline.",
    };
  }

  const earliestMonthKey =
    earliestEntryDate && /^\d{4}-\d{2}/.test(earliestEntryDate)
      ? earliestEntryDate.slice(0, 7)
      : currentMonthKey;

  const [eY, eM] = earliestMonthKey.split("-").map(Number);
  const [cY, cM] = currentMonthKey.split("-").map(Number);

  const rawMonthSpan = Math.max(1, (cY! - eY!) * 12 + (cM! - eM!) + 1);
  const windowMonths = Math.min(6, rawMonthSpan);
  const windowStartMonthKey = shiftMonthKey(
    currentMonthKey,
    -(windowMonths - 1)
  );

  let windowNetBig = BigInt(0);
  for (const pt of monthlySummary) {
    if (pt.monthKey >= windowStartMonthKey && pt.monthKey <= currentMonthKey) {
      windowNetBig +=
        parsePaiseNumericToBigInt(
          pt.contributionsPaiseText ?? pt.contributionsPaise
        ) -
        parsePaiseNumericToBigInt(
          pt.withdrawalsPaiseText ?? pt.withdrawalsPaise
        );
    }
  }

  if (windowNetBig <= BigInt(0)) {
    return {
      hasEnoughData: false,
      isTargetReached: false,
      averageMonthlyNetPaise: 0,
      averageMonthlyNetPaiseText: "0",
      activeMonthsAnalyzed: windowMonths,
      totalContributionEntries,
      estimatedMonthsRemaining: null,
      projectedCompletionMonthKey: null,
      projectedCompletionLabel: null,
      onTrackForTargetDate: null,
      guidanceMessage:
        "Recent withdrawals equal or exceed recent contributions. Resume positive net contributions to generate a completion projection.",
    };
  }

  const avgMonthlyNetBig = windowNetBig / BigInt(windowMonths);
  if (avgMonthlyNetBig <= BigInt(0)) {
    return {
      hasEnoughData: false,
      isTargetReached: false,
      averageMonthlyNetPaise: 0,
      averageMonthlyNetPaiseText: "0",
      activeMonthsAnalyzed: windowMonths,
      totalContributionEntries,
      estimatedMonthsRemaining: null,
      projectedCompletionMonthKey: null,
      projectedCompletionLabel: null,
      onTrackForTargetDate: null,
      guidanceMessage:
        "Average monthly net contribution is too small to project a completion date.",
    };
  }

  // Ceiling integer division: ceil(remainingBig / avgMonthlyNetBig)
  const monthsRemainingBig =
    (remainingBig + avgMonthlyNetBig - BigInt(1)) / avgMonthlyNetBig;
  const estimatedMonthsRemaining =
    monthsRemainingBig > BigInt(600)
      ? 600
      : Math.max(1, Number(monthsRemainingBig));

  const projectedMonthKey = shiftMonthKey(
    currentMonthKey,
    estimatedMonthsRemaining
  );
  const projectedBounds = parseMonthBounds(projectedMonthKey);
  const projectedLabel = projectedBounds?.label ?? projectedMonthKey;

  let onTrackForTargetDate: boolean | null = null;
  if (targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    const targetMonthKey = targetDate.slice(0, 7);
    onTrackForTargetDate = projectedMonthKey <= targetMonthKey;
  }

  return {
    hasEnoughData: true,
    isTargetReached: false,
    averageMonthlyNetPaise: Number(avgMonthlyNetBig),
    averageMonthlyNetPaiseText: avgMonthlyNetBig.toString(),
    activeMonthsAnalyzed: windowMonths,
    totalContributionEntries,
    estimatedMonthsRemaining,
    projectedCompletionMonthKey: projectedMonthKey,
    projectedCompletionLabel: projectedLabel,
    onTrackForTargetDate,
    guidanceMessage: `Projection based on your historical net savings pace over ${windowMonths} ${
      windowMonths === 1 ? "month" : "months"
    } (${totalContributionEntries} contributions). Projections are estimates, not guarantees.`,
  };
}

/**
 * Computes a target completion projection from raw entry items.
 */
export function computeGoalCompletionProjection(params: {
  targetAmountPaise: string | number | bigint;
  savedAmountPaise: string | number | bigint;
  remainingAmountPaise: string | number | bigint;
  targetDate: string | null;
  currentMonthKey: string;
  entries: ReadonlyArray<{
    entry_type: SavingsGoalEntryType;
    amount: string | number | bigint;
    entry_date: string;
  }>;
}): GoalCompletionProjection {
  const contributionEntries = params.entries.filter(
    (e) => e.entry_type === "contribution"
  );
  const sortedDates = params.entries
    .map((e) => e.entry_date)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();

  const monthlySummary = computeMonthlyContributionSummary(
    params.entries,
    params.currentMonthKey,
    6
  );

  return computeGoalCompletionProjectionFromTotals({
    targetAmountPaise: params.targetAmountPaise,
    savedAmountPaise: params.savedAmountPaise,
    remainingAmountPaise: params.remainingAmountPaise,
    targetDate: params.targetDate,
    currentMonthKey: params.currentMonthKey,
    totalContributionEntries: contributionEntries.length,
    earliestEntryDate: sortedDates[0] ?? null,
    monthlySummary,
  });
}

/**
 * Validates whether a savings goal entry (contribution or withdrawal) can be recorded
 * against a goal and optional associated transfer using pure BigInt comparisons.
 *
 * Association Model:
 * - A goal must have status === 'active' (paused, completed, and archived goals reject entries).
 * - If a transfer is associated:
 *   1. It must not already be linked to any goal entry (1:1 unique transfer association).
 *   2. Both source and destination accounts must be asset accounts (excludes 'credit_card').
 *   3. The entry amount in paise must exactly equal the transfer amount in paise (1:1 amount match).
 * - For withdrawals, the entry amount cannot exceed currentSavedPaise.
 */
export function validateSavingsGoalEntryRules(params: {
  goalStatus: SavingsGoalStatus;
  goalName: string;
  entryType: SavingsGoalEntryType;
  entryAmountPaise: string | number | bigint;
  currentSavedPaise: string | number | bigint;
  transfer?: {
    id: string;
    amountPaise: string | number | bigint;
    fromAccountType: AccountType;
    toAccountType: AccountType;
    isAlreadyLinked: boolean;
  } | null;
}):
  | {
      valid: true;
    }
  | {
      valid: false;
      error: string;
      field?: "amount" | "transferId";
    } {
  const {
    goalStatus,
    goalName,
    entryType,
    entryAmountPaise,
    currentSavedPaise,
    transfer,
  } = params;

  const entryAmountBig = parsePaiseNumericToBigInt(entryAmountPaise);
  const currentSavedBig = parsePaiseNumericToBigInt(currentSavedPaise);

  if (goalStatus === "archived") {
    return {
      valid: false,
      error: `Cannot record a ${entryType} on archived goal "${goalName}". Resume the goal to active first.`,
    };
  }

  if (goalStatus === "paused") {
    return {
      valid: false,
      error: `"${goalName}" is currently paused. Resume the goal before recording a ${entryType}.`,
    };
  }

  if (goalStatus === "completed") {
    return {
      valid: false,
      error: `"${goalName}" is marked as completed. Resume the goal before recording another ${entryType}.`,
    };
  }

  if (entryAmountBig <= BigInt(0)) {
    return {
      valid: false,
      error: "Amount must be strictly greater than zero.",
      field: "amount",
    };
  }

  if (transfer) {
    if (transfer.isAlreadyLinked) {
      return {
        valid: false,
        error:
          "This transfer is already associated with a savings goal entry. Each transfer can only be linked once to prevent double counting.",
        field: "transferId",
      };
    }

    if (
      transfer.fromAccountType === "credit_card" ||
      transfer.toAccountType === "credit_card"
    ) {
      return {
        valid: false,
        error:
          "Credit card transfers represent debt settlements and cannot be linked to a savings goal. Only asset-to-asset transfers (bank, wallet, cash) can be associated.",
        field: "transferId",
      };
    }

    const transferAmountBig = parsePaiseNumericToBigInt(transfer.amountPaise);
    if (entryAmountBig !== transferAmountBig) {
      return {
        valid: false,
        error:
          "When associating an inter-account transfer, the entry amount must match the exact transfer amount (1:1 transfer association).",
        field: "amount",
      };
    }
  }

  if (entryType === "withdrawal" && entryAmountBig > currentSavedBig) {
    return {
      valid: false,
      error: `Withdrawal amount exceeds the current saved balance for "${goalName}".`,
      field: "amount",
    };
  }

  return { valid: true };
}

export function getSavingsGoalStatusLabel(status: SavingsGoalStatus): string {
  switch (status) {
    case "active":
      return "Active";
    case "paused":
      return "Paused";
    case "completed":
      return "Completed";
    case "archived":
      return "Archived";
  }
}

export const DATE_YYYY_MM_DD_REGEX =
  /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_YYYY_MM_DD_REGEX.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d || y < 2000 || y > 2100) {
    return false;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export const savingsGoalNameSchema = z
  .string()
  .trim()
  .min(1, "Goal name is required.")
  .max(80, "Goal name must be 80 characters or fewer.");

export const savingsGoalDescriptionSchema = z
  .string()
  .trim()
  .max(500, "Description must be 500 characters or fewer.")
  .optional()
  .nullable();

export const savingsGoalTargetDateSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine(
    (val) => !val || val === "" || isValidCalendarDate(val),
    "Please enter a valid target date (YYYY-MM-DD)."
  );

export const savingsGoalIconSchema = z
  .string()
  .trim()
  .min(1, "Please select an icon.")
  .max(50, "Icon identifier cannot exceed 50 characters.");

export const savingsGoalColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Please select a valid hex color (e.g. #14B8A6).");

export const createSavingsGoalSchema = z.object({
  name: savingsGoalNameSchema,
  description: savingsGoalDescriptionSchema,
  targetAmount: z.string().trim().min(1, "Target amount is required."),
  targetDate: savingsGoalTargetDateSchema,
  icon: savingsGoalIconSchema,
  color: savingsGoalColorSchema,
});

export const updateSavingsGoalSchema = z.object({
  goalId: z.string().uuid("Invalid savings goal identifier."),
  name: savingsGoalNameSchema,
  description: savingsGoalDescriptionSchema,
  targetAmount: z.string().trim().min(1, "Target amount is required."),
  targetDate: savingsGoalTargetDateSchema,
  icon: savingsGoalIconSchema,
  color: savingsGoalColorSchema,
});

export const addSavingsGoalEntrySchema = z.object({
  goalId: z.string().uuid("Invalid savings goal identifier."),
  entryType: z.enum(SAVINGS_GOAL_ENTRY_TYPES),
  amount: z.string().trim().min(1, "Amount is required."),
  entryDate: z
    .string()
    .trim()
    .refine(isValidCalendarDate, "Please select a valid date (YYYY-MM-DD)."),
  note: z
    .string()
    .trim()
    .max(500, "Note must be 500 characters or fewer.")
    .optional()
    .nullable(),
  transferId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(
      (val) =>
        !val ||
        val === "" ||
        val === "none" ||
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          val
        ),
      "Invalid transfer identifier."
    ),
  confirmed: z.boolean().optional(),
});

export const savingsGoalIdSchema = z.object({
  goalId: z.string().uuid("Invalid savings goal identifier."),
});

export interface SavingsGoalActionState {
  status: "idle" | "success" | "error";
  message?: string;
  goalId?: string;
  entryId?: string;
  fieldErrors?: {
    name?: string[];
    description?: string[];
    targetAmount?: string[];
    targetDate?: string[];
    icon?: string[];
    color?: string[];
    amount?: string[];
    entryDate?: string[];
    note?: string[];
    transferId?: string[];
    confirmed?: string[];
  };
}
