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
  BillingFrequency,
  CustomIntervalUnit,
  ReminderDaysBefore,
  SubscriptionStatus,
} from "@/src/types/database.types";
import {
  type SubscriptionActionState,
  type SubscriptionReminderEvaluation,
  advanceBillingDate,
  computeNormalizedRecurringCosts,
  computeResumedNextBillingDate,
  createSubscriptionSchema,
  evaluateSubscriptionReminder,
  getBillingFrequencyLabel,
  getBillingFrequencyShortLabel,
  isValidSubscriptionStatusTransition,
  recordSubscriptionPaymentSchema,
  subscriptionIdSchema,
  updateSubscriptionSchema,
  validateSubscriptionPaymentLinkRules,
} from "@/lib/validations/subscriptions";

export interface SubscriptionCategoryInfo {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  isActive: boolean;
}

export interface SubscriptionAccountInfo {
  id: string;
  name: string;
  accountType: AccountType;
  institution: string | null;
  isActive: boolean;
}

export interface SelectableExpenseTransactionItem {
  id: string;
  amountPaise: number;
  transactionDate: string;
  description: string | null;
  merchant: string | null;
  accountId: string;
  accountName: string;
  accountType: AccountType;
  categoryId: string | null;
  categoryName: string | null;
  isLinked: boolean;
  linkedSubscriptionId: string | null;
  linkedSubscriptionName: string | null;
  matchesAmount?: boolean;
}

export interface SubscriptionPaymentItem {
  id: string;
  userId: string;
  subscriptionId: string;
  subscriptionName: string;
  transactionId: string;
  amountPaise: number;
  paidDate: string;
  billingPeriodDate: string;
  note: string | null;
  createdAt: string;
  transaction: {
    id: string;
    amountPaise: number;
    transactionDate: string;
    description: string | null;
    merchant: string | null;
    accountName: string;
    accountType: AccountType;
    categoryName: string | null;
  } | null;
}

export interface SubscriptionWithMetrics {
  id: string;
  userId: string;
  name: string;
  provider: string | null;
  categoryId: string | null;
  category: SubscriptionCategoryInfo | null;
  accountId: string | null;
  account: SubscriptionAccountInfo | null;
  description: string | null;
  amountPaise: number;
  amountPaiseText: string;
  currency: string;
  billingFrequency: BillingFrequency;
  billingInterval: number;
  customIntervalUnit: CustomIntervalUnit | null;
  frequencyLabel: string;
  frequencyShortLabel: string;
  anchorDay: number;
  billingStartDate: string;
  nextBillingDate: string;
  trialStartDate: string | null;
  trialEndDate: string | null;
  reminderDaysBefore: ReminderDaysBefore | null;
  status: SubscriptionStatus;
  isArchived: boolean;
  pausedAt: string | null;
  cancelledAt: string | null;
  expiredAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  // Normalized estimates (clearly labeled as estimates, not actual expenses)
  monthlyEstimatePaise: number;
  monthlyEstimatePaiseText: string;
  annualEstimatePaise: number;
  annualEstimatePaiseText: string;
  // Payment summary from database view
  totalPaidPaise: number;
  totalPaidPaiseText: string;
  paymentCount: number;
  lastPaidDate: string | null;
  lastBillingPeriodDate: string | null;
  // Reminder & lifecycle evaluation
  reminderEval: SubscriptionReminderEvaluation;
  isPotentiallyUnused: boolean;
  unusedReason: string | null;
}

export interface SubscriptionCategorySpendItem {
  categoryId: string;
  categoryName: string;
  categoryIcon: string | null;
  categoryColor: string | null;
  activeCount: number;
  monthlyEstimatePaise: number;
  monthlyEstimatePaiseText: string;
  annualEstimatePaise: number;
  annualEstimatePaiseText: string;
  sharePercentage: number;
}

export interface SubscriptionsOverviewMetrics {
  activeSubscriptionsCount: number;
  trialSubscriptionsCount: number;
  pausedSubscriptionsCount: number;
  cancelledSubscriptionsCount: number;
  expiredSubscriptionsCount: number;
  archivedSubscriptionsCount: number;
  totalSubscriptionsCount: number;
  totalMonthlyRecurringCostPaise: number; // Strictly active unarchived
  totalMonthlyRecurringCostPaiseText: string;
  estimatedAnnualRecurringCostPaise: number; // Strictly active unarchived
  estimatedAnnualRecurringCostPaiseText: string;
  trialMonthlyProjectedPaise: number;
  trialMonthlyProjectedPaiseText: string;
  upcoming30DaysCount: number;
  upcoming30DaysTotalPaise: number;
  upcoming30DaysTotalPaiseText: string;
  activeReminderAlertsCount: number;
  overduePaymentsCount: number;
  todayDateStr: string;
  timezone: string;
}

export interface SubscriptionsAnalyticsData {
  upcomingPayments: SubscriptionWithMetrics[];
  activeReminderAlerts: SubscriptionWithMetrics[];
  trialsInProgress: SubscriptionWithMetrics[];
  recentlyCancelled: SubscriptionWithMetrics[];
  spendingByCategory: SubscriptionCategorySpendItem[];
  highestCostSubscriptions: SubscriptionWithMetrics[];
  unusedCandidates: SubscriptionWithMetrics[];
}

export interface SubscriptionsPageData {
  overview: SubscriptionsOverviewMetrics;
  subscriptions: SubscriptionWithMetrics[];
  analytics: SubscriptionsAnalyticsData;
  recentPayments: SubscriptionPaymentItem[];
  availableCategories: SubscriptionCategoryInfo[];
  availableAccounts: SubscriptionAccountInfo[];
  linkableTransactions: SelectableExpenseTransactionItem[];
}

export interface PaginatedSubscriptionPayments {
  payments: SubscriptionPaymentItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SubscriptionDetailData {
  subscription: SubscriptionWithMetrics;
  paymentHistory: PaginatedSubscriptionPayments;
  availableCategories: SubscriptionCategoryInfo[];
  availableAccounts: SubscriptionAccountInfo[];
  linkableTransactions: SelectableExpenseTransactionItem[];
  todayDateStr: string;
  timezone: string;
}

interface RawSubscriptionRow {
  id: string;
  user_id: string;
  name: string;
  provider: string | null;
  category_id: string | null;
  category_type: string;
  account_id: string | null;
  description: string | null;
  amount: number;
  currency: string;
  billing_frequency: BillingFrequency;
  billing_interval: number;
  custom_interval_unit: CustomIntervalUnit | null;
  anchor_day: number | null;
  billing_start_date: string;
  next_billing_date: string;
  trial_start_date: string | null;
  trial_end_date: string | null;
  reminder_days_before: number | null;
  status: SubscriptionStatus;
  is_archived: boolean;
  paused_at: string | null;
  cancelled_at: string | null;
  expired_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

interface RawSubscriptionPaymentSummaryRow {
  subscription_id: string;
  user_id: string;
  total_paid_paise: string | number;
  payment_count: number | string;
  last_paid_date: string | null;
  last_billing_period_date: string | null;
}

interface RawSubscriptionPaymentRow {
  id: string;
  user_id: string;
  subscription_id: string;
  transaction_id: string;
  amount: number;
  paid_date: string;
  billing_period_date: string;
  note: string | null;
  created_at: string;
}

interface RawCategoryRow {
  id: string;
  name: string;
  type: "income" | "expense";
  icon: string | null;
  color: string | null;
  is_active?: boolean;
}

interface RawAccountRow {
  id: string;
  name: string;
  account_type: AccountType;
  institution: string | null;
  is_active: boolean;
}

interface RawExpenseTransactionRow {
  id: string;
  account_id: string;
  category_id: string | null;
  type: "income" | "expense";
  amount: number;
  transaction_date: string;
  description: string | null;
  merchant: string | null;
  created_at: string;
}

function getCurrentDateInTimezone(timezone: string): {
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

  return {
    todayDateStr: `${year}-${String(month).padStart(2, "0")}-${String(
      day
    ).padStart(2, "0")}`,
  };
}

function revalidateSubscriptionsPaths(subscriptionId?: string) {
  revalidatePath("/subscriptions");
  if (subscriptionId) {
    revalidatePath(`/subscriptions/${subscriptionId}`);
  }
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
  revalidatePath("/budgets");
  revalidatePath("/categories");
  revalidatePath("/accounts");
}

function throwSafeQueryError(
  context: string,
  err: { message?: string; code?: string }
) {
  console.error(`[Subscriptions Error] ${context}:`, err.code, err.message);
  throw new Error(
    `Unable to load ${context}. Please ensure migration 20261119160000_subscriptions_management.sql has been executed in the Supabase Dashboard SQL Editor.`
  );
}

/**
 * Enriches raw subscription rows with normalized recurring costs, category/account
 * metadata, payment summaries, reminder evaluations, and unused-subscription detection.
 */
function buildEnrichedSubscription(params: {
  row: RawSubscriptionRow;
  categoryMap: Map<string, SubscriptionCategoryInfo>;
  accountMap: Map<string, SubscriptionAccountInfo>;
  summaryMap: Map<string, RawSubscriptionPaymentSummaryRow>;
  todayDateStr: string;
}): SubscriptionWithMetrics {
  const { row, categoryMap, accountMap, summaryMap, todayDateStr } = params;
  const amountBig = parsePaiseNumericToBigInt(row.amount);
  const normalizedCosts = computeNormalizedRecurringCosts({
    amountPaise: amountBig,
    billingFrequency: row.billing_frequency,
    billingInterval: row.billing_interval,
    customIntervalUnit: row.custom_interval_unit,
  });

  const summary = summaryMap.get(row.id);
  const totalPaidBig = parsePaiseNumericToBigInt(
    summary?.total_paid_paise ?? "0"
  );
  const paymentCount = Math.max(
    0,
    Math.trunc(Number(summary?.payment_count ?? 0) || 0)
  );

  const reminderDays =
    row.reminder_days_before === 0 ||
    row.reminder_days_before === 1 ||
    row.reminder_days_before === 3 ||
    row.reminder_days_before === 7
      ? (row.reminder_days_before as ReminderDaysBefore)
      : null;

  const reminderEval = evaluateSubscriptionReminder({
    status: row.status,
    isArchived: row.is_archived,
    nextBillingDate: row.next_billing_date,
    trialEndDate: row.trial_end_date,
    reminderDaysBefore: reminderDays,
    todayDateStr,
  });

  const anchorDay =
    row.anchor_day && row.anchor_day >= 1 && row.anchor_day <= 31
      ? row.anchor_day
      : Number(row.billing_start_date.split("-")[2] ?? 1);

  // Identify potentially unused subscriptions:
  // 1. Paused subscription
  // 2. Active subscription started > 45 days ago with 0 recorded payments or overdue billing
  let isPotentiallyUnused = false;
  let unusedReason: string | null = null;

  if (!row.is_archived) {
    if (row.status === "paused") {
      isPotentiallyUnused = true;
      unusedReason =
        "Subscription is currently paused. Consider cancelling if no longer needed.";
    } else if (
      row.status === "active" &&
      reminderEval.isPaymentOverdue &&
      reminderEval.daysUntilNextBilling !== null &&
      reminderEval.daysUntilNextBilling <= -14
    ) {
      isPotentiallyUnused = true;
      unusedReason = `Billing date passed ${Math.abs(
        reminderEval.daysUntilNextBilling
      )} days ago with no linked payment recorded.`;
    }
  }

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    provider: row.provider,
    categoryId: row.category_id,
    category: row.category_id ? categoryMap.get(row.category_id) ?? null : null,
    accountId: row.account_id,
    account: row.account_id ? accountMap.get(row.account_id) ?? null : null,
    description: row.description,
    amountPaise: Number(amountBig),
    amountPaiseText: amountBig.toString(),
    currency: row.currency || "INR",
    billingFrequency: row.billing_frequency,
    billingInterval: row.billing_interval,
    customIntervalUnit: row.custom_interval_unit,
    frequencyLabel: getBillingFrequencyLabel(
      row.billing_frequency,
      row.billing_interval,
      row.custom_interval_unit
    ),
    frequencyShortLabel: getBillingFrequencyShortLabel(
      row.billing_frequency,
      row.billing_interval,
      row.custom_interval_unit
    ),
    anchorDay,
    billingStartDate: row.billing_start_date,
    nextBillingDate: row.next_billing_date,
    trialStartDate: row.trial_start_date,
    trialEndDate: row.trial_end_date,
    reminderDaysBefore: reminderDays,
    status: row.status,
    isArchived: Boolean(row.is_archived),
    pausedAt: row.paused_at,
    cancelledAt: row.cancelled_at,
    expiredAt: row.expired_at,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    monthlyEstimatePaise: normalizedCosts.monthlyEstimatePaise,
    monthlyEstimatePaiseText: normalizedCosts.monthlyEstimatePaiseText,
    annualEstimatePaise: normalizedCosts.annualEstimatePaise,
    annualEstimatePaiseText: normalizedCosts.annualEstimatePaiseText,
    totalPaidPaise: Number(totalPaidBig),
    totalPaidPaiseText: totalPaidBig.toString(),
    paymentCount,
    lastPaidDate: summary?.last_paid_date ?? null,
    lastBillingPeriodDate: summary?.last_billing_period_date ?? null,
    reminderEval,
    isPotentiallyUnused,
    unusedReason,
  };
}

/**
 * Loads complete Subscriptions Management data, overview metrics, analytics,
 * upcoming reminders, and linkable expense transactions without N+1 queries.
 */
export async function getSubscriptionsData(): Promise<SubscriptionsPageData> {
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
  const { todayDateStr } = getCurrentDateInTimezone(timezone);

  const [
    subscriptionsResult,
    summariesResult,
    recentPaymentsResult,
    allPaymentLinksResult,
    categoriesResult,
    accountsResult,
    expenseTxResult,
  ] = await Promise.all([
    supabase
      .from("subscriptions")
      .select(
        "id, user_id, name, provider, category_id, category_type, account_id, description, amount, currency, billing_frequency, billing_interval, custom_interval_unit, anchor_day, billing_start_date, next_billing_date, trial_start_date, trial_end_date, reminder_days_before, status, is_archived, paused_at, cancelled_at, expired_at, archived_at, created_at, updated_at"
      )
      .eq("user_id", user.id)
      .order("is_archived", { ascending: true })
      .order("next_billing_date", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("subscription_payment_summaries")
      .select(
        "subscription_id, user_id, total_paid_paise, payment_count, last_paid_date, last_billing_period_date"
      )
      .eq("user_id", user.id),
    supabase
      .from("subscription_payments")
      .select(
        "id, user_id, subscription_id, transaction_id, amount, paid_date, billing_period_date, note, created_at"
      )
      .eq("user_id", user.id)
      .order("paid_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(15),
    supabase
      .from("subscription_payments")
      .select("id, subscription_id, transaction_id")
      .eq("user_id", user.id),
    supabase
      .from("categories")
      .select("id, name, type, icon, color, is_active")
      .eq("user_id", user.id)
      .eq("type", "expense")
      .order("is_default", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("accounts")
      .select("id, name, account_type, institution, is_active")
      .eq("user_id", user.id)
      .order("is_active", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select(
        "id, account_id, category_id, type, amount, transaction_date, description, merchant, created_at"
      )
      .eq("user_id", user.id)
      .eq("type", "expense")
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(120),
  ]);

  if (subscriptionsResult.error) {
    throwSafeQueryError("subscriptions", subscriptionsResult.error);
  }
  if (summariesResult.error) {
    throwSafeQueryError(
      "subscription payment summaries",
      summariesResult.error
    );
  }
  if (recentPaymentsResult.error) {
    throwSafeQueryError(
      "recent subscription payments",
      recentPaymentsResult.error
    );
  }
  if (allPaymentLinksResult.error) {
    throwSafeQueryError(
      "linked subscription payments",
      allPaymentLinksResult.error
    );
  }
  if (categoriesResult.error) {
    throwSafeQueryError("expense categories", categoriesResult.error);
  }
  if (accountsResult.error) {
    throwSafeQueryError("accounts", accountsResult.error);
  }
  if (expenseTxResult.error) {
    throwSafeQueryError("expense transactions", expenseTxResult.error);
  }

  const rawSubscriptions = (subscriptionsResult.data ??
    []) as RawSubscriptionRow[];
  const rawSummaries = (summariesResult.data ??
    []) as RawSubscriptionPaymentSummaryRow[];
  const rawRecentPayments = (recentPaymentsResult.data ??
    []) as RawSubscriptionPaymentRow[];
  const rawCategories = (categoriesResult.data ?? []) as RawCategoryRow[];
  const rawAccounts = (accountsResult.data ?? []) as RawAccountRow[];
  const rawExpenseTxs = (expenseTxResult.data ??
    []) as RawExpenseTransactionRow[];

  const categoryMap = new Map<string, SubscriptionCategoryInfo>();
  const availableCategories: SubscriptionCategoryInfo[] = rawCategories.map(
    (c) => {
      const info: SubscriptionCategoryInfo = {
        id: c.id,
        name: c.name,
        icon: c.icon,
        color: c.color,
        isActive: c.is_active !== false,
      };
      categoryMap.set(c.id, info);
      return info;
    }
  );

  const accountMap = new Map<string, SubscriptionAccountInfo>();
  const availableAccounts: SubscriptionAccountInfo[] = rawAccounts.map((a) => {
    const info: SubscriptionAccountInfo = {
      id: a.id,
      name: a.name,
      accountType: a.account_type,
      institution: a.institution,
      isActive: Boolean(a.is_active),
    };
    accountMap.set(a.id, info);
    return info;
  });

  const subMetaMap = new Map<string, RawSubscriptionRow>();
  for (const s of rawSubscriptions) {
    subMetaMap.set(s.id, s);
  }

  const summaryMap = new Map<string, RawSubscriptionPaymentSummaryRow>();
  for (const sum of rawSummaries) {
    summaryMap.set(sum.subscription_id, sum);
  }

  // Map transaction_id -> linked subscription
  const txLinkMap = new Map<
    string,
    { subscriptionId: string; subscriptionName: string }
  >();
  for (const link of allPaymentLinksResult.data ?? []) {
    const parentSub = subMetaMap.get(link.subscription_id);
    txLinkMap.set(link.transaction_id, {
      subscriptionId: link.subscription_id,
      subscriptionName: parentSub?.name ?? "Subscription",
    });
  }

  const txLookupMap = new Map<string, SelectableExpenseTransactionItem>();
  const linkableTransactions: SelectableExpenseTransactionItem[] =
    rawExpenseTxs.map((tx) => {
      const acc = accountMap.get(tx.account_id);
      const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
      const linkInfo = txLinkMap.get(tx.id);

      const item: SelectableExpenseTransactionItem = {
        id: tx.id,
        amountPaise: Number(tx.amount),
        transactionDate: tx.transaction_date,
        description: tx.description,
        merchant: tx.merchant,
        accountId: tx.account_id,
        accountName: acc?.name ?? "Account",
        accountType: acc?.accountType ?? "bank",
        categoryId: tx.category_id,
        categoryName: cat?.name ?? null,
        isLinked: Boolean(linkInfo),
        linkedSubscriptionId: linkInfo?.subscriptionId ?? null,
        linkedSubscriptionName: linkInfo?.subscriptionName ?? null,
      };
      txLookupMap.set(tx.id, item);
      return item;
    });

  // Build enriched subscriptions and aggregate overview/analytics metrics using BigInt
  let activeSubscriptionsCount = 0;
  let trialSubscriptionsCount = 0;
  let pausedSubscriptionsCount = 0;
  let cancelledSubscriptionsCount = 0;
  let expiredSubscriptionsCount = 0;
  let archivedSubscriptionsCount = 0;

  let activeMonthlyBig = BigInt(0);
  let activeAnnualBig = BigInt(0);
  let trialMonthlyBig = BigInt(0);

  let upcoming30DaysCount = 0;
  let upcoming30DaysTotalBig = BigInt(0);
  let activeReminderAlertsCount = 0;
  let overduePaymentsCount = 0;

  const categoryBuckets = new Map<
    string,
    {
      categoryId: string;
      categoryName: string;
      categoryIcon: string | null;
      categoryColor: string | null;
      activeCount: number;
      monthlyBig: bigint;
      annualBig: bigint;
    }
  >();

  const subscriptions: SubscriptionWithMetrics[] = rawSubscriptions.map(
    (row) => {
      const sub = buildEnrichedSubscription({
        row,
        categoryMap,
        accountMap,
        summaryMap,
        todayDateStr,
      });

      if (sub.isArchived) {
        archivedSubscriptionsCount += 1;
      } else {
        if (sub.status === "active") {
          activeSubscriptionsCount += 1;
          const mBig = parsePaiseNumericToBigInt(sub.monthlyEstimatePaiseText);
          const aBig = parsePaiseNumericToBigInt(sub.annualEstimatePaiseText);
          activeMonthlyBig += mBig;
          activeAnnualBig += aBig;

          // Group active recurring cost by category
          const catKey = sub.categoryId ?? "uncategorized";
          const existingCat = categoryBuckets.get(catKey) ?? {
            categoryId: catKey,
            categoryName: sub.category?.name ?? "Uncategorized",
            categoryIcon: sub.category?.icon ?? "CalendarSync",
            categoryColor: sub.category?.color ?? "#8B5CF6",
            activeCount: 0,
            monthlyBig: BigInt(0),
            annualBig: BigInt(0),
          };
          existingCat.activeCount += 1;
          existingCat.monthlyBig += mBig;
          existingCat.annualBig += aBig;
          categoryBuckets.set(catKey, existingCat);
        } else if (sub.status === "trial") {
          trialSubscriptionsCount += 1;
          trialMonthlyBig += parsePaiseNumericToBigInt(
            sub.monthlyEstimatePaiseText
          );
        } else if (sub.status === "paused") {
          pausedSubscriptionsCount += 1;
        } else if (sub.status === "cancelled") {
          cancelledSubscriptionsCount += 1;
        } else if (sub.status === "expired") {
          expiredSubscriptionsCount += 1;
        }

        if (sub.reminderEval.generatesFutureBillingEvents) {
          const days = sub.reminderEval.daysUntilNextBilling;
          if (days !== null && days >= 0 && days <= 30) {
            upcoming30DaysCount += 1;
            upcoming30DaysTotalBig += parsePaiseNumericToBigInt(
              sub.amountPaiseText
            );
          }
          if (sub.reminderEval.isReminderWindowActive) {
            activeReminderAlertsCount += 1;
          }
          if (sub.reminderEval.isPaymentOverdue) {
            overduePaymentsCount += 1;
          }
        }
      }

      return sub;
    }
  );

  // Analytics collections
  const unarchivedSubs = subscriptions.filter((s) => !s.isArchived);

  const upcomingPayments = unarchivedSubs
    .filter(
      (s) =>
        s.reminderEval.generatesFutureBillingEvents &&
        s.reminderEval.daysUntilNextBilling !== null &&
        s.reminderEval.daysUntilNextBilling <= 30
    )
    .sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate));

  const activeReminderAlerts = unarchivedSubs
    .filter(
      (s) =>
        s.reminderEval.isReminderWindowActive ||
        s.reminderEval.isPaymentOverdue ||
        s.reminderEval.isTrialEndingSoon ||
        s.reminderEval.isTrialExpiredActionRequired
    )
    .sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate));

  const trialsInProgress = unarchivedSubs
    .filter((s) => s.status === "trial")
    .sort((a, b) =>
      (a.trialEndDate ?? a.nextBillingDate).localeCompare(
        b.trialEndDate ?? b.nextBillingDate
      )
    );

  const recentlyCancelled = unarchivedSubs
    .filter((s) => s.status === "cancelled")
    .sort((a, b) =>
      (b.cancelledAt ?? b.updatedAt).localeCompare(
        a.cancelledAt ?? a.updatedAt
      )
    );

  const highestCostSubscriptions = unarchivedSubs
    .filter((s) => s.status === "active")
    .sort(
      (a, b) =>
        b.monthlyEstimatePaise - a.monthlyEstimatePaise ||
        b.amountPaise - a.amountPaise
    )
    .slice(0, 5);

  const unusedCandidates = unarchivedSubs.filter(
    (s) => s.isPotentiallyUnused
  );

  const spendingByCategory: SubscriptionCategorySpendItem[] = Array.from(
    categoryBuckets.values()
  )
    .map((bucket) => {
      let sharePct = 0;
      if (activeMonthlyBig > BigInt(0)) {
        const bps = Number(
          (bucket.monthlyBig * BigInt(1000)) / activeMonthlyBig
        );
        sharePct = bps / 10;
      }
      return {
        categoryId: bucket.categoryId,
        categoryName: bucket.categoryName,
        categoryIcon: bucket.categoryIcon,
        categoryColor: bucket.categoryColor,
        activeCount: bucket.activeCount,
        monthlyEstimatePaise: Number(bucket.monthlyBig),
        monthlyEstimatePaiseText: bucket.monthlyBig.toString(),
        annualEstimatePaise: Number(bucket.annualBig),
        annualEstimatePaiseText: bucket.annualBig.toString(),
        sharePercentage: sharePct,
      };
    })
    .sort((a, b) => b.monthlyEstimatePaise - a.monthlyEstimatePaise);

  // Format recent payments
  const recentPayments: SubscriptionPaymentItem[] = rawRecentPayments.map(
    (p) => {
      const parentSub = subMetaMap.get(p.subscription_id);
      const txItem = txLookupMap.get(p.transaction_id);
      return {
        id: p.id,
        userId: p.user_id,
        subscriptionId: p.subscription_id,
        subscriptionName: parentSub?.name ?? "Subscription",
        transactionId: p.transaction_id,
        amountPaise: Number(p.amount),
        paidDate: p.paid_date,
        billingPeriodDate: p.billing_period_date,
        note: p.note,
        createdAt: p.created_at,
        transaction: txItem
          ? {
              id: txItem.id,
              amountPaise: txItem.amountPaise,
              transactionDate: txItem.transactionDate,
              description: txItem.description,
              merchant: txItem.merchant,
              accountName: txItem.accountName,
              accountType: txItem.accountType,
              categoryName: txItem.categoryName,
            }
          : null,
      };
    }
  );

  return {
    overview: {
      activeSubscriptionsCount,
      trialSubscriptionsCount,
      pausedSubscriptionsCount,
      cancelledSubscriptionsCount,
      expiredSubscriptionsCount,
      archivedSubscriptionsCount,
      totalSubscriptionsCount: subscriptions.length,
      totalMonthlyRecurringCostPaise: Number(activeMonthlyBig),
      totalMonthlyRecurringCostPaiseText: activeMonthlyBig.toString(),
      estimatedAnnualRecurringCostPaise: Number(activeAnnualBig),
      estimatedAnnualRecurringCostPaiseText: activeAnnualBig.toString(),
      trialMonthlyProjectedPaise: Number(trialMonthlyBig),
      trialMonthlyProjectedPaiseText: trialMonthlyBig.toString(),
      upcoming30DaysCount,
      upcoming30DaysTotalPaise: Number(upcoming30DaysTotalBig),
      upcoming30DaysTotalPaiseText: upcoming30DaysTotalBig.toString(),
      activeReminderAlertsCount,
      overduePaymentsCount,
      todayDateStr,
      timezone,
    },
    subscriptions,
    analytics: {
      upcomingPayments,
      activeReminderAlerts,
      trialsInProgress,
      recentlyCancelled,
      spendingByCategory,
      highestCostSubscriptions,
      unusedCandidates,
    },
    recentPayments,
    availableCategories,
    availableAccounts,
    linkableTransactions,
  };
}

/**
 * Loads paginated payment history for a single subscription using database-side
 * ordering (paid_date DESC, created_at DESC, id DESC) and `.range()` pagination.
 */
export async function getSubscriptionPaymentHistory(params: {
  subscriptionId: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedSubscriptionPayments | null> {
  const user = await requireAuth();
  const idCheck = subscriptionIdSchema.safeParse({
    subscriptionId: params.subscriptionId,
  });
  if (!idCheck.success) {
    return null;
  }

  const supabase = await createClient();

  const subResult = await supabase
    .from("subscriptions")
    .select("id, name")
    .eq("id", params.subscriptionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (subResult.error) {
    throwSafeQueryError("subscription metadata", subResult.error);
  }
  if (!subResult.data) {
    return null;
  }

  const subMeta = subResult.data;
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 15));
  const requestedPage = Math.max(1, params.page ?? 1);
  const offset = (requestedPage - 1) * pageSize;

  const historyResult = await supabase
    .from("subscription_payments")
    .select(
      "id, user_id, subscription_id, transaction_id, amount, paid_date, billing_period_date, note, created_at",
      { count: "exact" }
    )
    .eq("user_id", user.id)
    .eq("subscription_id", params.subscriptionId)
    .order("paid_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (historyResult.error) {
    throwSafeQueryError("subscription payment history", historyResult.error);
  }

  const pageRows = (historyResult.data ?? []) as RawSubscriptionPaymentRow[];
  const totalCount = historyResult.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const effectivePage = Math.min(totalPages, requestedPage);

  const txIds = Array.from(new Set(pageRows.map((r) => r.transaction_id)));
  const txMap = new Map<
    string,
    {
      id: string;
      amountPaise: number;
      transactionDate: string;
      description: string | null;
      merchant: string | null;
      accountName: string;
      accountType: AccountType;
      categoryName: string | null;
    }
  >();

  if (txIds.length > 0) {
    const [txsResult, accountsResult, categoriesResult] = await Promise.all([
      supabase
        .from("transactions")
        .select(
          "id, account_id, category_id, type, amount, transaction_date, description, merchant, created_at"
        )
        .eq("user_id", user.id)
        .in("id", txIds),
      supabase
        .from("accounts")
        .select("id, name, account_type")
        .eq("user_id", user.id),
      supabase
        .from("categories")
        .select("id, name")
        .eq("user_id", user.id),
    ]);

    if (txsResult.error) {
      throwSafeQueryError("linked payment transactions", txsResult.error);
    }
    if (accountsResult.error) {
      throwSafeQueryError("accounts", accountsResult.error);
    }
    if (categoriesResult.error) {
      throwSafeQueryError("categories", categoriesResult.error);
    }

    const accLookup = new Map<string, { name: string; type: AccountType }>();
    for (const a of accountsResult.data ?? []) {
      accLookup.set(a.id, {
        name: a.name,
        type: a.account_type as AccountType,
      });
    }

    const catLookup = new Map<string, string>();
    for (const c of categoriesResult.data ?? []) {
      catLookup.set(c.id, c.name);
    }

    for (const tx of (txsResult.data ?? []) as RawExpenseTransactionRow[]) {
      const acc = accLookup.get(tx.account_id);
      txMap.set(tx.id, {
        id: tx.id,
        amountPaise: Number(tx.amount),
        transactionDate: tx.transaction_date,
        description: tx.description,
        merchant: tx.merchant,
        accountName: acc?.name ?? "Account",
        accountType: acc?.type ?? "bank",
        categoryName: tx.category_id
          ? catLookup.get(tx.category_id) ?? null
          : null,
      });
    }
  }

  const payments: SubscriptionPaymentItem[] = pageRows.map((p) => ({
    id: p.id,
    userId: p.user_id,
    subscriptionId: p.subscription_id,
    subscriptionName: subMeta.name,
    transactionId: p.transaction_id,
    amountPaise: Number(p.amount),
    paidDate: p.paid_date,
    billingPeriodDate: p.billing_period_date,
    note: p.note,
    createdAt: p.created_at,
    transaction: txMap.get(p.transaction_id) ?? null,
  }));

  return {
    payments,
    totalCount,
    page: effectivePage,
    pageSize,
    totalPages,
  };
}

/**
 * Loads a single subscription by ID along with its paginated payment history
 * and linkable expense transactions.
 */
export async function getSubscriptionById(
  subscriptionId: string,
  options?: { page?: number; pageSize?: number }
): Promise<SubscriptionDetailData | null> {
  const user = await requireAuth();
  const idCheck = subscriptionIdSchema.safeParse({ subscriptionId });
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
  const { todayDateStr } = getCurrentDateInTimezone(timezone);

  const [
    subResult,
    summaryResult,
    paymentHistory,
    allPaymentLinksResult,
    categoriesResult,
    accountsResult,
    expenseTxResult,
  ] = await Promise.all([
    supabase
      .from("subscriptions")
      .select(
        "id, user_id, name, provider, category_id, category_type, account_id, description, amount, currency, billing_frequency, billing_interval, custom_interval_unit, anchor_day, billing_start_date, next_billing_date, trial_start_date, trial_end_date, reminder_days_before, status, is_archived, paused_at, cancelled_at, expired_at, archived_at, created_at, updated_at"
      )
      .eq("id", subscriptionId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("subscription_payment_summaries")
      .select(
        "subscription_id, user_id, total_paid_paise, payment_count, last_paid_date, last_billing_period_date"
      )
      .eq("subscription_id", subscriptionId)
      .eq("user_id", user.id)
      .maybeSingle(),
    getSubscriptionPaymentHistory({
      subscriptionId,
      page: options?.page,
      pageSize: options?.pageSize,
    }),
    supabase
      .from("subscription_payments")
      .select("id, subscription_id, transaction_id, subscriptions(name)")
      .eq("user_id", user.id),
    supabase
      .from("categories")
      .select("id, name, type, icon, color, is_active")
      .eq("user_id", user.id)
      .eq("type", "expense")
      .order("is_default", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("accounts")
      .select("id, name, account_type, institution, is_active")
      .eq("user_id", user.id)
      .order("is_active", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select(
        "id, account_id, category_id, type, amount, transaction_date, description, merchant, created_at"
      )
      .eq("user_id", user.id)
      .eq("type", "expense")
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(120),
  ]);

  if (subResult.error) {
    throwSafeQueryError("subscription details", subResult.error);
  }
  if (summaryResult.error) {
    throwSafeQueryError("subscription payment summary", summaryResult.error);
  }
  if (allPaymentLinksResult.error) {
    throwSafeQueryError(
      "linked subscription payments",
      allPaymentLinksResult.error
    );
  }
  if (categoriesResult.error) {
    throwSafeQueryError("expense categories", categoriesResult.error);
  }
  if (accountsResult.error) {
    throwSafeQueryError("accounts", accountsResult.error);
  }
  if (expenseTxResult.error) {
    throwSafeQueryError("expense transactions", expenseTxResult.error);
  }

  const rawSub = subResult.data as RawSubscriptionRow | null;
  if (!rawSub || !paymentHistory) {
    return null;
  }

  const categoryMap = new Map<string, SubscriptionCategoryInfo>();
  const availableCategories: SubscriptionCategoryInfo[] = (
    (categoriesResult.data ?? []) as RawCategoryRow[]
  ).map((c) => {
    const info: SubscriptionCategoryInfo = {
      id: c.id,
      name: c.name,
      icon: c.icon,
      color: c.color,
      isActive: c.is_active !== false,
    };
    categoryMap.set(c.id, info);
    return info;
  });

  const accountMap = new Map<string, SubscriptionAccountInfo>();
  const availableAccounts: SubscriptionAccountInfo[] = (
    (accountsResult.data ?? []) as RawAccountRow[]
  ).map((a) => {
    const info: SubscriptionAccountInfo = {
      id: a.id,
      name: a.name,
      accountType: a.account_type,
      institution: a.institution,
      isActive: Boolean(a.is_active),
    };
    accountMap.set(a.id, info);
    return info;
  });

  const summaryMap = new Map<string, RawSubscriptionPaymentSummaryRow>();
  if (summaryResult.data) {
    summaryMap.set(
      rawSub.id,
      summaryResult.data as RawSubscriptionPaymentSummaryRow
    );
  }

  const subscription = buildEnrichedSubscription({
    row: rawSub,
    categoryMap,
    accountMap,
    summaryMap,
    todayDateStr,
  });

  const txLinkMap = new Map<
    string,
    { subscriptionId: string; subscriptionName: string }
  >();
  for (const row of allPaymentLinksResult.data ?? []) {
    const joined = row.subscriptions as
      | { name?: string }
      | { name?: string }[]
      | null;
    const sName = Array.isArray(joined) ? joined[0]?.name : joined?.name;
    txLinkMap.set(row.transaction_id, {
      subscriptionId: row.subscription_id,
      subscriptionName: sName ?? "Subscription",
    });
  }

  const linkableTransactions: SelectableExpenseTransactionItem[] = (
    (expenseTxResult.data ?? []) as RawExpenseTransactionRow[]
  ).map((tx) => {
    const acc = accountMap.get(tx.account_id);
    const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
    const linkInfo = txLinkMap.get(tx.id);

    return {
      id: tx.id,
      amountPaise: Number(tx.amount),
      transactionDate: tx.transaction_date,
      description: tx.description,
      merchant: tx.merchant,
      accountId: tx.account_id,
      accountName: acc?.name ?? "Account",
      accountType: acc?.accountType ?? "bank",
      categoryId: tx.category_id,
      categoryName: cat?.name ?? null,
      isLinked: Boolean(linkInfo),
      linkedSubscriptionId: linkInfo?.subscriptionId ?? null,
      linkedSubscriptionName: linkInfo?.subscriptionName ?? null,
      matchesAmount: Number(tx.amount) === subscription.amountPaise,
    };
  });

  return {
    subscription,
    paymentHistory,
    availableCategories,
    availableAccounts,
    linkableTransactions,
    todayDateStr,
    timezone,
  };
}

/**
 * Server Action: Creates a new recurring subscription record.
 * Never creates a ledger transaction or deducts money from an account.
 */
export async function createSubscriptionAction(
  _prevState: SubscriptionActionState,
  formData: FormData
): Promise<SubscriptionActionState> {
  const user = await requireAuth();

  const rawName = formData.get("name");
  const rawProvider = formData.get("provider");
  const rawCategoryId = formData.get("categoryId");
  const rawAccountId = formData.get("accountId");
  const rawDescription = formData.get("description");
  const rawAmount = formData.get("amount");
  const rawFrequency = formData.get("billingFrequency");
  const rawInterval = formData.get("billingInterval");
  const rawCustomUnit = formData.get("customIntervalUnit");
  const rawStartDate = formData.get("billingStartDate");
  const rawNextDate = formData.get("nextBillingDate");
  const rawTrialStart = formData.get("trialStartDate");
  const rawTrialEnd = formData.get("trialEndDate");
  const rawReminder = formData.get("reminderDaysBefore");
  const rawStatus = formData.get("status");

  const validation = createSubscriptionSchema.safeParse({
    name: typeof rawName === "string" ? rawName : "",
    provider:
      typeof rawProvider === "string" && rawProvider.trim() !== ""
        ? rawProvider.trim()
        : null,
    categoryId:
      typeof rawCategoryId === "string" &&
      rawCategoryId.trim() !== "" &&
      rawCategoryId !== "none"
        ? rawCategoryId.trim()
        : null,
    accountId:
      typeof rawAccountId === "string" &&
      rawAccountId.trim() !== "" &&
      rawAccountId !== "none"
        ? rawAccountId.trim()
        : null,
    description:
      typeof rawDescription === "string" && rawDescription.trim() !== ""
        ? rawDescription.trim()
        : null,
    amount: typeof rawAmount === "string" ? rawAmount : "",
    billingFrequency:
      typeof rawFrequency === "string" ? rawFrequency : "monthly",
    billingInterval:
      typeof rawInterval === "string" && rawInterval.trim() !== ""
        ? rawInterval
        : "1",
    customIntervalUnit:
      typeof rawCustomUnit === "string" && rawCustomUnit.trim() !== ""
        ? rawCustomUnit
        : null,
    billingStartDate:
      typeof rawStartDate === "string" ? rawStartDate.trim() : "",
    nextBillingDate:
      typeof rawNextDate === "string" ? rawNextDate.trim() : "",
    trialStartDate:
      typeof rawTrialStart === "string" && rawTrialStart.trim() !== ""
        ? rawTrialStart.trim()
        : null,
    trialEndDate:
      typeof rawTrialEnd === "string" && rawTrialEnd.trim() !== ""
        ? rawTrialEnd.trim()
        : null,
    reminderDaysBefore:
      typeof rawReminder === "string" ? rawReminder : "3",
    status: typeof rawStatus === "string" ? rawStatus : "active",
  });

  if (!validation.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: validation.error.flatten().fieldErrors,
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
      message: "Subscription amount must be strictly greater than zero.",
      fieldErrors: {
        amount: ["Amount must be greater than ₹0.00."],
      },
    };
  }

  const anchorDay = Number(
    validation.data.billingStartDate.split("-")[2] ?? 1
  );
  const reminderDaysBefore =
    validation.data.reminderDaysBefore === "none"
      ? null
      : (Number(validation.data.reminderDaysBefore) as ReminderDaysBefore);

  const supabase = await createClient();

  const { data: created, error } = await supabase
    .from("subscriptions")
    .insert({
      user_id: user.id,
      name: validation.data.name,
      provider: validation.data.provider || null,
      category_id: validation.data.categoryId || null,
      category_type: "expense",
      account_id: validation.data.accountId || null,
      description: validation.data.description || null,
      amount: moneyResult.paise,
      currency: "INR",
      billing_frequency: validation.data.billingFrequency,
      billing_interval:
        validation.data.billingFrequency === "custom"
          ? validation.data.billingInterval
          : 1,
      custom_interval_unit:
        validation.data.billingFrequency === "custom"
          ? validation.data.customIntervalUnit ?? "days"
          : null,
      anchor_day: anchorDay,
      billing_start_date: validation.data.billingStartDate,
      next_billing_date: validation.data.nextBillingDate,
      trial_start_date: validation.data.trialStartDate || null,
      trial_end_date: validation.data.trialEndDate || null,
      reminder_days_before: reminderDaysBefore,
      status: validation.data.status,
      is_archived: false,
    })
    .select("id")
    .single();

  if (error) {
    console.error(
      "[Subscriptions Error] createSubscriptionAction:",
      error.code,
      error.message
    );
    return {
      status: "error",
      message:
        error.message.includes("Coinsight Error:")
          ? error.message.replace("Coinsight Error: ", "")
          : "Unable to create subscription. Please verify your inputs.",
    };
  }

  revalidateSubscriptionsPaths(created?.id);

  return {
    status: "success",
    message: `Subscription "${validation.data.name}" created successfully.`,
    subscriptionId: created?.id,
  };
}

/**
 * Server Action: Updates an existing subscription's schedule, amount, category, account, or reminder preference.
 */
export async function updateSubscriptionAction(
  _prevState: SubscriptionActionState,
  formData: FormData
): Promise<SubscriptionActionState> {
  const user = await requireAuth();

  const rawSubscriptionId = formData.get("subscriptionId");
  const rawName = formData.get("name");
  const rawProvider = formData.get("provider");
  const rawCategoryId = formData.get("categoryId");
  const rawAccountId = formData.get("accountId");
  const rawDescription = formData.get("description");
  const rawAmount = formData.get("amount");
  const rawFrequency = formData.get("billingFrequency");
  const rawInterval = formData.get("billingInterval");
  const rawCustomUnit = formData.get("customIntervalUnit");
  const rawStartDate = formData.get("billingStartDate");
  const rawNextDate = formData.get("nextBillingDate");
  const rawTrialStart = formData.get("trialStartDate");
  const rawTrialEnd = formData.get("trialEndDate");
  const rawReminder = formData.get("reminderDaysBefore");
  const rawStatus = formData.get("status");

  const validation = updateSubscriptionSchema.safeParse({
    subscriptionId:
      typeof rawSubscriptionId === "string" ? rawSubscriptionId : "",
    name: typeof rawName === "string" ? rawName : "",
    provider:
      typeof rawProvider === "string" && rawProvider.trim() !== ""
        ? rawProvider.trim()
        : null,
    categoryId:
      typeof rawCategoryId === "string" &&
      rawCategoryId.trim() !== "" &&
      rawCategoryId !== "none"
        ? rawCategoryId.trim()
        : null,
    accountId:
      typeof rawAccountId === "string" &&
      rawAccountId.trim() !== "" &&
      rawAccountId !== "none"
        ? rawAccountId.trim()
        : null,
    description:
      typeof rawDescription === "string" && rawDescription.trim() !== ""
        ? rawDescription.trim()
        : null,
    amount: typeof rawAmount === "string" ? rawAmount : "",
    billingFrequency:
      typeof rawFrequency === "string" ? rawFrequency : "monthly",
    billingInterval:
      typeof rawInterval === "string" && rawInterval.trim() !== ""
        ? rawInterval
        : "1",
    customIntervalUnit:
      typeof rawCustomUnit === "string" && rawCustomUnit.trim() !== ""
        ? rawCustomUnit
        : null,
    billingStartDate:
      typeof rawStartDate === "string" ? rawStartDate.trim() : "",
    nextBillingDate:
      typeof rawNextDate === "string" ? rawNextDate.trim() : "",
    trialStartDate:
      typeof rawTrialStart === "string" && rawTrialStart.trim() !== ""
        ? rawTrialStart.trim()
        : null,
    trialEndDate:
      typeof rawTrialEnd === "string" && rawTrialEnd.trim() !== ""
        ? rawTrialEnd.trim()
        : null,
    reminderDaysBefore:
      typeof rawReminder === "string" ? rawReminder : "3",
    status: typeof rawStatus === "string" ? rawStatus : "active",
  });

  if (!validation.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: validation.error.flatten().fieldErrors,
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
      message: "Subscription amount must be strictly greater than zero.",
      fieldErrors: {
        amount: ["Amount must be greater than ₹0.00."],
      },
    };
  }

  const supabase = await createClient();

  const { data: existing, error: fetchError } = await supabase
    .from("subscriptions")
    .select("id, user_id, status")
    .eq("id", validation.data.subscriptionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    console.error(
      "[Subscriptions Error] updateSubscriptionAction fetch:",
      fetchError.code,
      fetchError.message
    );
    return {
      status: "error",
      message: "Unable to verify subscription ownership. Please try again.",
    };
  }

  if (!existing) {
    return {
      status: "error",
      message: "Subscription not found or access denied.",
    };
  }

  if (
    !isValidSubscriptionStatusTransition(
      existing.status as SubscriptionStatus,
      validation.data.status
    )
  ) {
    return {
      status: "error",
      message: `Cannot transition subscription directly from "${existing.status}" to "${validation.data.status}".`,
    };
  }

  const anchorDay = Number(
    validation.data.billingStartDate.split("-")[2] ?? 1
  );
  const reminderDaysBefore =
    validation.data.reminderDaysBefore === "none"
      ? null
      : (Number(validation.data.reminderDaysBefore) as ReminderDaysBefore);

  const { error: updateError } = await supabase
    .from("subscriptions")
    .update({
      name: validation.data.name,
      provider: validation.data.provider || null,
      category_id: validation.data.categoryId || null,
      account_id: validation.data.accountId || null,
      description: validation.data.description || null,
      amount: moneyResult.paise,
      billing_frequency: validation.data.billingFrequency,
      billing_interval:
        validation.data.billingFrequency === "custom"
          ? validation.data.billingInterval
          : 1,
      custom_interval_unit:
        validation.data.billingFrequency === "custom"
          ? validation.data.customIntervalUnit ?? "days"
          : null,
      anchor_day: anchorDay,
      billing_start_date: validation.data.billingStartDate,
      next_billing_date: validation.data.nextBillingDate,
      trial_start_date: validation.data.trialStartDate || null,
      trial_end_date: validation.data.trialEndDate || null,
      reminder_days_before: reminderDaysBefore,
      status: validation.data.status,
    })
    .eq("id", validation.data.subscriptionId)
    .eq("user_id", user.id);

  if (updateError) {
    console.error(
      "[Subscriptions Error] updateSubscriptionAction update:",
      updateError.code,
      updateError.message
    );
    return {
      status: "error",
      message:
        updateError.message.includes("Coinsight Error:")
          ? updateError.message.replace("Coinsight Error: ", "")
          : "Unable to update subscription. Please try again.",
    };
  }

  revalidateSubscriptionsPaths(validation.data.subscriptionId);

  return {
    status: "success",
    message: `Subscription "${validation.data.name}" updated successfully.`,
    subscriptionId: validation.data.subscriptionId,
  };
}

/**
 * Helper for lifecycle status transitions (`pause`, `resume`, `cancel`, `expire`).
 */
async function transitionSubscriptionStatus(
  subscriptionId: string,
  targetStatus: SubscriptionStatus,
  successMessage: string
): Promise<SubscriptionActionState> {
  const user = await requireAuth();
  const idCheck = subscriptionIdSchema.safeParse({ subscriptionId });
  if (!idCheck.success) {
    return {
      status: "error",
      message: "Invalid subscription identifier.",
    };
  }

  const supabase = await createClient();

  const [profileResult, existingResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("timezone")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("subscriptions")
      .select(
        "id, name, status, billing_start_date, next_billing_date, trial_end_date, billing_frequency, billing_interval, custom_interval_unit, anchor_day"
      )
      .eq("id", subscriptionId)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (profileResult.error || existingResult.error) {
    return {
      status: "error",
      message: "Unable to verify subscription status. Please try again.",
    };
  }

  const existing = existingResult.data as RawSubscriptionRow | null;
  if (!existing) {
    return {
      status: "error",
      message: "Subscription not found or access denied.",
    };
  }

  if (!isValidSubscriptionStatusTransition(existing.status, targetStatus)) {
    return {
      status: "error",
      message: `Cannot transition "${existing.name}" from ${existing.status} to ${targetStatus}.`,
    };
  }

  const timezone = profileResult.data?.timezone || "Asia/Kolkata";
  const { todayDateStr } = getCurrentDateInTimezone(timezone);

  let nextBillingDateToSave = existing.next_billing_date;

  // Resuming a paused, cancelled, expired, or trial subscription to active:
  // If its stored next_billing_date fell in the past, advance along its anchored
  // cadence from billing_start_date to the first billing cycle date >= todayDateStr.
  if (targetStatus === "active") {
    const candidateBase =
      existing.status === "trial" &&
      existing.trial_end_date &&
      existing.trial_end_date >= existing.billing_start_date
        ? existing.trial_end_date
        : existing.next_billing_date;

    nextBillingDateToSave = computeResumedNextBillingDate({
      billingStartDate: existing.billing_start_date,
      currentNextBillingDate: candidateBase,
      todayDateStr,
      billingFrequency: existing.billing_frequency,
      billingInterval: existing.billing_interval,
      customIntervalUnit: existing.custom_interval_unit,
      anchorDay: existing.anchor_day,
    });
  }

  const { error: updateError } = await supabase
    .from("subscriptions")
    .update({
      status: targetStatus,
      next_billing_date: nextBillingDateToSave,
    })
    .eq("id", subscriptionId)
    .eq("user_id", user.id);

  if (updateError) {
    console.error(
      "[Subscriptions Error] transitionSubscriptionStatus:",
      updateError.code,
      updateError.message
    );
    return {
      status: "error",
      message: "Unable to update subscription status. Please try again.",
    };
  }

  revalidateSubscriptionsPaths(subscriptionId);

  return {
    status: "success",
    message: successMessage,
    subscriptionId,
  };
}

export async function pauseSubscriptionAction(
  subscriptionId: string
): Promise<SubscriptionActionState> {
  return transitionSubscriptionStatus(
    subscriptionId,
    "paused",
    "Subscription paused. Upcoming payment reminders are suspended until resumed."
  );
}

export async function resumeSubscriptionAction(
  subscriptionId: string
): Promise<SubscriptionActionState> {
  return transitionSubscriptionStatus(
    subscriptionId,
    "active",
    "Subscription resumed to active with an updated next billing date."
  );
}

export async function cancelSubscriptionAction(
  subscriptionId: string
): Promise<SubscriptionActionState> {
  return transitionSubscriptionStatus(
    subscriptionId,
    "cancelled",
    "Subscription marked as cancelled. Its payment history is preserved and future billing reminders are stopped."
  );
}

export async function markSubscriptionExpiredAction(
  subscriptionId: string
): Promise<SubscriptionActionState> {
  return transitionSubscriptionStatus(
    subscriptionId,
    "expired",
    "Subscription marked as expired."
  );
}

export async function archiveSubscriptionAction(
  subscriptionId: string
): Promise<SubscriptionActionState> {
  const user = await requireAuth();
  const idCheck = subscriptionIdSchema.safeParse({ subscriptionId });
  if (!idCheck.success) {
    return {
      status: "error",
      message: "Invalid subscription identifier.",
    };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("subscriptions")
    .update({
      is_archived: true,
      archived_at: new Date().toISOString(),
    })
    .eq("id", subscriptionId)
    .eq("user_id", user.id);

  if (error) {
    console.error(
      "[Subscriptions Error] archiveSubscriptionAction:",
      error.code,
      error.message
    );
    return {
      status: "error",
      message: "Unable to archive subscription. Please try again.",
    };
  }

  revalidateSubscriptionsPaths(subscriptionId);

  return {
    status: "success",
    message:
      "Subscription archived. Its payment history is preserved and it is excluded from active recurring totals.",
    subscriptionId,
  };
}

export async function unarchiveSubscriptionAction(
  subscriptionId: string
): Promise<SubscriptionActionState> {
  const user = await requireAuth();
  const idCheck = subscriptionIdSchema.safeParse({ subscriptionId });
  if (!idCheck.success) {
    return {
      status: "error",
      message: "Invalid subscription identifier.",
    };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("subscriptions")
    .update({
      is_archived: false,
      archived_at: null,
    })
    .eq("id", subscriptionId)
    .eq("user_id", user.id);

  if (error) {
    console.error(
      "[Subscriptions Error] unarchiveSubscriptionAction:",
      error.code,
      error.message
    );
    return {
      status: "error",
      message: "Unable to restore subscription. Please try again.",
    };
  }

  revalidateSubscriptionsPaths(subscriptionId);

  return {
    status: "success",
    message: "Subscription restored from archive.",
    subscriptionId,
  };
}

/**
 * Server Action: Records a subscription payment either by:
 * 1) `link_existing`: Linking an existing user-owned expense transaction of the exact subscription amount.
 * 2) `create_new`: Creating a new expense transaction through the standard transaction ledger
 *    for the exact subscription amount and linking it 1:1 to `public.subscription_payments`.
 *
 * Also optionally advances `next_billing_date` by one anchored cycle (and transitions `'trial'` -> `'active'`).
 */
export async function recordSubscriptionPaymentAction(
  _prevState: SubscriptionActionState,
  formData: FormData
): Promise<SubscriptionActionState> {
  const user = await requireAuth();

  const rawSubscriptionId = formData.get("subscriptionId");
  const rawPaymentMode = formData.get("paymentMode");
  const rawExistingTxId = formData.get("existingTransactionId");
  const rawAccountId = formData.get("accountId");
  const rawCategoryId = formData.get("categoryId");
  const rawPaidDate = formData.get("paidDate");
  const rawBillingPeriodDate = formData.get("billingPeriodDate");
  const rawNote = formData.get("note");
  const rawAdvanceNext = formData.get("advanceNextBillingDate");

  const todayFallback = new Date().toISOString().split("T")[0] ?? "2026-11-19";

  const validation = recordSubscriptionPaymentSchema.safeParse({
    subscriptionId:
      typeof rawSubscriptionId === "string" ? rawSubscriptionId : "",
    paymentMode:
      rawPaymentMode === "create_new" ? "create_new" : "link_existing",
    existingTransactionId:
      typeof rawExistingTxId === "string" &&
      rawExistingTxId.trim() !== "" &&
      rawExistingTxId !== "none"
        ? rawExistingTxId.trim()
        : null,
    accountId:
      typeof rawAccountId === "string" &&
      rawAccountId.trim() !== "" &&
      rawAccountId !== "none"
        ? rawAccountId.trim()
        : null,
    categoryId:
      typeof rawCategoryId === "string" &&
      rawCategoryId.trim() !== "" &&
      rawCategoryId !== "none"
        ? rawCategoryId.trim()
        : null,
    paidDate:
      typeof rawPaidDate === "string" && rawPaidDate.trim() !== ""
        ? rawPaidDate.trim()
        : todayFallback,
    billingPeriodDate:
      typeof rawBillingPeriodDate === "string" &&
      rawBillingPeriodDate.trim() !== ""
        ? rawBillingPeriodDate.trim()
        : todayFallback,
    note:
      typeof rawNote === "string" && rawNote.trim() !== ""
        ? rawNote.trim()
        : null,
    advanceNextBillingDate:
      rawAdvanceNext === "true" ||
      rawAdvanceNext === "on" ||
      rawAdvanceNext === "1",
  });

  if (!validation.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: validation.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();

  // 1. Load subscription and verify ownership + active/trial status
  const { data: subRow, error: subError } = await supabase
    .from("subscriptions")
    .select(
      "id, user_id, name, provider, category_id, account_id, amount, billing_frequency, billing_interval, custom_interval_unit, anchor_day, billing_start_date, next_billing_date, status, is_archived"
    )
    .eq("id", validation.data.subscriptionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (subError) {
    console.error(
      "[Subscriptions Error] recordSubscriptionPaymentAction subError:",
      subError.code,
      subError.message
    );
    return {
      status: "error",
      message: "Unable to verify subscription details. Please try again.",
    };
  }

  if (!subRow) {
    return {
      status: "error",
      message: "Subscription not found or access denied.",
    };
  }

  const sub = subRow as RawSubscriptionRow;

  if (sub.is_archived) {
    return {
      status: "error",
      message: `Cannot record a payment for archived subscription "${sub.name}". Restore the subscription first.`,
    };
  }

  if (
    sub.status === "paused" ||
    sub.status === "cancelled" ||
    sub.status === "expired"
  ) {
    return {
      status: "error",
      message: `"${sub.name}" is currently ${sub.status}. Resume or reactivate the subscription before recording a payment.`,
    };
  }

  let transactionIdToLink: string;
  let linkedAccountId: string;
  let createdNewTransactionId: string | null = null;

  if (validation.data.paymentMode === "link_existing") {
    const targetTxId = validation.data.existingTransactionId!;

    const [txResult, existingLinkResult] = await Promise.all([
      supabase
        .from("transactions")
        .select("id, user_id, account_id, type, amount")
        .eq("id", targetTxId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("subscription_payments")
        .select("id, subscription_id")
        .eq("transaction_id", targetTxId)
        .maybeSingle(),
    ]);

    if (txResult.error || existingLinkResult.error) {
      return {
        status: "error",
        message: "Unable to verify the selected expense transaction.",
      };
    }

    if (!txResult.data) {
      return {
        status: "error",
        message:
          "Selected expense transaction does not exist or does not belong to you.",
        fieldErrors: {
          existingTransactionId: ["Invalid transaction selected."],
        },
      };
    }

    const linkCheck = validateSubscriptionPaymentLinkRules({
      subscriptionName: sub.name,
      subscriptionStatus: sub.status,
      subscriptionIsArchived: sub.is_archived,
      subscriptionAmountPaise: sub.amount,
      transaction: {
        id: txResult.data.id,
        type: txResult.data.type as "income" | "expense",
        amountPaise: txResult.data.amount,
        isAlreadyLinked: Boolean(existingLinkResult.data),
      },
    });

    if (!linkCheck.valid) {
      return {
        status: "error",
        message: linkCheck.error,
        fieldErrors: {
          existingTransactionId: [linkCheck.error],
        },
      };
    }

    transactionIdToLink = txResult.data.id;
    linkedAccountId = txResult.data.account_id;
  } else {
    // Mode B: Create a new expense transaction in public.transactions and link it
    const targetAccountId = validation.data.accountId!;
    const targetCategoryId =
      validation.data.categoryId ?? sub.category_id ?? null;

    const { data: account, error: accError } = await supabase
      .from("accounts")
      .select("id, is_active")
      .eq("id", targetAccountId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (accError || !account) {
      return {
        status: "error",
        message: "Selected account does not exist or does not belong to you.",
        fieldErrors: {
          accountId: ["Invalid account selected."],
        },
      };
    }

    if (!account.is_active) {
      return {
        status: "error",
        message: "Cannot record an expense against an archived account.",
        fieldErrors: {
          accountId: ["Please select an active account."],
        },
      };
    }

    if (targetCategoryId) {
      const { data: cat, error: catError } = await supabase
        .from("categories")
        .select("id, type, is_active")
        .eq("id", targetCategoryId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (catError || !cat || cat.type !== "expense") {
        return {
          status: "error",
          message: "Please select a valid expense category.",
          fieldErrors: {
            categoryId: ["Must be an expense category."],
          },
        };
      }

      if (cat.is_active === false) {
        return {
          status: "error",
          message: "Cannot assign an archived category to a new expense.",
          fieldErrors: {
            categoryId: ["Please select an active expense category."],
          },
        };
      }
    }

    const { data: newTx, error: txInsertError } = await supabase
      .from("transactions")
      .insert({
        user_id: user.id,
        account_id: targetAccountId,
        category_id: targetCategoryId,
        type: "expense",
        amount: sub.amount,
        description: `${sub.name} subscription payment`,
        merchant: sub.provider || sub.name,
        transaction_date: validation.data.paidDate,
        notes: validation.data.note || null,
        source: "manual",
      })
      .select("id")
      .single();

    if (txInsertError || !newTx) {
      console.error(
        "[Subscriptions Error] recordSubscriptionPaymentAction txInsertError:",
        txInsertError?.code,
        txInsertError?.message
      );
      return {
        status: "error",
        message: "Unable to create expense transaction for this payment.",
      };
    }

    transactionIdToLink = newTx.id;
    linkedAccountId = targetAccountId;
    createdNewTransactionId = newTx.id;
  }

  // Insert subscription payment link
  const { data: paymentRow, error: paymentError } = await supabase
    .from("subscription_payments")
    .insert({
      user_id: user.id,
      subscription_id: sub.id,
      transaction_id: transactionIdToLink,
      account_id: linkedAccountId,
      transaction_type: "expense",
      amount: sub.amount,
      paid_date: validation.data.paidDate,
      billing_period_date: validation.data.billingPeriodDate,
      note: validation.data.note || null,
    })
    .select("id")
    .single();

  if (paymentError) {
    // Clean up newly created transaction if payment link failed
    if (createdNewTransactionId) {
      await supabase
        .from("transactions")
        .delete()
        .eq("id", createdNewTransactionId)
        .eq("user_id", user.id);
    }

    if (paymentError.code === "23505") {
      const isDuplicateBillingPeriod =
        paymentError.message.includes(
          "uq_subscription_payments_billing_period"
        ) ||
        paymentError.message.includes("billing period") ||
        paymentError.details?.includes("billing_period_date");

      if (isDuplicateBillingPeriod) {
        return {
          status: "error",
          message: `A payment has already been recorded for "${sub.name}" for billing period ${validation.data.billingPeriodDate}.`,
          fieldErrors: {
            billingPeriodDate: [
              "A payment is already recorded for this billing period.",
            ],
          },
        };
      }

      const isDuplicateTransaction =
        paymentError.message.includes("uq_subscription_payments_transaction") ||
        paymentError.message.includes("uq_subscription_payments_user_transaction") ||
        paymentError.details?.includes("transaction_id");

      if (isDuplicateTransaction) {
        return {
          status: "error",
          message:
            "This expense transaction is already linked to a subscription payment record.",
          fieldErrors: {
            existingTransactionId: ["Transaction is already linked."],
          },
        };
      }

      return {
        status: "error",
        message: "A conflicting payment record already exists.",
      };
    }

    console.error(
      "[Subscriptions Error] recordSubscriptionPaymentAction paymentError:",
      paymentError.code,
      paymentError.message
    );
    return {
      status: "error",
      message:
        paymentError.message.includes("Coinsight Error:")
          ? paymentError.message.replace("Coinsight Error: ", "")
          : "Unable to record subscription payment.",
    };
  }

  // Advance next_billing_date by 1 cycle if requested (and transition trial -> active)
  if (validation.data.advanceNextBillingDate) {
    const nextCycleDate = advanceBillingDate({
      currentBillingDate: sub.next_billing_date,
      billingFrequency: sub.billing_frequency,
      billingInterval: sub.billing_interval,
      customIntervalUnit: sub.custom_interval_unit,
      anchorDay: sub.anchor_day,
      cycles: 1,
    });

    await supabase
      .from("subscriptions")
      .update({
        next_billing_date: nextCycleDate,
        status: sub.status === "trial" ? "active" : sub.status,
      })
      .eq("id", sub.id)
      .eq("user_id", user.id);
  } else if (sub.status === "trial") {
    await supabase
      .from("subscriptions")
      .update({ status: "active" })
      .eq("id", sub.id)
      .eq("user_id", user.id);
  }

  revalidateSubscriptionsPaths(sub.id);

  return {
    status: "success",
    message:
      validation.data.paymentMode === "create_new"
        ? `Expense transaction (${formatPaiseToRupees(
            sub.amount
          )}) recorded and linked to "${sub.name}".`
        : `Existing expense transaction linked to "${sub.name}".`,
    subscriptionId: sub.id,
    paymentId: paymentRow?.id,
  };
}
