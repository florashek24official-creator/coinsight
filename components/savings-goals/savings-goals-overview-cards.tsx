import { SavingsGoalProgressBar } from "@/components/savings-goals/savings-goal-progress-bar";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { SavingsGoalsOverviewMetrics } from "@/lib/savings-goals/actions";

interface SavingsGoalsOverviewCardsProps {
  overview: SavingsGoalsOverviewMetrics;
}

export function SavingsGoalsOverviewCards({
  overview,
}: SavingsGoalsOverviewCardsProps) {
  return (
    <section aria-label="Savings goals overview">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Total Saved */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">Total Saved</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatPaiseToRupees(overview.totalSavedAmountPaise)}
          </p>
          <div className="mt-3 space-y-1.5">
            <SavingsGoalProgressBar
              percentage={overview.overallProgressPercentage}
              progressBarPercent={overview.overallProgressBarPercent}
              color="#14B8A6"
              size="sm"
              ariaLabel="Overall savings progress"
            />
            <p className="text-[11px] text-muted-foreground">
              <span className="font-mono font-semibold text-foreground">
                {overview.overallProgressPercentage.toFixed(0)}%
              </span>{" "}
              of target reached
            </p>
          </div>
        </div>

        {/* 2. Combined Target */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">Combined Target</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {formatPaiseToRupees(overview.combinedTargetAmountPaise)}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Across {overview.activeGoalsCount} active{" "}
            {overview.activeGoalsCount === 1 ? "goal" : "goals"}
          </p>
        </div>

        {/* 3. Remaining to Save */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">Remaining</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {formatPaiseToRupees(overview.totalRemainingAmountPaise)}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Needed to reach all active targets
          </p>
        </div>

        {/* 4. This Month & Status */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">This Month</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {overview.currentMonthNetSavedPaise >= 0 ? "+" : ""}
            {formatPaiseToRupees(overview.currentMonthNetSavedPaise)}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            {overview.completedGoalsCount} completed • {overview.pausedGoalsCount} paused
          </p>
        </div>
      </div>
    </section>
  );
}
