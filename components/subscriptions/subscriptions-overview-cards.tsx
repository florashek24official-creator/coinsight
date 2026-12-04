import { formatPaiseToRupees } from "@/lib/finance/money";
import type { SubscriptionsOverviewMetrics } from "@/lib/subscriptions/actions";
import { cn } from "@/lib/utils";

interface SubscriptionsOverviewCardsProps {
  overview: SubscriptionsOverviewMetrics;
}

export function SubscriptionsOverviewCards({
  overview,
}: SubscriptionsOverviewCardsProps) {
  const alertCount =
    overview.activeReminderAlertsCount + overview.overduePaymentsCount;

  return (
    <section aria-label="Subscriptions overview">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Monthly Recurring */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Monthly Recurring
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {formatPaiseToRupees(overview.totalMonthlyRecurringCostPaiseText)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              /mo
            </span>
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            {overview.activeSubscriptionsCount} active
            {overview.trialSubscriptionsCount > 0
              ? ` • ${overview.trialSubscriptionsCount} trial`
              : ""}
            {overview.pausedSubscriptionsCount > 0
              ? ` • ${overview.pausedSubscriptionsCount} paused`
              : ""}
          </p>
        </div>

        {/* 2. Due Next 30 Days */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Due Next 30 Days
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-primary tabular-nums">
            {formatPaiseToRupees(overview.upcoming30DaysTotalPaiseText)}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Across {overview.upcoming30DaysCount}{" "}
            {overview.upcoming30DaysCount === 1 ? "renewal" : "renewals"}
          </p>
        </div>

        {/* 3. Annual Projection */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Annual Projection
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {formatPaiseToRupees(
              overview.estimatedAnnualRecurringCostPaiseText
            )}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              /yr
            </span>
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            12-month normalized estimate
          </p>
        </div>

        {/* 4. Due Alerts */}
        <div
          className={cn(
            "glass-card rounded-2xl p-4 sm:p-5",
            overview.overduePaymentsCount > 0
              ? "border-rose-500/35"
              : alertCount > 0
                ? "border-amber-500/35"
                : ""
          )}
        >
          <p className="text-xs font-medium text-muted-foreground">
            Due Alerts
          </p>
          <p
            className={cn(
              "mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums",
              overview.overduePaymentsCount > 0
                ? "text-rose-600 dark:text-rose-400"
                : alertCount > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400"
            )}
          >
            {alertCount}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            {overview.overduePaymentsCount > 0
              ? `${overview.overduePaymentsCount} overdue • ${overview.activeReminderAlertsCount} due soon`
              : overview.activeReminderAlertsCount > 0
                ? `${overview.activeReminderAlertsCount} due soon`
                : "No renewals due soon"}
          </p>
        </div>
      </div>
    </section>
  );
}
