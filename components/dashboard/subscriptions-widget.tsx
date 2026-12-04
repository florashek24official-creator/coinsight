"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CalendarSync,
  CheckCircle2,
  Plus,
  Sparkles,
} from "lucide-react";
import { CategoryIcon } from "@/components/categories/category-icon";
import { SubscriptionStatusBadge } from "@/components/subscriptions/subscription-status-badge";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type {
  SubscriptionsOverviewMetrics,
  SubscriptionWithMetrics,
} from "@/lib/subscriptions/actions";
import { cn } from "@/lib/utils";

interface SubscriptionsWidgetProps {
  overview: SubscriptionsOverviewMetrics;
  upcomingSubscriptions: SubscriptionWithMetrics[];
  hasManageSubscriptionsPriority?: boolean;
}

type PaymentFilter = "all" | "urgent";

export function SubscriptionsWidget({
  overview,
  upcomingSubscriptions,
  hasManageSubscriptionsPriority = false,
}: SubscriptionsWidgetProps) {
  const [filter, setFilter] = useState<PaymentFilter>("all");

  const hasActiveOrTrial =
    overview.activeSubscriptionsCount + overview.trialSubscriptionsCount > 0;

  const urgentItems = useMemo(
    () =>
      upcomingSubscriptions.filter(
        (sub) =>
          sub.reminderEval.daysUntilNextBilling !== null &&
          sub.reminderEval.daysUntilNextBilling <= 7
      ),
    [upcomingSubscriptions]
  );

  const visibleItems =
    filter === "urgent" ? urgentItems : upcomingSubscriptions;

  const hasUrgentAlerts =
    overview.overduePaymentsCount > 0 || overview.activeReminderAlertsCount > 0;

  return (
    <section
      id="subscriptions"
      aria-label="Upcoming payments and subscriptions"
      className={cn(
        "glass-card relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6",
        hasUrgentAlerts && "border-amber-500/30"
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r",
          overview.overduePaymentsCount > 0
            ? "from-rose-500/70 via-amber-500/50 to-transparent"
            : "from-primary/65 via-teal-400/40 to-transparent"
        )}
      />

      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <CalendarSync className="size-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
                  Upcoming Payments
                </h2>
                {hasManageSubscriptionsPriority && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                    <Sparkles className="size-2.5" />
                    Focus
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Bills &amp; renewals due soon
              </p>
            </div>
          </div>

          <Link
            href="/subscriptions"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border/70 bg-background/60 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <span>{hasActiveOrTrial ? "Manage" : "Add"}</span>
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>

        {/* Urgency Banner if Overdue or Due Soon */}
        {hasUrgentAlerts && (
          <div
            className={cn(
              "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs",
              overview.overduePaymentsCount > 0
                ? "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
            )}
          >
            <span className="flex items-center gap-1.5 font-medium">
              {overview.overduePaymentsCount > 0 ? (
                <>
                  <AlertTriangle className="size-3.5 shrink-0" />
                  {overview.overduePaymentsCount} payment
                  {overview.overduePaymentsCount > 1 ? "s" : ""} overdue
                </>
              ) : (
                <>
                  <Bell className="size-3.5 shrink-0" />
                  {overview.activeReminderAlertsCount} payment
                  {overview.activeReminderAlertsCount > 1 ? "s" : ""} due soon
                </>
              )}
            </span>
            <Link
              href="/subscriptions"
              className="text-[11px] font-semibold underline underline-offset-2 hover:opacity-80"
            >
              Review
            </Link>
          </div>
        )}

        {!hasActiveOrTrial ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/70 bg-background/35 p-6 text-center">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CalendarSync className="size-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                No upcoming payments tracked
              </p>
              <p className="text-xs text-muted-foreground">
                Add streaming plans, internet bills, or memberships to get reminded before they renew.
              </p>
            </div>
            <Link
              href="/subscriptions"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <Plus className="size-3.5" />
              <span>Add Payment</span>
            </Link>
          </div>
        ) : (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-border/60 bg-background/50 px-3 py-2.5">
                <p className="text-[11px] text-muted-foreground">
                  Due Next 30 Days
                </p>
                <p className="mt-0.5 font-mono text-base font-bold text-primary tabular-nums">
                  {formatPaiseToRupees(overview.upcoming30DaysTotalPaiseText)}
                  <span className="ml-1 text-[11px] font-normal text-muted-foreground">
                    ({overview.upcoming30DaysCount})
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/50 px-3 py-2.5">
                <p className="text-[11px] text-muted-foreground">
                  Monthly Recurring
                </p>
                <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                  {formatPaiseToRupees(
                    overview.totalMonthlyRecurringCostPaiseText
                  )}
                  <span className="ml-0.5 text-[11px] font-normal text-muted-foreground">
                    /mo
                  </span>
                </p>
              </div>
            </div>

            {/* Interactive Filter Pills */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-border/60 bg-muted/40 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-medium transition-colors",
                    filter === "all"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  All ({upcomingSubscriptions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter("urgent")}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-medium transition-colors",
                    filter === "urgent"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Due in 7d ({urgentItems.length})
                </button>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {overview.activeSubscriptionsCount} active
              </span>
            </div>

            {/* Payment List */}
            {visibleItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-border/60 bg-background/40 p-5 text-center text-xs text-muted-foreground">
                <CheckCircle2 className="size-4 text-emerald-500" />
                <span>
                  {filter === "urgent"
                    ? "Nothing due in the next 7 days."
                    : "No renewals scheduled in the next 30 days."}
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                {visibleItems.slice(0, 4).map((sub) => {
                  const formattedNext = new Date(
                    `${sub.nextBillingDate}T00:00:00Z`
                  ).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  });
                  const days = sub.reminderEval.daysUntilNextBilling;

                  return (
                    <Link
                      key={sub.id}
                      href={`/subscriptions/${sub.id}`}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/45 p-3 transition-all hover:border-primary/40 hover:bg-background/80"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-white shadow-2xs"
                          style={{
                            backgroundColor: sub.category?.color || "#8B5CF6",
                          }}
                        >
                          {sub.category?.icon ? (
                            <CategoryIcon
                              iconName={sub.category.icon}
                              className="size-4"
                            />
                          ) : (
                            <CalendarSync className="size-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-semibold text-foreground group-hover:text-primary">
                              {sub.name}
                            </p>
                            <SubscriptionStatusBadge
                              status={sub.status}
                              reminderEval={sub.reminderEval}
                              size="sm"
                            />
                          </div>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Calendar className="size-3 text-primary" />
                            <span>{formattedNext}</span>
                            <span>•</span>
                            <span className="truncate">{sub.frequencyLabel}</span>
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                          {formatPaiseToRupees(sub.amountPaiseText)}
                        </p>
                        {days !== null && (
                          <p
                            className={cn(
                              "font-mono text-[10px]",
                              days < 0
                                ? "font-semibold text-rose-500"
                                : days <= 3
                                  ? "font-semibold text-amber-500"
                                  : "text-muted-foreground"
                            )}
                          >
                            {days < 0
                              ? `${Math.abs(days)}d overdue`
                              : days === 0
                                ? "Due today"
                                : `in ${days}d`}
                          </p>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {hasActiveOrTrial && (
        <div className="mt-4 flex items-center justify-between border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
          <span>
            Est. annual:{" "}
            <strong className="font-mono text-foreground">
              {formatPaiseToRupees(
                overview.estimatedAnnualRecurringCostPaiseText
              )}
              /yr
            </strong>
          </span>
          <Link
            href="/subscriptions"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            <span>View full schedule</span>
            <ArrowRight className="size-3" />
          </Link>
        </div>
      )}
    </section>
  );
}
