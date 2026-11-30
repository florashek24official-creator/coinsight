import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CalendarSync,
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

export function SubscriptionsWidget({
  overview,
  upcomingSubscriptions,
  hasManageSubscriptionsPriority = false,
}: SubscriptionsWidgetProps) {
  const hasActiveOrTrial =
    overview.activeSubscriptionsCount + overview.trialSubscriptionsCount > 0;

  return (
    <section
      id="subscriptions"
      aria-label="Subscriptions overview"
      className="glass-card relative overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/45 to-transparent"
      />

      {/* Section Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <CalendarSync className="size-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-base font-semibold tracking-tight text-foreground sm:text-lg">
                Recurring Subscriptions
              </h2>
              {hasManageSubscriptionsPriority && (
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                  <Sparkles className="size-2.5" />
                  <span>Priority Focus</span>
                </span>
              )}
              {(overview.activeReminderAlertsCount > 0 ||
                overview.overduePaymentsCount > 0) && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                    overview.overduePaymentsCount > 0
                      ? "border-rose-500/35 bg-rose-500/10 text-rose-500"
                      : "border-amber-500/35 bg-amber-500/10 text-amber-500"
                  )}
                >
                  {overview.overduePaymentsCount > 0 ? (
                    <>
                      <AlertTriangle className="size-2.5" />
                      <span>{overview.overduePaymentsCount} Overdue</span>
                    </>
                  ) : (
                    <>
                      <Bell className="size-2.5" />
                      <span>
                        {overview.activeReminderAlertsCount} Due Soon
                      </span>
                    </>
                  )}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Normalized monthly recurring commitments and upcoming renewal schedule.
            </p>
          </div>
        </div>

        <Link
          href="/subscriptions"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary transition-colors hover:text-primary/80"
        >
          <span>
            {hasActiveOrTrial
              ? "Manage Subscriptions"
              : "Track Subscriptions"}
          </span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {!hasActiveOrTrial ? (
        <div className="mt-5 flex flex-col items-center justify-between gap-4 rounded-xl border border-dashed border-border/70 bg-background/35 p-6 text-center sm:flex-row sm:text-left">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              No active subscriptions tracked yet
            </p>
            <p className="text-xs text-muted-foreground">
              Add your streaming services, internet bills, software plans, or annual memberships to monitor upcoming renewal dates and normalized monthly costs.
            </p>
          </div>
          <Link
            href="/subscriptions"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Plus className="size-3.5" />
            <span>Add Subscription</span>
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left Column: Normalized Cost Summary */}
          <div className="flex flex-col justify-between rounded-xl border border-border/60 bg-background/45 p-4 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Monthly Recurring Cost (Est.)
                </span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  {overview.activeSubscriptionsCount} Active
                </span>
              </div>

              <p className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {formatPaiseToRupees(
                  overview.totalMonthlyRecurringCostPaiseText
                )}
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  /mo
                </span>
              </p>

              <p className="text-[11px] text-muted-foreground">
                Normalized estimate across active recurring subscriptions.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-border/50 pt-3 text-xs">
              <div>
                <p className="text-[11px] text-muted-foreground">
                  Annual Cost (Est.)
                </p>
                <p className="mt-0.5 font-mono font-semibold text-foreground tabular-nums">
                  {formatPaiseToRupees(
                    overview.estimatedAnnualRecurringCostPaiseText
                  )}
                  /yr
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-muted-foreground">
                  Due Next 30 Days
                </p>
                <p className="mt-0.5 font-mono font-semibold text-primary tabular-nums">
                  {formatPaiseToRupees(overview.upcoming30DaysTotalPaiseText)}{" "}
                  <span className="text-[10px] font-normal text-muted-foreground">
                    ({overview.upcoming30DaysCount})
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
              <span>
                Free trials:{" "}
                <strong className="font-mono text-foreground">
                  {overview.trialSubscriptionsCount}
                </strong>
              </span>
              {overview.trialMonthlyProjectedPaise > 0 && (
                <span>
                  Post-trial:+
                  <strong className="font-mono text-amber-500">
                    {formatPaiseToRupees(
                      overview.trialMonthlyProjectedPaiseText
                    )}
                    /mo
                  </strong>
                </span>
              )}
            </div>
          </div>

          {/* Right 2 Columns: Upcoming Subscription Payments */}
          <div className="space-y-3 lg:col-span-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                Upcoming Subscription Renewals
              </span>
              <span className="text-muted-foreground">
                Next {upcomingSubscriptions.length} scheduled
              </span>
            </div>

            {upcomingSubscriptions.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-border/60 bg-background/40 p-6 text-center text-xs text-muted-foreground">
                No renewals scheduled in the next 30 days.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {upcomingSubscriptions.map((sub) => {
                  const formattedNext = new Date(
                    `${sub.nextBillingDate}T00:00:00Z`
                  ).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "UTC",
                  });

                  return (
                    <Link
                      key={sub.id}
                      href={`/subscriptions/${sub.id}`}
                      className="group flex flex-col justify-between rounded-xl border border-border/60 bg-background/45 p-3.5 transition-all hover:border-primary/40 hover:bg-background/80 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-white shadow-2xs"
                            style={{
                              backgroundColor:
                                sub.category?.color || "#8B5CF6",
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
                            <p className="truncate text-xs font-semibold text-foreground group-hover:text-primary">
                              {sub.name}
                            </p>
                            <p className="truncate text-[10px] text-muted-foreground">
                              {sub.frequencyLabel}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between">
                          <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                            {formatPaiseToRupees(sub.amountPaiseText)}
                          </span>
                          <SubscriptionStatusBadge
                            status={sub.status}
                            reminderEval={sub.reminderEval}
                            size="sm"
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="size-3 text-primary" />
                            {formattedNext}
                          </span>
                          {sub.reminderEval.daysUntilNextBilling !== null && (
                            <span
                              className={cn(
                                "font-mono text-[10px]",
                                sub.reminderEval.daysUntilNextBilling < 0
                                  ? "font-semibold text-rose-500"
                                  : sub.reminderEval.daysUntilNextBilling <= 3
                                    ? "font-semibold text-amber-500"
                                    : "text-muted-foreground"
                              )}
                            >
                              {sub.reminderEval.daysUntilNextBilling < 0
                                ? `${Math.abs(
                                    sub.reminderEval.daysUntilNextBilling
                                  )}d overdue`
                                : sub.reminderEval.daysUntilNextBilling === 0
                                  ? "Due today"
                                  : `in ${sub.reminderEval.daysUntilNextBilling}d`}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
