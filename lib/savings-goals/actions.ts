"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  formatPaiseToRupees,
  parsePaiseNumericToBigInt,
  parseRupeesToPaise,
} from "@/lib/finance/money";
import type {
  AccountType,
  SavingsGoalEntryType,
  SavingsGoalStatus,
} from "@/src/types/database.types";
import { shiftMonthKey } from "@/lib/validations/budgets";
import {
  type GoalCompletionProjection,
  type MonthlyGoalContributionPoint,
  type SavingsGoalActionState,
  addSavingsGoalEntrySchema,
  computeDaysRemaining,
  computeGoalCompletionProjectionFromTotals,
  computeMonthlyContributionSummaryFromTotals,
  computeSavingsGoalMetricsFromAggregates,
  createSavingsGoalSchema,
  savingsGoalIdSchema,
  updateSavingsGoalSchema,
  validateSavingsGoalEntryRules,
} from "@/lib/validations/savings-goals";

export interface LinkedTransferInfo {
  id: string;
  amountPaise: number;
  currency: string;
  transferDate: string;
  description: string | null;
  notes: string | null;
  fromAccountId: string;
  fromAccountName: string;
  fromAccountType: AccountType;
  toAccountId: string;
  toAccountName: string;
  toAccountType: AccountType;
}

export interface SelectableTransferItem extends LinkedTransferInfo {
  isLinked: boolean;
  linkedGoalId: string | null;
  linkedGoalName: string | null;
  linkedEntryId: string | null;
  linkedEntryType: SavingsGoalEntryType | null;
  isAssetToAsset: boolean;
}

export interface SavingsGoalEntryItem {
  id: string;
  userId: string;
  goalId: string;
  goalName: string;
  goalIcon: string;
  goalColor: string;
  entryType: SavingsGoalEntryType;
  amountPaise: number;
  entryDate: string;
  note: string | null;
  transferId: string | null;
  transfer: LinkedTransferInfo | null;
  createdAt: string;
}

export interface SavingsGoalWithMetrics {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  targetAmountPaise: number;
  targetAmountPaiseText: string;
  savedAmountPaise: number;
  savedAmountPaiseText: string;
  remainingAmountPaise: number;
  remainingAmountPaiseText: string;
  excessAmountPaise: number;
  excessAmountPaiseText: string;
  totalContributionsPaise: number;
  totalContributionsPaiseText: string;
  totalWithdrawalsPaise: number;
  totalWithdrawalsPaiseText: string;
  progressPercentage: number;
  progressBarPercent: number;
  isTargetReached: boolean;
  targetDate: string | null;
  daysRemaining: number | null;
  icon: string;
  color: string;
  status: SavingsGoalStatus;
  contributionCount: number;
  withdrawalCount: number;
  totalEntriesCount: number;
  currentMonthContributionsPaise: number;
  currentMonthContributionsPaiseText: string;
  currentMonthWithdrawalsPaise: number;
  currentMonthWithdrawalsPaiseText: string;
  currentMonthNetPaise: number;
  currentMonthNetPaiseText: string;
  projection: GoalCompletionProjection;
  monthlySummary: MonthlyGoalContributionPoint[];
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  archivedAt: string | null;
}

export interface SavingsGoalsOverviewMetrics {
  activeGoalsCount: number;
  pausedGoalsCount: number;
  completedGoalsCount: number;
  archivedGoalsCount: number;
  totalGoalsCount: number;
  combinedTargetAmountPaise: number; // Strictly active goals
  combinedTargetAmountPaiseText: string;
  totalSavedAmountPaise: number; // Strictly active goals
  totalSavedAmountPaiseText: string;
  totalRemainingAmountPaise: number; // Strictly active goals
  totalRemainingAmountPaiseText: string;
  overallProgressPercentage: number; // Strictly active goals
  overallProgressBarPercent: number; // Strictly active goals
  allUnarchivedSavedPaise: number; // Active + Paused + Completed
  allUnarchivedSavedPaiseText: string;
  completedGoalsSavedPaise: number;
  completedGoalsSavedPaiseText: string;
  currentMonthContributionsPaise: number;
  currentMonthContributionsPaiseText: string;
  currentMonthWithdrawalsPaise: number;
  currentMonthWithdrawalsPaiseText: string;
  currentMonthNetSavedPaise: number;
  currentMonthNetSavedPaiseText: string;
  currentMonthKey: string;
  todayDateStr: string;
  timezone: string;
}

export interface SavingsGoalsPageData {
  overview: SavingsGoalsOverviewMetrics;
  goals: SavingsGoalWithMetrics[];
  recentEntries: SavingsGoalEntryItem[];
  availableTransfers: SelectableTransferItem[];
}

export interface PaginatedGoalHistory {
  entries: SavingsGoalEntryItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  entryTypeFilter: "all" | SavingsGoalEntryType;
}

export interface SavingsGoalDetailData {
  goal: SavingsGoalWithMetrics;
  history: PaginatedGoalHistory;
  availableTransfers: SelectableTransferItem[];
  todayDateStr: string;
  timezone: string;
}

interface RawSavingsGoalRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  target_amount: number;
  target_date: string | null;
  icon: string;
  color: string;
  status: SavingsGoalStatus;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  archived_at: string | null;
}

interface RawSavingsGoalSummaryRow {
  goal_id: string;
  user_id: string;
  total_contributions_paise: string | number;
  total_withdrawals_paise: string | number;
  saved_amount_paise: string | number;
  contribution_count: number | string;
  withdrawal_count: number | string;
  total_entries_count: number | string;
  earliest_entry_date: string | null;
}

interface RawSavingsGoalMonthlyTotalRow {
  user_id: string;
  goal_id: string;
  month_key: string;
  contributions_paise: string | number;
  withdrawals_paise: string | number;
  entry_count: number | string;
}

interface RawSavingsGoalEntryRow {
  id: string;
  user_id: string;
  goal_id: string;
  entry_type: SavingsGoalEntryType;
  amount: number;
  entry_date: string;
  note: string | null;
  transfer_id: string | null;
  created_at: string;
}

interface RawTransferRow {
  id: string;
  user_id: string;
  from_account_id: string;
  to_account_id: string;
  currency: string;
  amount: number;
  transfer_date: string;
  description: string | null;
  notes: string | null;
  created_at: string;
}

interface RawAccountRow {
  id: string;
  name: string;
  account_type: AccountType;
}

function getCurrentDateInTimezone(timezone: string): {
  monthKey: string;
  todayDateStr: string;
} {
  let effectiveTz = timezone || "Asia/Kolkata";
  try {
    Intl.DateTimeFormat(undefined, { timeZone: effectiveTz });
  } catch {
    effectiveTz = "Asia/Kolkata";
  }

  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: effectiveTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === "year")?.value ?? 2026);
  const month = Number(parts.find((p) => p.type === "month")?.value ?? 1);
  const day = Number(parts.find((p) => p.type === "day")?.value ?? 1);

  const paddedMonth = String(month).padStart(2, "0");
  const paddedDay = String(day).padStart(2, "0");

  return {
    monthKey: `${year}-${paddedMonth}`,
    todayDateStr: `${year}-${paddedMonth}-${paddedDay}`,
  };
}

function revalidateSavingsGoalsPaths(goalId?: string) {
  revalidatePath("/savings-goals");
  if (goalId) {
    revalidatePath(`/savings-goals/${goalId}`);
  }
  revalidatePath("/dashboard");
}

function throwSafeQueryError(
  context: string,
  err: { message?: string; code?: string }
) {
  console.error(`[SavingsGoals Error] ${context}:`, err.code, err.message);
  throw new Error(
    `Unable to load ${context}. Please ensure migrations 20261119100000_savings_goals_management.sql and 20261119120000_savings_goals_audit_fixes.sql have been applied.`
  );
}

/**
 * Loads all savings goals, active overview summaries, recent activity (latest 15),
 * and linkable asset-to-asset transfers using database-side NUMERIC aggregation views.
 * Never loads all historical entries into memory and checks every query error.
 */
export async function getSavingsGoalsData(): Promise<SavingsGoalsPageData> {
  const user = await requireAuth();
  const supabase = await createClient();

  const profileResult = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  if (profileResult.error) {
    throwSafeQueryError("user profile settings", profileResult.error);
  }

  const timezone = profileResult.data?.timezone || "Asia/Kolkata";
  const { monthKey: currentMonthKey, todayDateStr } =
    getCurrentDateInTimezone(timezone);
  const earliestSixMonthKey = shiftMonthKey(currentMonthKey, -5);

  const [
    goalsResult,
    summariesResult,
    monthlyTotalsResult,
    recentEntriesResult,
    linkedTransfersResult,
    transfersResult,
    accountsResult,
  ] = await Promise.all([
    supabase
      .from("savings_goals")
      .select(
        "id, user_id, name, description, target_amount, target_date, icon, color, status, created_at, updated_at, completed_at, archived_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("savings_goal_summaries")
      .select(
        "goal_id, user_id, total_contributions_paise, total_withdrawals_paise, saved_amount_paise, contribution_count, withdrawal_count, total_entries_count, earliest_entry_date"
      )
      .eq("user_id", user.id),
    supabase
      .from("savings_goal_monthly_totals")
      .select(
        "user_id, goal_id, month_key, contributions_paise, withdrawals_paise, entry_count"
      )
      .eq("user_id", user.id)
      .gte("month_key", earliestSixMonthKey)
      .lte("month_key", currentMonthKey),
    supabase
      .from("savings_goal_entries")
      .select(
        "id, user_id, goal_id, entry_type, amount, entry_date, note, transfer_id, created_at"
      )
      .eq("user_id", user.id)
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(15),
    supabase
      .from("savings_goal_entries")
      .select("id, goal_id, entry_type, transfer_id")
      .eq("user_id", user.id)
      .not("transfer_id", "is", null),
    supabase
      .from("transfers")
      .select(
        "id, user_id, from_account_id, to_account_id, currency, amount, transfer_date, description, notes, created_at"
      )
      .eq("user_id", user.id)
      .order("transfer_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("accounts")
      .select("id, name, account_type")
      .eq("user_id", user.id),
  ]);

  if (goalsResult.error) {
    throwSafeQueryError("savings goals", goalsResult.error);
  }
  if (summariesResult.error) {
    throwSafeQueryError("savings goal summaries", summariesResult.error);
  }
  if (monthlyTotalsResult.error) {
    throwSafeQueryError(
      "monthly savings goal totals",
      monthlyTotalsResult.error
    );
  }
  if (recentEntriesResult.error) {
    throwSafeQueryError(
      "recent savings goal activity",
      recentEntriesResult.error
    );
  }
  if (linkedTransfersResult.error) {
    throwSafeQueryError(
      "linked transfer references",
      linkedTransfersResult.error
    );
  }
  if (transfersResult.error) {
    throwSafeQueryError("account transfers", transfersResult.error);
  }
  if (accountsResult.error) {
    throwSafeQueryError("accounts", accountsResult.error);
  }

  const rawGoals = (goalsResult.data ?? []) as RawSavingsGoalRow[];
  const rawSummaries = (summariesResult.data ??
    []) as RawSavingsGoalSummaryRow[];
  const rawMonthlyTotals = (monthlyTotalsResult.data ??
    []) as RawSavingsGoalMonthlyTotalRow[];
  const rawRecentEntries = (recentEntriesResult.data ??
    []) as RawSavingsGoalEntryRow[];
  const rawTransfers = (transfersResult.data ?? []) as RawTransferRow[];
  const rawAccounts = (accountsResult.data ?? []) as RawAccountRow[];

  const accountMap = new Map<string, RawAccountRow>();
  for (const acc of rawAccounts) {
    accountMap.set(acc.id, acc);
  }

  const goalMetaMap = new Map<string, RawSavingsGoalRow>();
  for (const g of rawGoals) {
    goalMetaMap.set(g.id, g);
  }

  const summaryByGoal = new Map<string, RawSavingsGoalSummaryRow>();
  for (const s of rawSummaries) {
    summaryByGoal.set(s.goal_id, s);
  }

  const monthlyTotalsByGoal = new Map<
    string,
    RawSavingsGoalMonthlyTotalRow[]
  >();
  for (const m of rawMonthlyTotals) {
    const list = monthlyTotalsByGoal.get(m.goal_id) ?? [];
    list.push(m);
    monthlyTotalsByGoal.set(m.goal_id, list);
  }

  const transferLinkMap = new Map<
    string,
    {
      goalId: string;
      goalName: string;
      entryId: string;
      entryType: SavingsGoalEntryType;
    }
  >();

  for (const linkRow of linkedTransfersResult.data ?? []) {
    if (linkRow.transfer_id) {
      const parentGoal = goalMetaMap.get(linkRow.goal_id);
      transferLinkMap.set(linkRow.transfer_id, {
        goalId: linkRow.goal_id,
        goalName: parentGoal?.name ?? "Savings Goal",
        entryId: linkRow.id,
        entryType: linkRow.entry_type as SavingsGoalEntryType,
      });
    }
  }

  const transferInfoMap = new Map<string, LinkedTransferInfo>();
  const availableTransfers: SelectableTransferItem[] = [];

  for (const tr of rawTransfers) {
    const fromAcc = accountMap.get(tr.from_account_id);
    const toAcc = accountMap.get(tr.to_account_id);
    const fromType: AccountType = fromAcc?.account_type ?? "bank";
    const toType: AccountType = toAcc?.account_type ?? "bank";
    const isAssetToAsset =
      fromType !== "credit_card" && toType !== "credit_card";
    const linkInfo = transferLinkMap.get(tr.id);

    const baseInfo: LinkedTransferInfo = {
      id: tr.id,
      amountPaise: Number(tr.amount),
      currency: tr.currency,
      transferDate: tr.transfer_date,
      description: tr.description,
      notes: tr.notes,
      fromAccountId: tr.from_account_id,
      fromAccountName: fromAcc?.name ?? "Source Account",
      fromAccountType: fromType,
      toAccountId: tr.to_account_id,
      toAccountName: toAcc?.name ?? "Destination Account",
      toAccountType: toType,
    };

    transferInfoMap.set(tr.id, baseInfo);

    if (isAssetToAsset) {
      availableTransfers.push({
        ...baseInfo,
        isLinked: Boolean(linkInfo),
        linkedGoalId: linkInfo?.goalId ?? null,
        linkedGoalName: linkInfo?.goalName ?? null,
        linkedEntryId: linkInfo?.entryId ?? null,
        linkedEntryType: linkInfo?.entryType ?? null,
        isAssetToAsset: true,
      });
    }
  }

  // Compute enriched goal items & active overview totals using pure BigInt
  let activeGoalsCount = 0;
  let pausedGoalsCount = 0;
  let completedGoalsCount = 0;
  let archivedGoalsCount = 0;

  let activeTargetBig = BigInt(0);
  let activeSavedBig = BigInt(0);
  let activeRemainingBig = BigInt(0);
  let allUnarchivedSavedBig = BigInt(0);
  let completedSavedBig = BigInt(0);

  let currentMonthContribBig = BigInt(0);
  let currentMonthWithdrawBig = BigInt(0);

  const goals: SavingsGoalWithMetrics[] = rawGoals.map((row) => {
    const summary = summaryByGoal.get(row.id);
    const goalMonthlyRows = monthlyTotalsByGoal.get(row.id) ?? [];

    const metrics = computeSavingsGoalMetricsFromAggregates({
      targetAmountPaise: row.target_amount,
      totalContributionsPaise: summary?.total_contributions_paise ?? "0",
      totalWithdrawalsPaise: summary?.total_withdrawals_paise ?? "0",
      contributionCount: summary?.contribution_count ?? 0,
      withdrawalCount: summary?.withdrawal_count ?? 0,
    });

    const daysRemaining = computeDaysRemaining(row.target_date, todayDateStr);
    const monthlySummary = computeMonthlyContributionSummaryFromTotals(
      goalMonthlyRows,
      currentMonthKey,
      6
    );
    const currentMonthBucket = monthlySummary[monthlySummary.length - 1] ?? {
      contributionsPaise: 0,
      contributionsPaiseText: "0",
      withdrawalsPaise: 0,
      withdrawalsPaiseText: "0",
      netSavedPaise: 0,
      netSavedPaiseText: "0",
    };

    const projection = computeGoalCompletionProjectionFromTotals({
      targetAmountPaise: metrics.targetAmountPaiseText,
      savedAmountPaise: metrics.savedAmountPaiseText,
      remainingAmountPaise: metrics.remainingAmountPaiseText,
      targetDate: row.target_date,
      currentMonthKey,
      totalContributionEntries: metrics.contributionCount,
      earliestEntryDate: summary?.earliest_entry_date ?? null,
      monthlySummary,
    });

    const targetBig = parsePaiseNumericToBigInt(metrics.targetAmountPaiseText);
    const savedBig = parsePaiseNumericToBigInt(metrics.savedAmountPaiseText);
    const remainingBig = parsePaiseNumericToBigInt(
      metrics.remainingAmountPaiseText
    );

    if (row.status === "active") {
      activeGoalsCount += 1;
      activeTargetBig += targetBig;
      activeSavedBig += savedBig;
      activeRemainingBig += remainingBig;
      allUnarchivedSavedBig += savedBig;
    } else if (row.status === "paused") {
      pausedGoalsCount += 1;
      allUnarchivedSavedBig += savedBig;
    } else if (row.status === "completed") {
      completedGoalsCount += 1;
      completedSavedBig += savedBig;
      allUnarchivedSavedBig += savedBig;
    } else if (row.status === "archived") {
      archivedGoalsCount += 1;
    }

    if (row.status !== "archived") {
      currentMonthContribBig += parsePaiseNumericToBigInt(
        currentMonthBucket.contributionsPaiseText
      );
      currentMonthWithdrawBig += parsePaiseNumericToBigInt(
        currentMonthBucket.withdrawalsPaiseText
      );
    }

    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      description: row.description,
      targetAmountPaise: metrics.targetAmountPaise,
      targetAmountPaiseText: metrics.targetAmountPaiseText,
      savedAmountPaise: metrics.savedAmountPaise,
      savedAmountPaiseText: metrics.savedAmountPaiseText,
      remainingAmountPaise: metrics.remainingAmountPaise,
      remainingAmountPaiseText: metrics.remainingAmountPaiseText,
      excessAmountPaise: metrics.excessAmountPaise,
      excessAmountPaiseText: metrics.excessAmountPaiseText,
      totalContributionsPaise: metrics.totalContributionsPaise,
      totalContributionsPaiseText: metrics.totalContributionsPaiseText,
      totalWithdrawalsPaise: metrics.totalWithdrawalsPaise,
      totalWithdrawalsPaiseText: metrics.totalWithdrawalsPaiseText,
      progressPercentage: metrics.progressPercentage,
      progressBarPercent: metrics.progressBarPercent,
      isTargetReached: metrics.isTargetReached,
      targetDate: row.target_date,
      daysRemaining,
      icon: row.icon || "PiggyBank",
      color: row.color || "#14B8A6",
      status: row.status,
      contributionCount: metrics.contributionCount,
      withdrawalCount: metrics.withdrawalCount,
      totalEntriesCount:
        summary?.total_entries_count !== undefined
          ? Math.max(0, Math.trunc(Number(summary.total_entries_count) || 0))
          : metrics.contributionCount + metrics.withdrawalCount,
      currentMonthContributionsPaise: currentMonthBucket.contributionsPaise,
      currentMonthContributionsPaiseText:
        currentMonthBucket.contributionsPaiseText,
      currentMonthWithdrawalsPaise: currentMonthBucket.withdrawalsPaise,
      currentMonthWithdrawalsPaiseText:
        currentMonthBucket.withdrawalsPaiseText,
      currentMonthNetPaise: currentMonthBucket.netSavedPaise,
      currentMonthNetPaiseText: currentMonthBucket.netSavedPaiseText,
      projection,
      monthlySummary,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      completedAt: row.completed_at,
      archivedAt: row.archived_at,
    };
  });

  // Compute overall active progress percentage with pure BigInt
  let overallProgressPercentage = 0;
  let overallProgressBarPercent = 0;
  if (activeTargetBig > BigInt(0)) {
    const bpsBig = (activeSavedBig * BigInt(1000)) / activeTargetBig;
    const wholePctBig = bpsBig / BigInt(10);
    const tenthPctBig = bpsBig % BigInt(10);
    overallProgressPercentage = Number(`${wholePctBig}.${tenthPctBig}`);

    if (activeSavedBig < activeTargetBig && overallProgressPercentage >= 100) {
      overallProgressPercentage = 99.9;
    }
    if (activeSavedBig > BigInt(0) && bpsBig === BigInt(0)) {
      overallProgressPercentage = 0.1;
    }
    overallProgressBarPercent =
      activeSavedBig === BigInt(0)
        ? 0
        : bpsBig >= BigInt(1000)
          ? 100
          : Math.max(2, Number((bpsBig + BigInt(5)) / BigInt(10)));
  }

  const currentMonthNetBig = currentMonthContribBig - currentMonthWithdrawBig;

  const recentEntries: SavingsGoalEntryItem[] = rawRecentEntries.map(
    (entry) => {
      const parentGoal = goalMetaMap.get(entry.goal_id);
      return {
        id: entry.id,
        userId: entry.user_id,
        goalId: entry.goal_id,
        goalName: parentGoal?.name ?? "Savings Goal",
        goalIcon: parentGoal?.icon ?? "PiggyBank",
        goalColor: parentGoal?.color ?? "#14B8A6",
        entryType: entry.entry_type,
        amountPaise: Number(entry.amount),
        entryDate: entry.entry_date,
        note: entry.note,
        transferId: entry.transfer_id,
        transfer: entry.transfer_id
          ? transferInfoMap.get(entry.transfer_id) ?? null
          : null,
        createdAt: entry.created_at,
      };
    }
  );

  return {
    overview: {
      activeGoalsCount,
      pausedGoalsCount,
      completedGoalsCount,
      archivedGoalsCount,
      totalGoalsCount: rawGoals.length,
      combinedTargetAmountPaise: Number(activeTargetBig),
      combinedTargetAmountPaiseText: activeTargetBig.toString(),
      totalSavedAmountPaise: Number(activeSavedBig),
      totalSavedAmountPaiseText: activeSavedBig.toString(),
      totalRemainingAmountPaise: Number(activeRemainingBig),
      totalRemainingAmountPaiseText: activeRemainingBig.toString(),
      overallProgressPercentage,
      overallProgressBarPercent,
      allUnarchivedSavedPaise: Number(allUnarchivedSavedBig),
      allUnarchivedSavedPaiseText: allUnarchivedSavedBig.toString(),
      completedGoalsSavedPaise: Number(completedSavedBig),
      completedGoalsSavedPaiseText: completedSavedBig.toString(),
      currentMonthContributionsPaise: Number(currentMonthContribBig),
      currentMonthContributionsPaiseText: currentMonthContribBig.toString(),
      currentMonthWithdrawalsPaise: Number(currentMonthWithdrawBig),
      currentMonthWithdrawalsPaiseText: currentMonthWithdrawBig.toString(),
      currentMonthNetSavedPaise: Number(currentMonthNetBig),
      currentMonthNetSavedPaiseText: currentMonthNetBig.toString(),
      currentMonthKey,
      todayDateStr,
      timezone,
    },
    goals,
    recentEntries,
    availableTransfers,
  };
}

/**
 * Loads paginated contribution and withdrawal history for a specific savings goal
 * using database-side filtering, deterministic ordering (entry_date DESC, created_at DESC, id DESC),
 * and Supabase `.range()` pagination.
 */
export async function getSavingsGoalHistory(params: {
  goalId: string;
  page?: number;
  pageSize?: number;
  entryType?: "all" | SavingsGoalEntryType;
}): Promise<PaginatedGoalHistory | null> {
  const user = await requireAuth();
  const idCheck = savingsGoalIdSchema.safeParse({ goalId: params.goalId });
  if (!idCheck.success) {
    return null;
  }

  const supabase = await createClient();

  const goalResult = await supabase
    .from("savings_goals")
    .select("id, name, icon, color")
    .eq("id", params.goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (goalResult.error) {
    throwSafeQueryError("savings goal metadata", goalResult.error);
  }
  if (!goalResult.data) {
    return null;
  }

  const goalMeta = goalResult.data;
  const entryTypeFilter: "all" | SavingsGoalEntryType =
    params.entryType === "contribution" || params.entryType === "withdrawal"
      ? params.entryType
      : "all";

  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 15));
  const requestedPage = Math.max(1, params.page ?? 1);
  const offset = (requestedPage - 1) * pageSize;

  let historyQuery = supabase
    .from("savings_goal_entries")
    .select(
      "id, user_id, goal_id, entry_type, amount, entry_date, note, transfer_id, created_at",
      { count: "exact" }
    )
    .eq("user_id", user.id)
    .eq("goal_id", params.goalId);

  if (entryTypeFilter !== "all") {
    historyQuery = historyQuery.eq("entry_type", entryTypeFilter);
  }

  const historyResult = await historyQuery
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (historyResult.error) {
    throwSafeQueryError("savings goal history", historyResult.error);
  }

  let pageRows = (historyResult.data ?? []) as RawSavingsGoalEntryRow[];
  const totalCount = historyResult.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const effectivePage = Math.min(totalPages, requestedPage);

  if (requestedPage > totalPages && totalCount > 0) {
    const correctedOffset = (effectivePage - 1) * pageSize;
    let retryQuery = supabase
      .from("savings_goal_entries")
      .select(
        "id, user_id, goal_id, entry_type, amount, entry_date, note, transfer_id, created_at"
      )
      .eq("user_id", user.id)
      .eq("goal_id", params.goalId);

    if (entryTypeFilter !== "all") {
      retryQuery = retryQuery.eq("entry_type", entryTypeFilter);
    }

    const retryResult = await retryQuery
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(correctedOffset, correctedOffset + pageSize - 1);

    if (retryResult.error) {
      throwSafeQueryError("savings goal history page", retryResult.error);
    }
    pageRows = (retryResult.data ?? []) as RawSavingsGoalEntryRow[];
  }

  const pageTransferIds = Array.from(
    new Set(
      pageRows
        .map((r) => r.transfer_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const transferInfoMap = new Map<string, LinkedTransferInfo>();
  if (pageTransferIds.length > 0) {
    const [transfersResult, accountsResult] = await Promise.all([
      supabase
        .from("transfers")
        .select(
          "id, user_id, from_account_id, to_account_id, currency, amount, transfer_date, description, notes, created_at"
        )
        .eq("user_id", user.id)
        .in("id", pageTransferIds),
      supabase
        .from("accounts")
        .select("id, name, account_type")
        .eq("user_id", user.id),
    ]);

    if (transfersResult.error) {
      throwSafeQueryError("associated transfers", transfersResult.error);
    }
    if (accountsResult.error) {
      throwSafeQueryError("accounts", accountsResult.error);
    }

    const accountMap = new Map<string, RawAccountRow>();
    for (const acc of (accountsResult.data ?? []) as RawAccountRow[]) {
      accountMap.set(acc.id, acc);
    }

    for (const tr of (transfersResult.data ?? []) as RawTransferRow[]) {
      const fromAcc = accountMap.get(tr.from_account_id);
      const toAcc = accountMap.get(tr.to_account_id);
      transferInfoMap.set(tr.id, {
        id: tr.id,
        amountPaise: Number(tr.amount),
        currency: tr.currency,
        transferDate: tr.transfer_date,
        description: tr.description,
        notes: tr.notes,
        fromAccountId: tr.from_account_id,
        fromAccountName: fromAcc?.name ?? "Source Account",
        fromAccountType: fromAcc?.account_type ?? "bank",
        toAccountId: tr.to_account_id,
        toAccountName: toAcc?.name ?? "Destination Account",
        toAccountType: toAcc?.account_type ?? "bank",
      });
    }
  }

  const entries: SavingsGoalEntryItem[] = pageRows.map((entry) => ({
    id: entry.id,
    userId: entry.user_id,
    goalId: entry.goal_id,
    goalName: goalMeta.name,
    goalIcon: goalMeta.icon || "PiggyBank",
    goalColor: goalMeta.color || "#14B8A6",
    entryType: entry.entry_type,
    amountPaise: Number(entry.amount),
    entryDate: entry.entry_date,
    note: entry.note,
    transferId: entry.transfer_id,
    transfer: entry.transfer_id
      ? transferInfoMap.get(entry.transfer_id) ?? null
      : null,
    createdAt: entry.created_at,
  }));

  return {
    entries,
    totalCount,
    page: effectivePage,
    pageSize,
    totalPages,
    entryTypeFilter,
  };
}

/**
 * Loads a single savings goal by ID using database-side NUMERIC aggregation views
 * (`savings_goal_summaries` and `savings_goal_monthly_totals`) and database-level
 * `.range()` pagination for contribution history.
 */
export async function getSavingsGoalById(
  goalId: string,
  options?: {
    page?: number;
    pageSize?: number;
    entryType?: "all" | SavingsGoalEntryType;
  }
): Promise<SavingsGoalDetailData | null> {
  const user = await requireAuth();
  const idCheck = savingsGoalIdSchema.safeParse({ goalId });
  if (!idCheck.success) {
    return null;
  }

  const supabase = await createClient();

  const profileResult = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  if (profileResult.error) {
    throwSafeQueryError("user profile settings", profileResult.error);
  }

  const timezone = profileResult.data?.timezone || "Asia/Kolkata";
  const { monthKey: currentMonthKey, todayDateStr } =
    getCurrentDateInTimezone(timezone);
  const earliestSixMonthKey = shiftMonthKey(currentMonthKey, -5);

  const [
    goalResult,
    summaryResult,
    monthlyTotalsResult,
    history,
    allLinkedEntriesResult,
    transfersResult,
    accountsResult,
  ] = await Promise.all([
    supabase
      .from("savings_goals")
      .select(
        "id, user_id, name, description, target_amount, target_date, icon, color, status, created_at, updated_at, completed_at, archived_at"
      )
      .eq("id", goalId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("savings_goal_summaries")
      .select(
        "goal_id, user_id, total_contributions_paise, total_withdrawals_paise, saved_amount_paise, contribution_count, withdrawal_count, total_entries_count, earliest_entry_date"
      )
      .eq("goal_id", goalId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("savings_goal_monthly_totals")
      .select(
        "user_id, goal_id, month_key, contributions_paise, withdrawals_paise, entry_count"
      )
      .eq("goal_id", goalId)
      .eq("user_id", user.id)
      .gte("month_key", earliestSixMonthKey)
      .lte("month_key", currentMonthKey),
    getSavingsGoalHistory({
      goalId,
      page: options?.page,
      pageSize: options?.pageSize,
      entryType: options?.entryType,
    }),
    supabase
      .from("savings_goal_entries")
      .select("id, goal_id, entry_type, transfer_id, savings_goals(name)")
      .eq("user_id", user.id)
      .not("transfer_id", "is", null),
    supabase
      .from("transfers")
      .select(
        "id, user_id, from_account_id, to_account_id, currency, amount, transfer_date, description, notes, created_at"
      )
      .eq("user_id", user.id)
      .order("transfer_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("accounts")
      .select("id, name, account_type")
      .eq("user_id", user.id),
  ]);

  if (goalResult.error) {
    throwSafeQueryError("savings goal details", goalResult.error);
  }
  if (summaryResult.error) {
    throwSafeQueryError("savings goal aggregate summary", summaryResult.error);
  }
  if (monthlyTotalsResult.error) {
    throwSafeQueryError(
      "monthly savings goal totals",
      monthlyTotalsResult.error
    );
  }
  if (allLinkedEntriesResult.error) {
    throwSafeQueryError(
      "linked transfer references",
      allLinkedEntriesResult.error
    );
  }
  if (transfersResult.error) {
    throwSafeQueryError("account transfers", transfersResult.error);
  }
  if (accountsResult.error) {
    throwSafeQueryError("accounts", accountsResult.error);
  }

  const rawGoal = goalResult.data as RawSavingsGoalRow | null;
  if (!rawGoal || !history) {
    return null;
  }

  const summary = summaryResult.data as RawSavingsGoalSummaryRow | null;
  const rawMonthlyTotals = (monthlyTotalsResult.data ??
    []) as RawSavingsGoalMonthlyTotalRow[];
  const rawTransfers = (transfersResult.data ?? []) as RawTransferRow[];
  const rawAccounts = (accountsResult.data ?? []) as RawAccountRow[];

  const accountMap = new Map<string, RawAccountRow>();
  for (const acc of rawAccounts) {
    accountMap.set(acc.id, acc);
  }

  const transferLinkMap = new Map<
    string,
    {
      goalId: string;
      goalName: string;
      entryId: string;
      entryType: SavingsGoalEntryType;
    }
  >();

  for (const row of allLinkedEntriesResult.data ?? []) {
    if (row.transfer_id) {
      const joinedGoal = row.savings_goals as
        | { name?: string }
        | { name?: string }[]
        | null;
      const gName = Array.isArray(joinedGoal)
        ? joinedGoal[0]?.name
        : joinedGoal?.name;
      transferLinkMap.set(row.transfer_id, {
        goalId: row.goal_id,
        goalName: gName ?? "Savings Goal",
        entryId: row.id,
        entryType: row.entry_type as SavingsGoalEntryType,
      });
    }
  }

  const availableTransfers: SelectableTransferItem[] = [];
  for (const tr of rawTransfers) {
    const fromAcc = accountMap.get(tr.from_account_id);
    const toAcc = accountMap.get(tr.to_account_id);
    const fromType: AccountType = fromAcc?.account_type ?? "bank";
    const toType: AccountType = toAcc?.account_type ?? "bank";
    const isAssetToAsset =
      fromType !== "credit_card" && toType !== "credit_card";
    const linkInfo = transferLinkMap.get(tr.id);

    if (isAssetToAsset) {
      availableTransfers.push({
        id: tr.id,
        amountPaise: Number(tr.amount),
        currency: tr.currency,
        transferDate: tr.transfer_date,
        description: tr.description,
        notes: tr.notes,
        fromAccountId: tr.from_account_id,
        fromAccountName: fromAcc?.name ?? "Source Account",
        fromAccountType: fromType,
        toAccountId: tr.to_account_id,
        toAccountName: toAcc?.name ?? "Destination Account",
        toAccountType: toType,
        isLinked: Boolean(linkInfo),
        linkedGoalId: linkInfo?.goalId ?? null,
        linkedGoalName: linkInfo?.goalName ?? null,
        linkedEntryId: linkInfo?.entryId ?? null,
        linkedEntryType: linkInfo?.entryType ?? null,
        isAssetToAsset: true,
      });
    }
  }

  const metrics = computeSavingsGoalMetricsFromAggregates({
    targetAmountPaise: rawGoal.target_amount,
    totalContributionsPaise: summary?.total_contributions_paise ?? "0",
    totalWithdrawalsPaise: summary?.total_withdrawals_paise ?? "0",
    contributionCount: summary?.contribution_count ?? 0,
    withdrawalCount: summary?.withdrawal_count ?? 0,
  });

  const daysRemaining = computeDaysRemaining(rawGoal.target_date, todayDateStr);
  const monthlySummary = computeMonthlyContributionSummaryFromTotals(
    rawMonthlyTotals,
    currentMonthKey,
    6
  );
  const currentMonthBucket = monthlySummary[monthlySummary.length - 1] ?? {
    contributionsPaise: 0,
    contributionsPaiseText: "0",
    withdrawalsPaise: 0,
    withdrawalsPaiseText: "0",
    netSavedPaise: 0,
    netSavedPaiseText: "0",
  };

  const projection = computeGoalCompletionProjectionFromTotals({
    targetAmountPaise: metrics.targetAmountPaiseText,
    savedAmountPaise: metrics.savedAmountPaiseText,
    remainingAmountPaise: metrics.remainingAmountPaiseText,
    targetDate: rawGoal.target_date,
    currentMonthKey,
    totalContributionEntries: metrics.contributionCount,
    earliestEntryDate: summary?.earliest_entry_date ?? null,
    monthlySummary,
  });

  const goal: SavingsGoalWithMetrics = {
    id: rawGoal.id,
    userId: rawGoal.user_id,
    name: rawGoal.name,
    description: rawGoal.description,
    targetAmountPaise: metrics.targetAmountPaise,
    targetAmountPaiseText: metrics.targetAmountPaiseText,
    savedAmountPaise: metrics.savedAmountPaise,
    savedAmountPaiseText: metrics.savedAmountPaiseText,
    remainingAmountPaise: metrics.remainingAmountPaise,
    remainingAmountPaiseText: metrics.remainingAmountPaiseText,
    excessAmountPaise: metrics.excessAmountPaise,
    excessAmountPaiseText: metrics.excessAmountPaiseText,
    totalContributionsPaise: metrics.totalContributionsPaise,
    totalContributionsPaiseText: metrics.totalContributionsPaiseText,
    totalWithdrawalsPaise: metrics.totalWithdrawalsPaise,
    totalWithdrawalsPaiseText: metrics.totalWithdrawalsPaiseText,
    progressPercentage: metrics.progressPercentage,
    progressBarPercent: metrics.progressBarPercent,
    isTargetReached: metrics.isTargetReached,
    targetDate: rawGoal.target_date,
    daysRemaining,
    icon: rawGoal.icon || "PiggyBank",
    color: rawGoal.color || "#14B8A6",
    status: rawGoal.status,
    contributionCount: metrics.contributionCount,
    withdrawalCount: metrics.withdrawalCount,
    totalEntriesCount:
      summary?.total_entries_count !== undefined
        ? Math.max(0, Math.trunc(Number(summary.total_entries_count) || 0))
        : metrics.contributionCount + metrics.withdrawalCount,
    currentMonthContributionsPaise: currentMonthBucket.contributionsPaise,
    currentMonthContributionsPaiseText:
      currentMonthBucket.contributionsPaiseText,
    currentMonthWithdrawalsPaise: currentMonthBucket.withdrawalsPaise,
    currentMonthWithdrawalsPaiseText:
      currentMonthBucket.withdrawalsPaiseText,
    currentMonthNetPaise: currentMonthBucket.netSavedPaise,
    currentMonthNetPaiseText: currentMonthBucket.netSavedPaiseText,
    projection,
    monthlySummary,
    createdAt: rawGoal.created_at,
    updatedAt: rawGoal.updated_at,
    completedAt: rawGoal.completed_at,
    archivedAt: rawGoal.archived_at,
  };

  return {
    goal,
    history,
    availableTransfers,
    todayDateStr,
    timezone,
  };
}

/**
 * Server Action: Creates a new savings goal.
 */
export async function createSavingsGoalAction(
  _prevState: SavingsGoalActionState,
  formData: FormData
): Promise<SavingsGoalActionState> {
  const user = await requireAuth();

  const rawName = formData.get("name");
  const rawDescription = formData.get("description");
  const rawTargetAmount = formData.get("targetAmount");
  const rawTargetDate = formData.get("targetDate");
  const rawIcon = formData.get("icon");
  const rawColor = formData.get("color");

  const validation = createSavingsGoalSchema.safeParse({
    name: typeof rawName === "string" ? rawName : "",
    description:
      typeof rawDescription === "string" && rawDescription.trim() !== ""
        ? rawDescription.trim()
        : null,
    targetAmount: typeof rawTargetAmount === "string" ? rawTargetAmount : "",
    targetDate:
      typeof rawTargetDate === "string" && rawTargetDate.trim() !== ""
        ? rawTargetDate.trim()
        : null,
    icon:
      typeof rawIcon === "string" && rawIcon.trim() !== ""
        ? rawIcon
        : "PiggyBank",
    color:
      typeof rawColor === "string" && rawColor.trim() !== ""
        ? rawColor
        : "#14B8A6",
  });

  if (!validation.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: validation.error.flatten().fieldErrors,
    };
  }

  const moneyResult = parseRupeesToPaise(validation.data.targetAmount);
  if (!moneyResult.success) {
    return {
      status: "error",
      message: moneyResult.error,
      fieldErrors: {
        targetAmount: [moneyResult.error],
      },
    };
  }

  if (moneyResult.paiseBigInt <= BigInt(0)) {
    return {
      status: "error",
      message: "Target amount must be strictly greater than zero.",
      fieldErrors: {
        targetAmount: ["Target amount must be greater than ₹0.00."],
      },
    };
  }

  const supabase = await createClient();

  const { data: created, error } = await supabase
    .from("savings_goals")
    .insert({
      user_id: user.id,
      name: validation.data.name,
      description: validation.data.description || null,
      target_amount: moneyResult.paise,
      target_date: validation.data.targetDate || null,
      icon: validation.data.icon,
      color: validation.data.color,
      status: "active",
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        status: "error",
        message: `You already have an active or unarchived savings goal named "${validation.data.name}". Please choose a distinct name.`,
        fieldErrors: {
          name: ["A savings goal with this name already exists."],
        },
      };
    }

    console.error(
      "[SavingsGoals Error] createSavingsGoalAction:",
      error.code,
      error.message
    );
    return {
      status: "error",
      message: "Unable to create savings goal. Please try again.",
    };
  }

  revalidateSavingsGoalsPaths(created?.id);

  return {
    status: "success",
    message: `Savings goal "${validation.data.name}" created successfully.`,
    goalId: created?.id,
  };
}

/**
 * Server Action: Updates an existing savings goal's details, target amount, or target date.
 */
export async function updateSavingsGoalAction(
  _prevState: SavingsGoalActionState,
  formData: FormData
): Promise<SavingsGoalActionState> {
  const user = await requireAuth();

  const rawGoalId = formData.get("goalId");
  const rawName = formData.get("name");
  const rawDescription = formData.get("description");
  const rawTargetAmount = formData.get("targetAmount");
  const rawTargetDate = formData.get("targetDate");
  const rawIcon = formData.get("icon");
  const rawColor = formData.get("color");

  const validation = updateSavingsGoalSchema.safeParse({
    goalId: typeof rawGoalId === "string" ? rawGoalId : "",
    name: typeof rawName === "string" ? rawName : "",
    description:
      typeof rawDescription === "string" && rawDescription.trim() !== ""
        ? rawDescription.trim()
        : null,
    targetAmount: typeof rawTargetAmount === "string" ? rawTargetAmount : "",
    targetDate:
      typeof rawTargetDate === "string" && rawTargetDate.trim() !== ""
        ? rawTargetDate.trim()
        : null,
    icon:
      typeof rawIcon === "string" && rawIcon.trim() !== ""
        ? rawIcon
        : "PiggyBank",
    color:
      typeof rawColor === "string" && rawColor.trim() !== ""
        ? rawColor
        : "#14B8A6",
  });

  if (!validation.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: validation.error.flatten().fieldErrors,
    };
  }

  const moneyResult = parseRupeesToPaise(validation.data.targetAmount);
  if (!moneyResult.success) {
    return {
      status: "error",
      message: moneyResult.error,
      fieldErrors: {
        targetAmount: [moneyResult.error],
      },
    };
  }

  if (moneyResult.paiseBigInt <= BigInt(0)) {
    return {
      status: "error",
      message: "Target amount must be strictly greater than zero.",
      fieldErrors: {
        targetAmount: ["Target amount must be greater than ₹0.00."],
      },
    };
  }

  const supabase = await createClient();

  const { data: existing, error: fetchError } = await supabase
    .from("savings_goals")
    .select("id, user_id, status")
    .eq("id", validation.data.goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    console.error(
      "[SavingsGoals Error] updateSavingsGoalAction fetch:",
      fetchError.code,
      fetchError.message
    );
    return {
      status: "error",
      message: "Unable to verify savings goal ownership. Please try again.",
    };
  }

  if (!existing) {
    return {
      status: "error",
      message: "Savings goal not found or access denied.",
    };
  }

  const { error: updateError } = await supabase
    .from("savings_goals")
    .update({
      name: validation.data.name,
      description: validation.data.description || null,
      target_amount: moneyResult.paise,
      target_date: validation.data.targetDate || null,
      icon: validation.data.icon,
      color: validation.data.color,
    })
    .eq("id", validation.data.goalId)
    .eq("user_id", user.id);

  if (updateError) {
    if (updateError.code === "23505") {
      return {
        status: "error",
        message: `Another unarchived savings goal named "${validation.data.name}" already exists.`,
        fieldErrors: {
          name: ["A savings goal with this name already exists."],
        },
      };
    }

    console.error(
      "[SavingsGoals Error] updateSavingsGoalAction update:",
      updateError.code,
      updateError.message
    );
    return {
      status: "error",
      message: "Unable to update savings goal. Please try again.",
    };
  }

  revalidateSavingsGoalsPaths(validation.data.goalId);

  return {
    status: "success",
    message: `Savings goal "${validation.data.name}" updated successfully.`,
    goalId: validation.data.goalId,
  };
}

/**
 * Helper for updating goal status safely with ownership verification
 * and unambiguous lifecycle timestamp preservation.
 */
async function transitionGoalStatus(
  goalId: string,
  targetStatus: SavingsGoalStatus,
  successMessage: string
): Promise<SavingsGoalActionState> {
  const user = await requireAuth();
  const idCheck = savingsGoalIdSchema.safeParse({ goalId });
  if (!idCheck.success) {
    return {
      status: "error",
      message: "Invalid savings goal identifier.",
    };
  }

  const supabase = await createClient();

  const { data: existing, error: fetchError } = await supabase
    .from("savings_goals")
    .select("id, name, status, completed_at, archived_at")
    .eq("id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    console.error(
      "[SavingsGoals Error] transitionGoalStatus fetch:",
      fetchError.code,
      fetchError.message
    );
    return {
      status: "error",
      message: "Unable to verify savings goal status. Please try again.",
    };
  }

  if (!existing) {
    return {
      status: "error",
      message: "Savings goal not found or access denied.",
    };
  }

  const nowIso = new Date().toISOString();
  const updatePayload: {
    status: SavingsGoalStatus;
    completed_at: string | null;
    archived_at: string | null;
  } = {
    status: targetStatus,
    completed_at: null,
    archived_at: null,
  };

  if (targetStatus === "completed") {
    updatePayload.completed_at =
      existing.status === "completed" && existing.completed_at
        ? existing.completed_at
        : nowIso;
    updatePayload.archived_at = null;
  } else if (targetStatus === "archived") {
    // Preserve completed_at when archiving an already-completed goal
    updatePayload.completed_at =
      existing.status === "completed" || existing.status === "archived"
        ? existing.completed_at
        : null;
    updatePayload.archived_at =
      existing.status === "archived" && existing.archived_at
        ? existing.archived_at
        : nowIso;
  } else {
    // active or paused
    updatePayload.completed_at = null;
    updatePayload.archived_at = null;
  }

  const { error: updateError } = await supabase
    .from("savings_goals")
    .update(updatePayload)
    .eq("id", goalId)
    .eq("user_id", user.id);

  if (updateError) {
    if (updateError.code === "23505") {
      return {
        status: "error",
        message: `Cannot restore "${existing.name}" because another active goal with the same name exists. Rename it first.`,
      };
    }

    console.error(
      "[SavingsGoals Error] transitionGoalStatus update:",
      updateError.code,
      updateError.message
    );
    return {
      status: "error",
      message: "Unable to update goal status. Please try again.",
    };
  }

  revalidateSavingsGoalsPaths(goalId);

  return {
    status: "success",
    message: successMessage,
    goalId,
  };
}

/**
 * Server Action: Archives a savings goal while preserving all historical contribution records.
 */
export async function archiveSavingsGoalAction(
  goalId: string
): Promise<SavingsGoalActionState> {
  return transitionGoalStatus(
    goalId,
    "archived",
    "Savings goal archived. Its contribution history is preserved and it is excluded from active totals."
  );
}

/**
 * Server Action: Pauses an active savings goal.
 */
export async function pauseSavingsGoalAction(
  goalId: string
): Promise<SavingsGoalActionState> {
  return transitionGoalStatus(
    goalId,
    "paused",
    "Savings goal paused. It is temporarily excluded from active savings targets until resumed."
  );
}

/**
 * Server Action: Resumes a paused, completed, or archived savings goal back to active status.
 */
export async function resumeSavingsGoalAction(
  goalId: string
): Promise<SavingsGoalActionState> {
  return transitionGoalStatus(
    goalId,
    "active",
    "Savings goal resumed and marked as active."
  );
}

/**
 * Server Action: Marks a savings goal as completed.
 */
export async function completeSavingsGoalAction(
  goalId: string
): Promise<SavingsGoalActionState> {
  return transitionGoalStatus(
    goalId,
    "completed",
    "Congratulations! Savings goal marked as completed."
  );
}

/**
 * Core processor for recording an auditable contribution or withdrawal entry.
 * Uses pure BigInt comparisons against PostgreSQL NUMERIC aggregate balances.
 */
async function recordSavingsGoalEntry(
  expectedEntryType: SavingsGoalEntryType,
  formData: FormData
): Promise<SavingsGoalActionState> {
  const user = await requireAuth();

  const rawGoalId = formData.get("goalId");
  const rawAmount = formData.get("amount");
  const rawEntryDate = formData.get("entryDate");
  const rawNote = formData.get("note");
  const rawTransferId = formData.get("transferId");
  const rawConfirmed = formData.get("confirmed");

  const todayFallback = new Date().toISOString().split("T")[0] ?? "2026-11-19";

  const validation = addSavingsGoalEntrySchema.safeParse({
    goalId: typeof rawGoalId === "string" ? rawGoalId : "",
    entryType: expectedEntryType,
    amount: typeof rawAmount === "string" ? rawAmount : "",
    entryDate:
      typeof rawEntryDate === "string" && rawEntryDate.trim() !== ""
        ? rawEntryDate.trim()
        : todayFallback,
    note:
      typeof rawNote === "string" && rawNote.trim() !== ""
        ? rawNote.trim()
        : null,
    transferId:
      typeof rawTransferId === "string" &&
      rawTransferId.trim() !== "" &&
      rawTransferId !== "none"
        ? rawTransferId.trim()
        : null,
    confirmed:
      rawConfirmed === "true" ||
      rawConfirmed === "on" ||
      rawConfirmed === "1",
  });

  if (!validation.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: validation.error.flatten().fieldErrors,
    };
  }

  if (expectedEntryType === "withdrawal" && !validation.data.confirmed) {
    return {
      status: "error",
      message: "Please confirm the withdrawal before submitting.",
      fieldErrors: {
        confirmed: ["You must confirm this withdrawal from your goal balance."],
      },
    };
  }

  const moneyResult = parseRupeesToPaise(validation.data.amount);
  if (!moneyResult.success) {
    return {
      status: "error",
      message: moneyResult.error,
      fieldErrors: {
        amount: [moneyResult.error],
      },
    };
  }

  if (moneyResult.paiseBigInt <= BigInt(0)) {
    return {
      status: "error",
      message: "Amount must be strictly greater than zero.",
      fieldErrors: {
        amount: ["Amount must be greater than ₹0.00."],
      },
    };
  }

  const supabase = await createClient();

  const [goalResult, summaryResult] = await Promise.all([
    supabase
      .from("savings_goals")
      .select("id, user_id, name, target_amount, status")
      .eq("id", validation.data.goalId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("savings_goal_summaries")
      .select("saved_amount_paise")
      .eq("goal_id", validation.data.goalId)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (goalResult.error) {
    console.error(
      "[SavingsGoals Error] recordSavingsGoalEntry goalResult:",
      goalResult.error.code,
      goalResult.error.message
    );
    return {
      status: "error",
      message: "Unable to verify savings goal status. Please try again.",
    };
  }

  if (summaryResult.error) {
    console.error(
      "[SavingsGoals Error] recordSavingsGoalEntry summaryResult:",
      summaryResult.error.code,
      summaryResult.error.message
    );
    return {
      status: "error",
      message: "Unable to load current goal balance. Please try again.",
    };
  }

  if (!goalResult.data) {
    return {
      status: "error",
      message: "Savings goal not found or access denied.",
    };
  }

  const goal = goalResult.data;
  const currentSavedBig = parsePaiseNumericToBigInt(
    summaryResult.data?.saved_amount_paise ?? "0"
  );

  const normalizedTransferId =
    validation.data.transferId && validation.data.transferId !== "none"
      ? validation.data.transferId
      : null;

  let transferValidationContext: {
    id: string;
    amountPaise: bigint;
    fromAccountType: AccountType;
    toAccountType: AccountType;
    isAlreadyLinked: boolean;
  } | null = null;

  if (normalizedTransferId) {
    const [transferResult, existingLinkResult] = await Promise.all([
      supabase
        .from("transfers")
        .select("id, user_id, amount, from_account_id, to_account_id")
        .eq("id", normalizedTransferId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("savings_goal_entries")
        .select("id, goal_id")
        .eq("user_id", user.id)
        .eq("transfer_id", normalizedTransferId)
        .maybeSingle(),
    ]);

    if (transferResult.error) {
      console.error(
        "[SavingsGoals Error] recordSavingsGoalEntry transferResult:",
        transferResult.error.code,
        transferResult.error.message
      );
      return {
        status: "error",
        message: "Unable to verify the selected transfer. Please try again.",
      };
    }

    if (existingLinkResult.error) {
      console.error(
        "[SavingsGoals Error] recordSavingsGoalEntry existingLinkResult:",
        existingLinkResult.error.code,
        existingLinkResult.error.message
      );
      return {
        status: "error",
        message:
          "Unable to verify transfer association status. Please try again.",
      };
    }

    if (!transferResult.data) {
      return {
        status: "error",
        message: "Selected transfer does not exist or does not belong to you.",
        fieldErrors: {
          transferId: ["Invalid transfer selected."],
        },
      };
    }

    const tr = transferResult.data;

    const accountsResult = await supabase
      .from("accounts")
      .select("id, account_type")
      .eq("user_id", user.id)
      .in("id", [tr.from_account_id, tr.to_account_id]);

    if (accountsResult.error) {
      console.error(
        "[SavingsGoals Error] recordSavingsGoalEntry accountsResult:",
        accountsResult.error.code,
        accountsResult.error.message
      );
      return {
        status: "error",
        message: "Unable to verify transfer account types. Please try again.",
      };
    }

    const accTypeMap = new Map<string, AccountType>();
    for (const acc of (accountsResult.data ?? []) as Array<{
      id: string;
      account_type: AccountType;
    }>) {
      accTypeMap.set(acc.id, acc.account_type);
    }

    const fromType = accTypeMap.get(tr.from_account_id);
    const toType = accTypeMap.get(tr.to_account_id);

    if (!fromType || !toType) {
      return {
        status: "error",
        message: "Transfer accounts could not be verified.",
        fieldErrors: {
          transferId: ["Invalid transfer accounts."],
        },
      };
    }

    transferValidationContext = {
      id: tr.id,
      amountPaise: parsePaiseNumericToBigInt(tr.amount),
      fromAccountType: fromType,
      toAccountType: toType,
      isAlreadyLinked: Boolean(existingLinkResult.data),
    };
  }

  const ruleCheck = validateSavingsGoalEntryRules({
    goalStatus: goal.status as SavingsGoalStatus,
    goalName: goal.name,
    entryType: expectedEntryType,
    entryAmountPaise: moneyResult.paiseBigInt,
    currentSavedPaise: currentSavedBig,
    transfer: transferValidationContext,
  });

  if (!ruleCheck.valid) {
    return {
      status: "error",
      message: ruleCheck.error,
      fieldErrors:
        ruleCheck.field === "amount"
          ? {
              amount: [
                expectedEntryType === "withdrawal" &&
                moneyResult.paiseBigInt > currentSavedBig
                  ? `Maximum available to withdraw is ${formatPaiseToRupees(
                      currentSavedBig
                    )}.`
                  : ruleCheck.error,
              ],
            }
          : ruleCheck.field === "transferId"
            ? {
                transferId: [ruleCheck.error],
              }
            : undefined,
    };
  }

  const { data: inserted, error: insertError } = await supabase
    .from("savings_goal_entries")
    .insert({
      user_id: user.id,
      goal_id: validation.data.goalId,
      entry_type: expectedEntryType,
      amount: moneyResult.paise,
      entry_date: validation.data.entryDate,
      note: validation.data.note || null,
      transfer_id: normalizedTransferId,
    })
    .select("id")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      return {
        status: "error",
        message:
          "This transfer is already associated with a savings goal entry. Duplicate transfer associations are not allowed.",
        fieldErrors: {
          transferId: ["Transfer is already associated with a goal entry."],
        },
      };
    }

    if (insertError.message.includes("exceeds the current saved amount")) {
      return {
        status: "error",
        message:
          "Withdrawal amount exceeds the current saved balance for this goal.",
        fieldErrors: {
          amount: ["Withdrawal cannot exceed current saved balance."],
        },
      };
    }

    if (
      insertError.message.includes("must match the associated transfer amount")
    ) {
      return {
        status: "error",
        message:
          "When associating an inter-account transfer, the entry amount must match the exact transfer amount.",
        fieldErrors: {
          amount: ["Entry amount must match the linked transfer amount."],
        },
      };
    }

    if (insertError.message.includes("marked as completed")) {
      return {
        status: "error",
        message: `"${goal.name}" is marked as completed. Resume the goal before recording another ${expectedEntryType}.`,
      };
    }

    console.error(
      "[SavingsGoals Error] recordSavingsGoalEntry insert:",
      insertError.code,
      insertError.message
    );
    return {
      status: "error",
      message: `Unable to record ${expectedEntryType}. Please try again.`,
    };
  }

  revalidateSavingsGoalsPaths(validation.data.goalId);

  return {
    status: "success",
    message:
      expectedEntryType === "contribution"
        ? `Contribution recorded toward "${goal.name}".`
        : `Withdrawal recorded from "${goal.name}".`,
    goalId: validation.data.goalId,
    entryId: inserted?.id,
  };
}

/**
 * Server Action: Adds a contribution entry to a savings goal.
 */
export async function addSavingsGoalContributionAction(
  _prevState: SavingsGoalActionState,
  formData: FormData
): Promise<SavingsGoalActionState> {
  return recordSavingsGoalEntry("contribution", formData);
}

/**
 * Server Action: Records a withdrawal entry from a savings goal.
 */
export async function addSavingsGoalWithdrawalAction(
  _prevState: SavingsGoalActionState,
  formData: FormData
): Promise<SavingsGoalActionState> {
  return recordSavingsGoalEntry("withdrawal", formData);
}
