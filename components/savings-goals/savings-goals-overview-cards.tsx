import {
  CheckCircle2,
  Coins,
  PauseCircle,
  PiggyBank,
  ShieldCheck,
  Target,
  TrendingUp,
} from "lucide-react";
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
    <section aria-label="Savings goals overview" className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {/* Card 1: Total Active Goals */}
        <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Active Goals
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-teal-500/25 bg-teal-500/10 text-teal-500">
              <PiggyBank className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {overview.activeGoalsCount}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            {overview.completedGoalsCount > 0 && (
              <span className="inline-flex items-center gap-1 text-primary">
                <CheckCircle2 className="size-3" />
                {overview.completedGoalsCount} completed
              </span>
            )}
            {overview.pausedGoalsCount > 0 && (
              <span className="inline-flex items-center gap-1 text-amber-500">
                <PauseCircle className="size-3" />
                {overview.pausedGoalsCount} paused
              </span>
            )}
            {overview.completedGoalsCount === 0 &&
              overview.pausedGoalsCount === 0 && (
                <span>Paused & archived goals excluded</span>
              )}
          </div>
        </div>

        {/* Card 2: Combined Target Amount (Active Goals) */}
        <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Combined Target
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <Target className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {formatPaiseToRupees(overview.combinedTargetAmountPaise)}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Target sum across {overview.activeGoalsCount} active{" "}
            {overview.activeGoalsCount === 1 ? "goal" : "goals"}
          </p>
        </div>

        {/* Card 3: Total Saved Amount (Active Goals) */}
        <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Total Saved
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
              <Coins className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums sm:text-2xl">
            {formatPaiseToRupees(overview.totalSavedAmountPaise)}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {overview.currentMonthNetSavedPaise > 0
              ? `+${formatPaiseToRupees(overview.currentMonthNetSavedPaise)} net added this month`
              : "Active goal contributions minus withdrawals"}
          </p>
        </div>

        {/* Card 4: Total Remaining Amount (Active Goals) */}
        <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Total Remaining
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-500">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {formatPaiseToRupees(overview.totalRemainingAmountPaise)}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {overview.totalRemainingAmountPaise === 0 &&
            overview.activeGoalsCount > 0
              ? "All active targets reached!"
              : "Remaining to reach all active targets"}
          </p>
        </div>

        {/* Card 5: Overall Progress Percentage */}
        <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Overall Progress
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-teal-500/25 bg-teal-500/10 text-teal-500">
              <TrendingUp className="size-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <p className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {overview.overallProgressPercentage.toFixed(1)}%
            </p>
            <span className="text-[10px] font-medium text-muted-foreground">
              Active targets
            </span>
          </div>
          <div className="mt-2.5">
            <SavingsGoalProgressBar
              percentage={overview.overallProgressPercentage}
              progressBarPercent={overview.overallProgressBarPercent}
              color="#14B8A6"
              size="md"
              ariaLabel="Overall active savings goals progress"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
