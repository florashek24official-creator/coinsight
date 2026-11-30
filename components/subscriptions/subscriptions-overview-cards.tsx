import {
  Bell,
  CalendarClock,
  CalendarSync,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { SubscriptionsOverviewMetrics } from "@/lib/subscriptions/actions";

interface SubscriptionsOverviewCardsProps {
  overview: SubscriptionsOverviewMetrics;
}

export function SubscriptionsOverviewCards({
  overview,
}: SubscriptionsOverviewCardsProps) {
  return (
    <section aria-label="Subscriptions overview" className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {/* Card 1: Total Active Subscriptions */}
        <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Active Subscriptions
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <CalendarSync className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {overview.activeSubscriptionsCount}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            {overview.trialSubscriptionsCount > 0 && (
              <span className="text-sky-500 font-medium">
                +{overview.trialSubscriptionsCount} in trial
              </span>
            )}
            {overview.pausedSubscriptionsCount > 0 && (
              <span className="text-amber-500">
                {overview.pausedSubscriptionsCount} paused
              </span>
            )}
            {overview.trialSubscriptionsCount === 0 &&
              overview.pausedSubscriptionsCount === 0 && (
                <span>Paused & cancelled excluded</span>
              )}
          </div>
        </div>

        {/* Card 2: Total Monthly Recurring Cost (Estimated) */}
        <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Est. Monthly Recurring
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-500">
              <TrendingUp className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {formatPaiseToRupees(overview.totalMonthlyRecurringCostPaiseText)}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Normalized monthly estimate (not actual spend)
          </p>
        </div>

        {/* Card 3: Estimated Annual Recurring Cost */}
        <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Est. Annual Commitment
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {formatPaiseToRupees(overview.estimatedAnnualRecurringCostPaiseText)}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            12-month normalized projection across active plans
          </p>
        </div>

        {/* Card 4: Upcoming 30-Day Billing */}
        <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Due Next 30 Days
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-500">
              <CalendarClock className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {formatPaiseToRupees(overview.upcoming30DaysTotalPaiseText)}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Across {overview.upcoming30DaysCount} scheduled{" "}
            {overview.upcoming30DaysCount === 1 ? "renewal" : "renewals"}
          </p>
        </div>

        {/* Card 5: Reminders & Action Items */}
        <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Reminders & Due Alerts
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-500">
              <Bell className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {overview.activeReminderAlertsCount + overview.overduePaymentsCount}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {overview.overduePaymentsCount > 0
              ? `${overview.overduePaymentsCount} payment due • ${overview.activeReminderAlertsCount} upcoming`
              : overview.activeReminderAlertsCount > 0
                ? `${overview.activeReminderAlertsCount} within reminder window`
                : "No immediate renewals due"}
          </p>
        </div>
      </div>
    </section>
  );
}
