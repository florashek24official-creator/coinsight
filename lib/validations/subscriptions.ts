import { z } from "zod";
import type {
  BillingFrequency,
  CustomIntervalUnit,
  ReminderDaysBefore,
  SubscriptionStatus,
} from "@/src/types/database.types";
import { parsePaiseNumericToBigInt } from "../finance/money";
import { getDaysInCalendarMonth } from "./budgets";
import { computeDaysRemaining, isValidCalendarDate } from "./savings-goals";

export const SUBSCRIPTION_STATUSES: [
  SubscriptionStatus,
  ...SubscriptionStatus[],
] = ["active", "trial", "paused", "cancelled", "expired"];

export const BILLING_FREQUENCIES: [BillingFrequency, ...BillingFrequency[]] = [
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "half_yearly",
  "yearly",
  "custom",
];

export const CUSTOM_INTERVAL_UNITS: [
  CustomIntervalUnit,
  ...CustomIntervalUnit[],
] = ["days", "weeks", "months", "years"];

export const REMINDER_OPTIONS: ReadonlyArray<{
  value: ReminderDaysBefore | null;
  key: string;
  label: string;
}> = [
  { value: null, key: "none", label: "No reminder" },
  { value: 0, key: "0", label: "On billing date (0 days before)" },
  { value: 1, key: "1", label: "1 day before billing date" },
  { value: 3, key: "3", label: "3 days before billing date" },
  { value: 7, key: "7", label: "7 days before billing date" },
];

export type SubscriptionFilterTab =
  | "active_and_trial"
  | "active"
  | "trial"
  | "paused"
  | "cancelled"
  | "expired"
  | "archived";

export type SubscriptionSortOption =
  | "next_billing_asc"
  | "amount_desc"
  | "monthly_cost_desc"
  | "name_asc"
  | "status_asc";

export const SUBSCRIPTION_PRESET_TEMPLATES = [
  {
    name: "Netflix",
    provider: "Netflix",
    suggestedAmount: "649",
    billingFrequency: "monthly" as BillingFrequency,
    description: "Streaming video subscription",
  },
  {
    name: "Spotify Premium",
    provider: "Spotify",
    suggestedAmount: "119",
    billingFrequency: "monthly" as BillingFrequency,
    description: "Ad-free music streaming plan",
  },
  {
    name: "YouTube Premium",
    provider: "Google",
    suggestedAmount: "149",
    billingFrequency: "monthly" as BillingFrequency,
    description: "YouTube & YouTube Music ad-free membership",
  },
  {
    name: "Amazon Prime",
    provider: "Amazon",
    suggestedAmount: "1499",
    billingFrequency: "yearly" as BillingFrequency,
    description: "Annual Prime delivery & Prime Video membership",
  },
  {
    name: "Mobile Recharge Plan",
    provider: "Telecom Operator",
    suggestedAmount: "799",
    billingFrequency: "custom" as BillingFrequency,
    billingInterval: 28,
    customIntervalUnit: "days" as CustomIntervalUnit,
    description: "Prepaid/postpaid 28-day mobile data & voice plan",
  },
  {
    name: "Broadband / Fiber Internet",
    provider: "ISP",
    suggestedAmount: "999",
    billingFrequency: "monthly" as BillingFrequency,
    description: "Home high-speed fiber broadband plan",
  },
  {
    name: "Cloud Hosting / Storage",
    provider: "Cloud Provider",
    suggestedAmount: "130",
    billingFrequency: "monthly" as BillingFrequency,
    description: "Cloud backup or server hosting subscription",
  },
  {
    name: "Software / SaaS Tool",
    provider: "Software Vendor",
    suggestedAmount: "1650",
    billingFrequency: "monthly" as BillingFrequency,
    description: "Productivity or developer software subscription",
  },
  {
    name: "Gym Membership",
    provider: "Fitness Center",
    suggestedAmount: "4500",
    billingFrequency: "quarterly" as BillingFrequency,
    description: "Quarterly gym and fitness club membership",
  },
  {
    name: "Insurance Premium",
    provider: "Insurance Provider",
    suggestedAmount: "15000",
    billingFrequency: "yearly" as BillingFrequency,
    description: "Annual health or term life insurance policy premium",
  },
] as const;

export function getBillingFrequencyLabel(
  frequency: BillingFrequency,
  interval = 1,
  customUnit?: CustomIntervalUnit | null
): string {
  switch (frequency) {
    case "daily":
      return "Daily";
    case "weekly":
      return "Weekly";
    case "monthly":
      return "Monthly";
    case "quarterly":
      return "Quarterly (Every 3 months)";
    case "half_yearly":
      return "Half-Yearly (Every 6 months)";
    case "yearly":
      return "Yearly";
    case "custom": {
      const unit = customUnit ?? "days";
      if (interval === 1) {
        return `Every 1 ${unit.slice(0, -1)}`;
      }
      return `Every ${interval} ${unit}`;
    }
  }
}

export function getBillingFrequencyShortLabel(
  frequency: BillingFrequency,
  interval = 1,
  customUnit?: CustomIntervalUnit | null
): string {
  switch (frequency) {
    case "daily":
      return "/day";
    case "weekly":
      return "/wk";
    case "monthly":
      return "/mo";
    case "quarterly":
      return "/qtr";
    case "half_yearly":
      return "/6 mo";
    case "yearly":
      return "/yr";
    case "custom":
      return `/${interval} ${customUnit ?? "days"}`;
  }
}

export function getSubscriptionStatusLabel(status: SubscriptionStatus): string {
  switch (status) {
    case "active":
      return "Active";
    case "trial":
      return "Free / Paid Trial";
    case "paused":
      return "Paused";
    case "cancelled":
      return "Cancelled";
    case "expired":
      return "Expired";
  }
}

/**
 * Adds `monthsToAdd` calendar months to (year, month1Based) and clamps the day
 * to `Math.min(anchorDay, daysInTargetMonth)`.
 *
 * This guarantees zero date drift across month-ends and leap years:
 * - Anchor day 31: Jan 31 -> Feb 28 (or Feb 29 in leap year) -> Mar 31 -> Apr 30 -> May 31.
 * - Anchor day 29 on Feb 29 (leap year): 2024-02-29 + 12 months -> 2025-02-28;
 *   2024-02-29 + 48 months -> 2028-02-29.
 */
export function addAnchoredCalendarMonths(
  year: number,
  month1Based: number,
  anchorDay: number,
  monthsToAdd: number
): string {
  const totalMonths = year * 12 + (month1Based - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const maxDayInTargetMonth = getDaysInCalendarMonth(targetYear, targetMonth);
  const clampedDay = Math.min(
    Math.max(1, anchorDay),
    maxDayInTargetMonth
  );

  return `${targetYear}-${String(targetMonth).padStart(2, "0")}-${String(
    clampedDay
  ).padStart(2, "0")}`;
}

/**
 * Adds `daysToAdd` calendar days in UTC without DST drift.
 */
export function addCalendarDays(dateStr: string, daysToAdd: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utcMs =
    Date.UTC(y!, m! - 1, d!) + Math.trunc(daysToAdd) * 86_400_000;
  const dt = new Date(utcMs);
  const rY = dt.getUTCFullYear();
  const rM = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const rD = String(dt.getUTCDate()).padStart(2, "0");
  return `${rY}-${rM}-${rD}`;
}

/**
 * Advances a subscription's billing date by `cycles` (default 1) billing cycles
 * from `currentBillingDate`, preserving `anchorDay` to prevent month-end and
 * leap-year drift.
 */
export function advanceBillingDate(params: {
  currentBillingDate: string;
  billingFrequency: BillingFrequency;
  billingInterval?: number;
  customIntervalUnit?: CustomIntervalUnit | null;
  anchorDay?: number | null;
  cycles?: number;
}): string {
  const {
    currentBillingDate,
    billingFrequency,
    billingInterval = 1,
    customIntervalUnit,
    anchorDay,
    cycles = 1,
  } = params;

  if (!isValidCalendarDate(currentBillingDate) || cycles <= 0) {
    return currentBillingDate;
  }

  const [y, m, d] = currentBillingDate.split("-").map(Number);
  const safeInterval = Math.max(1, Math.trunc(billingInterval));
  const safeCycles = Math.max(1, Math.trunc(cycles));
  const effectiveAnchorDay =
    anchorDay && anchorDay >= 1 && anchorDay <= 31 ? anchorDay : d!;

  switch (billingFrequency) {
    case "daily":
      return addCalendarDays(currentBillingDate, safeCycles);
    case "weekly":
      return addCalendarDays(currentBillingDate, safeCycles * 7);
    case "monthly":
      return addAnchoredCalendarMonths(
        y!,
        m!,
        effectiveAnchorDay,
        safeCycles
      );
    case "quarterly":
      return addAnchoredCalendarMonths(
        y!,
        m!,
        effectiveAnchorDay,
        safeCycles * 3
      );
    case "half_yearly":
      return addAnchoredCalendarMonths(
        y!,
        m!,
        effectiveAnchorDay,
        safeCycles * 6
      );
    case "yearly":
      return addAnchoredCalendarMonths(
        y!,
        m!,
        effectiveAnchorDay,
        safeCycles * 12
      );
    case "custom": {
      const unit = customIntervalUnit ?? "days";
      if (unit === "days") {
        return addCalendarDays(
          currentBillingDate,
          safeCycles * safeInterval
        );
      }
      if (unit === "weeks") {
        return addCalendarDays(
          currentBillingDate,
          safeCycles * safeInterval * 7
        );
      }
      if (unit === "months") {
        return addAnchoredCalendarMonths(
          y!,
          m!,
          effectiveAnchorDay,
          safeCycles * safeInterval
        );
      }
      // years
      return addAnchoredCalendarMonths(
        y!,
        m!,
        effectiveAnchorDay,
        safeCycles * safeInterval * 12
      );
    }
  }
}

/**
 * Computes the next billing date when resuming a paused, cancelled, or expired
 * subscription on `todayDateStr`.
 *
 * Rule:
 * - If `currentNextBillingDate >= todayDateStr`, retain `currentNextBillingDate`.
 * - If `currentNextBillingDate < todayDateStr`, step forward along the subscription's
 *   anchored cadence from `billingStartDate` (preserving `anchorDay`) until reaching
 *   the first cycle date `>= todayDateStr`.
 */
export function computeResumedNextBillingDate(params: {
  billingStartDate: string;
  currentNextBillingDate: string;
  todayDateStr: string;
  billingFrequency: BillingFrequency;
  billingInterval?: number;
  customIntervalUnit?: CustomIntervalUnit | null;
  anchorDay?: number | null;
}): string {
  const {
    billingStartDate,
    currentNextBillingDate,
    todayDateStr,
    billingFrequency,
    billingInterval = 1,
    customIntervalUnit,
    anchorDay,
  } = params;

  if (
    isValidCalendarDate(currentNextBillingDate) &&
    currentNextBillingDate >= todayDateStr
  ) {
    return currentNextBillingDate;
  }

  const baseDate = isValidCalendarDate(billingStartDate)
    ? billingStartDate
    : todayDateStr;

  if (baseDate >= todayDateStr) {
    return baseDate;
  }

  const [bY, bM, bD] = baseDate.split("-").map(Number);
  const effectiveAnchorDay =
    anchorDay && anchorDay >= 1 && anchorDay <= 31 ? anchorDay : bD!;

  // Step forward cycle-by-cycle from baseDate using cycle index `k` directly
  // from baseDate so month-end and leap-year anchor days never drift
  for (let k = 1; k <= 5000; k++) {
    const candidate = advanceBillingDate({
      currentBillingDate: `${bY}-${String(bM).padStart(2, "0")}-${String(
        bD
      ).padStart(2, "0")}`,
      billingFrequency,
      billingInterval,
      customIntervalUnit,
      anchorDay: effectiveAnchorDay,
      cycles: k,
    });
    if (candidate >= todayDateStr) {
      return candidate;
    }
  }

  return todayDateStr;
}

export interface NormalizedRecurringCost {
  monthlyEstimatePaise: number;
  monthlyEstimatePaiseText: string;
  annualEstimatePaise: number;
  annualEstimatePaiseText: string;
}

/**
 * Normalizes any subscription billing frequency into estimated monthly and annual
 * recurring costs using pure BigInt integer-paise arithmetic (half-up rounding).
 *
 * Formulas (paise):
 * - Daily: Annual = amount * 365, Monthly = round(amount * 365 / 12)
 * - Weekly: Annual = amount * 52, Monthly = round(amount * 52 / 12)
 * - Monthly: Monthly = amount, Annual = amount * 12
 * - Quarterly: Monthly = round(amount / 3), Annual = amount * 4
 * - Half-Yearly: Monthly = round(amount / 6), Annual = amount * 2
 * - Yearly: Monthly = round(amount / 12), Annual = amount
 * - Custom (interval N, unit):
 *   * days: Annual = round(amount * 365 / N), Monthly = round(amount * 365 / (12 * N))
 *   * weeks: Annual = round(amount * 52 / N), Monthly = round(amount * 52 / (12 * N))
 *   * months: Monthly = round(amount / N), Annual = round(amount * 12 / N)
 *   * years: Annual = round(amount / N), Monthly = round(amount / (12 * N))
 */
export function computeNormalizedRecurringCosts(params: {
  amountPaise: string | number | bigint;
  billingFrequency: BillingFrequency;
  billingInterval?: number;
  customIntervalUnit?: CustomIntervalUnit | null;
}): NormalizedRecurringCost {
  const rawAmtBig = parsePaiseNumericToBigInt(params.amountPaise);
  const amountBig = rawAmtBig > BigInt(0) ? rawAmtBig : BigInt(0);
  const intervalBig = BigInt(
    Math.max(1, Math.trunc(params.billingInterval ?? 1))
  );

  const divRoundHalfUp = (num: bigint, den: bigint): bigint =>
    (num + den / BigInt(2)) / den;

  let monthlyBig = BigInt(0);
  let annualBig = BigInt(0);

  switch (params.billingFrequency) {
    case "daily":
      annualBig = amountBig * BigInt(365);
      monthlyBig = divRoundHalfUp(annualBig, BigInt(12));
      break;
    case "weekly":
      annualBig = amountBig * BigInt(52);
      monthlyBig = divRoundHalfUp(annualBig, BigInt(12));
      break;
    case "monthly":
      monthlyBig = amountBig;
      annualBig = amountBig * BigInt(12);
      break;
    case "quarterly":
      annualBig = amountBig * BigInt(4);
      monthlyBig = divRoundHalfUp(amountBig, BigInt(3));
      break;
    case "half_yearly":
      annualBig = amountBig * BigInt(2);
      monthlyBig = divRoundHalfUp(amountBig, BigInt(6));
      break;
    case "yearly":
      annualBig = amountBig;
      monthlyBig = divRoundHalfUp(amountBig, BigInt(12));
      break;
    case "custom": {
      const unit = params.customIntervalUnit ?? "days";
      if (unit === "days") {
        annualBig = divRoundHalfUp(amountBig * BigInt(365), intervalBig);
        monthlyBig = divRoundHalfUp(
          amountBig * BigInt(365),
          BigInt(12) * intervalBig
        );
      } else if (unit === "weeks") {
        annualBig = divRoundHalfUp(amountBig * BigInt(52), intervalBig);
        monthlyBig = divRoundHalfUp(
          amountBig * BigInt(52),
          BigInt(12) * intervalBig
        );
      } else if (unit === "months") {
        monthlyBig = divRoundHalfUp(amountBig, intervalBig);
        annualBig = divRoundHalfUp(amountBig * BigInt(12), intervalBig);
      } else {
        // years
        annualBig = divRoundHalfUp(amountBig, intervalBig);
        monthlyBig = divRoundHalfUp(amountBig, BigInt(12) * intervalBig);
      }
      break;
    }
  }

  return {
    monthlyEstimatePaise: Number(monthlyBig),
    monthlyEstimatePaiseText: monthlyBig.toString(),
    annualEstimatePaise: Number(annualBig),
    annualEstimatePaiseText: annualBig.toString(),
  };
}

/**
 * Defines valid subscription lifecycle status transitions.
 */
export function isValidSubscriptionStatusTransition(
  fromStatus: SubscriptionStatus,
  toStatus: SubscriptionStatus
): boolean {
  if (fromStatus === toStatus) return true;

  switch (fromStatus) {
    case "trial":
      return (
        toStatus === "active" ||
        toStatus === "paused" ||
        toStatus === "cancelled" ||
        toStatus === "expired"
      );
    case "active":
      return (
        toStatus === "paused" ||
        toStatus === "cancelled" ||
        toStatus === "expired" ||
        toStatus === "trial"
      );
    case "paused":
      return (
        toStatus === "active" ||
        toStatus === "cancelled" ||
        toStatus === "expired"
      );
    case "cancelled":
      return toStatus === "active";
    case "expired":
      return toStatus === "active";
  }
}

export interface SubscriptionReminderEvaluation {
  generatesFutureBillingEvents: boolean;
  isReminderWindowActive: boolean;
  isPaymentDueToday: boolean;
  isPaymentOverdue: boolean;
  isTrialEndingSoon: boolean;
  isTrialExpiredActionRequired: boolean;
  daysUntilNextBilling: number | null;
  daysUntilTrialEnd: number | null;
  reminderTriggerDate: string | null;
}

/**
 * Evaluates upcoming billing and reminder status for a subscription.
 *
 * Rules:
 * - Paused, cancelled, expired, and archived subscriptions NEVER generate
 *   future billing events or upcoming payment reminders.
 * - A subscription is NEVER automatically marked as paid when its billing date
 *   passes; instead it is flagged as `isPaymentOverdue: true` until the user
 *   records/links an expense payment or updates the schedule.
 */
export function evaluateSubscriptionReminder(params: {
  status: SubscriptionStatus;
  isArchived: boolean;
  nextBillingDate: string;
  trialEndDate: string | null;
  reminderDaysBefore: ReminderDaysBefore | null;
  todayDateStr: string;
}): SubscriptionReminderEvaluation {
  const {
    status,
    isArchived,
    nextBillingDate,
    trialEndDate,
    reminderDaysBefore,
    todayDateStr,
  } = params;

  const generatesFutureBillingEvents =
    !isArchived && (status === "active" || status === "trial");

  if (!generatesFutureBillingEvents) {
    return {
      generatesFutureBillingEvents: false,
      isReminderWindowActive: false,
      isPaymentDueToday: false,
      isPaymentOverdue: false,
      isTrialEndingSoon: false,
      isTrialExpiredActionRequired: false,
      daysUntilNextBilling: null,
      daysUntilTrialEnd: null,
      reminderTriggerDate: null,
    };
  }

  const daysUntilNextBilling = computeDaysRemaining(
    nextBillingDate,
    todayDateStr
  );
  const daysUntilTrialEnd =
    status === "trial" && trialEndDate
      ? computeDaysRemaining(trialEndDate, todayDateStr)
      : null;

  const isPaymentDueToday = daysUntilNextBilling === 0;
  const isPaymentOverdue =
    daysUntilNextBilling !== null && daysUntilNextBilling < 0;

  const isTrialEndingSoon =
    status === "trial" &&
    daysUntilTrialEnd !== null &&
    daysUntilTrialEnd >= 0 &&
    daysUntilTrialEnd <= 7;

  const isTrialExpiredActionRequired =
    status === "trial" &&
    daysUntilTrialEnd !== null &&
    daysUntilTrialEnd < 0;

  const reminderTriggerDate =
    reminderDaysBefore !== null && isValidCalendarDate(nextBillingDate)
      ? addCalendarDays(nextBillingDate, -reminderDaysBefore)
      : null;

  const isReminderWindowActive =
    reminderDaysBefore !== null &&
    daysUntilNextBilling !== null &&
    daysUntilNextBilling >= 0 &&
    daysUntilNextBilling <= reminderDaysBefore;

  return {
    generatesFutureBillingEvents: true,
    isReminderWindowActive,
    isPaymentDueToday,
    isPaymentOverdue,
    isTrialEndingSoon,
    isTrialExpiredActionRequired,
    daysUntilNextBilling,
    daysUntilTrialEnd,
    reminderTriggerDate,
  };
}

/**
 * Validates linking an existing expense transaction to a subscription payment.
 */
export function validateSubscriptionPaymentLinkRules(params: {
  subscriptionName: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionIsArchived: boolean;
  subscriptionAmountPaise: string | number | bigint;
  transaction: {
    id: string;
    type: "income" | "expense";
    amountPaise: string | number | bigint;
    isAlreadyLinked: boolean;
  };
}):
  | { valid: true }
  | { valid: false; error: string; field?: "transactionId" | "amount" } {
  const {
    subscriptionName,
    subscriptionStatus,
    subscriptionIsArchived,
    subscriptionAmountPaise,
    transaction,
  } = params;

  if (subscriptionIsArchived) {
    return {
      valid: false,
      error: `Cannot record a payment for archived subscription "${subscriptionName}". Restore the subscription first.`,
    };
  }

  if (
    subscriptionStatus === "paused" ||
    subscriptionStatus === "cancelled" ||
    subscriptionStatus === "expired"
  ) {
    return {
      valid: false,
      error: `"${subscriptionName}" is currently ${subscriptionStatus}. Resume or reactivate the subscription before recording a payment.`,
    };
  }

  if (transaction.isAlreadyLinked) {
    return {
      valid: false,
      error:
        "This transaction is already linked to a subscription payment record. Each transaction can only be linked once.",
      field: "transactionId",
    };
  }

  if (transaction.type !== "expense") {
    return {
      valid: false,
      error:
        "Only expense transactions can be linked as subscription payments.",
      field: "transactionId",
    };
  }

  const subAmtBig = parsePaiseNumericToBigInt(subscriptionAmountPaise);
  const txAmtBig = parsePaiseNumericToBigInt(transaction.amountPaise);

  if (txAmtBig !== subAmtBig) {
    return {
      valid: false,
      error:
        "The linked expense transaction amount must match the subscription payment amount (1:1 payment match).",
      field: "transactionId",
    };
  }

  return { valid: true };
}

export const subscriptionNameSchema = z
  .string()
  .trim()
  .min(1, "Subscription name is required.")
  .max(100, "Subscription name must be 100 characters or fewer.");

export const subscriptionProviderSchema = z
  .string()
  .trim()
  .max(100, "Provider / merchant must be 100 characters or fewer.")
  .optional()
  .nullable();

export const subscriptionDescriptionSchema = z
  .string()
  .trim()
  .max(500, "Description / notes must be 500 characters or fewer.")
  .optional()
  .nullable();

const optionalUuidSchema = z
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
    "Invalid identifier selected."
  );

const optionalCalendarDateSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine(
    (val) => !val || val === "" || isValidCalendarDate(val),
    "Please enter a valid date (YYYY-MM-DD)."
  );

export const subscriptionFormBaseSchema = z
  .object({
    name: subscriptionNameSchema,
    provider: subscriptionProviderSchema,
    categoryId: optionalUuidSchema,
    accountId: optionalUuidSchema,
    description: subscriptionDescriptionSchema,
    amount: z.string().trim().min(1, "Recurring amount is required."),
    billingFrequency: z.enum(BILLING_FREQUENCIES),
    billingInterval: z.coerce
      .number()
      .int()
      .min(1, "Billing interval must be at least 1.")
      .max(365, "Billing interval cannot exceed 365.")
      .default(1),
    customIntervalUnit: z
      .enum(CUSTOM_INTERVAL_UNITS)
      .optional()
      .nullable(),
    billingStartDate: z
      .string()
      .trim()
      .refine(
        isValidCalendarDate,
        "Please select a valid billing start date (YYYY-MM-DD)."
      ),
    nextBillingDate: z
      .string()
      .trim()
      .refine(
        isValidCalendarDate,
        "Please select a valid next billing date (YYYY-MM-DD)."
      ),
    trialStartDate: optionalCalendarDateSchema,
    trialEndDate: optionalCalendarDateSchema,
    reminderDaysBefore: z
      .union([
        z.literal("none"),
        z.literal("0"),
        z.literal("1"),
        z.literal("3"),
        z.literal("7"),
      ])
      .default("3"),
    status: z.enum(SUBSCRIPTION_STATUSES).default("active"),
  })
  .superRefine((data, ctx) => {
    if (data.nextBillingDate < data.billingStartDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["nextBillingDate"],
        message:
          "Next billing date cannot be earlier than the billing start date.",
      });
    }

    if (
      data.billingFrequency === "custom" &&
      !data.customIntervalUnit
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customIntervalUnit"],
        message: "Please select a custom interval unit (days, weeks, months, or years).",
      });
    }

    if (data.status === "trial" && (!data.trialEndDate || data.trialEndDate === "")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["trialEndDate"],
        message: "Trial end date is required when subscription status is Trial.",
      });
    }

    if (
      data.trialStartDate &&
      data.trialStartDate !== "" &&
      (!data.trialEndDate || data.trialEndDate === "")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["trialEndDate"],
        message: "Please provide a trial end date when a trial start date is set.",
      });
    }

    if (
      data.trialStartDate &&
      data.trialStartDate !== "" &&
      data.trialEndDate &&
      data.trialEndDate !== "" &&
      data.trialEndDate < data.trialStartDate
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["trialEndDate"],
        message: "Trial end date cannot be earlier than the trial start date.",
      });
    }
  });

export const createSubscriptionSchema = subscriptionFormBaseSchema;

export const updateSubscriptionSchema = subscriptionFormBaseSchema.and(
  z.object({
    subscriptionId: z.string().uuid("Invalid subscription identifier."),
  })
);

export const recordSubscriptionPaymentSchema = z
  .object({
    subscriptionId: z.string().uuid("Invalid subscription identifier."),
    paymentMode: z.enum(["link_existing", "create_new"]),
    existingTransactionId: optionalUuidSchema,
    accountId: optionalUuidSchema,
    categoryId: optionalUuidSchema,
    paidDate: z
      .string()
      .trim()
      .refine(isValidCalendarDate, "Please select a valid payment date."),
    billingPeriodDate: z
      .string()
      .trim()
      .refine(isValidCalendarDate, "Please select a valid billing period date."),
    note: z
      .string()
      .trim()
      .max(500, "Note must be 500 characters or fewer.")
      .optional()
      .nullable(),
    advanceNextBillingDate: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (
      data.paymentMode === "link_existing" &&
      (!data.existingTransactionId ||
        data.existingTransactionId === "" ||
        data.existingTransactionId === "none")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["existingTransactionId"],
        message: "Please select an existing expense transaction to link.",
      });
    }

    if (
      data.paymentMode === "create_new" &&
      (!data.accountId || data.accountId === "" || data.accountId === "none")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["accountId"],
        message:
          "Please select the active account from which this payment was paid.",
      });
    }
  });

export const subscriptionIdSchema = z.object({
  subscriptionId: z.string().uuid("Invalid subscription identifier."),
});

export interface SubscriptionActionState {
  status: "idle" | "success" | "error";
  message?: string;
  subscriptionId?: string;
  paymentId?: string;
  fieldErrors?: {
    name?: string[];
    provider?: string[];
    categoryId?: string[];
    accountId?: string[];
    description?: string[];
    amount?: string[];
    billingFrequency?: string[];
    billingInterval?: string[];
    customIntervalUnit?: string[];
    billingStartDate?: string[];
    nextBillingDate?: string[];
    trialStartDate?: string[];
    trialEndDate?: string[];
    reminderDaysBefore?: string[];
    status?: string[];
    existingTransactionId?: string[];
    paidDate?: string[];
    billingPeriodDate?: string[];
    note?: string[];
  };
}
