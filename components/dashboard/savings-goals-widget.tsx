import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  PiggyBank,
  Plus,
  Sparkles,
} from "lucide-react";
import { CategoryIcon } from "@/components/categories/category-icon";
import { SavingsGoalProgressBar } from "@/components/savings-goals/savings-goal-progress-bar";
import { SavingsGoalStatusBadge } from "@/components/savings-goals/savings-goal-status-badge";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type {
  SavingsGoalsOverviewMetrics,
  SavingsGoalWithMetrics,
} from "@/lib/savings-goals/actions";

interface SavingsGoalsWidgetProps {
  overview: SavingsGoalsOverviewMetrics;
  topActiveGoals: SavingsGoalWithMetrics[];
  hasBuildSavingsPriority?: boolean;
}

export function SavingsGoalsWidget({
  overview,
  topActiveGoals,
  hasBuildSavingsPriority = false,
}: SavingsGoalsWidgetProps) {
  const hasActiveGoals = overview.activeGoalsCount > 0;

  return (
    <section
      id="savings-goals"
      aria-label="Savings goals overview"
      className="glass-card relative overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-teal-500/45 to-transparent"
      />

      {/* Section Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-xl border border-teal-500/25 bg-teal-500/10 text-teal-500">
            <PiggyBank className="size-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-base font-semibold tracking-tight text-foreground sm:text-lg">
                Savings Goals
              </h2>
              {hasBuildSavingsPriority && (
                <span className="inline-flex items-center gap-1 rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] font-medium text-teal-600 dark:text-teal-400">
                  <Sparkles className="size-2.5" />
                  <span>Priority Focus</span>
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Track progress toward your active financial targets and earmarked reserves.
            </p>
          </div>
        </div>

        <Link
          href="/savings-goals"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary transition-colors hover:text-primary/80"
        >
          <span>
            {hasActiveGoals ? "Manage Savings Goals" : "Set Up Savings Goals"}
          </span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {!hasActiveGoals ? (
        <div className="mt-5 flex flex-col items-center justify-between gap-4 rounded-xl border border-dashed border-border/70 bg-background/35 p-6 text-center sm:flex-row sm:text-left">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              No active savings goals yet
            </p>
            <p className="text-xs text-muted-foreground">
              Create a goal for your Emergency Fund, Travel, Vehicle, or custom milestone and track contributions without affecting your account balances.
            </p>
          </div>
          <Link
            href="/savings-goals"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Plus className="size-3.5" />
            <span>Create Goal</span>
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left Column: Active Summary Totals */}
          <div className="flex flex-col justify-between rounded-xl border border-border/60 bg-background/45 p-4 space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Overall Active Progress
                </span>
                <span className="rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-teal-600 dark:text-teal-400">
                  {overview.activeGoalsCount} Active{" "}
                  {overview.activeGoalsCount === 1 ? "Goal" : "Goals"}
                </span>
              </div>

              <div className="flex items-baseline justify-between">
                <p className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {overview.overallProgressPercentage.toFixed(1)}%
                </p>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {formatPaiseToRupees(overview.totalSavedAmountPaise)} /{" "}
                  {formatPaiseToRupees(overview.combinedTargetAmountPaise)}
                </span>
              </div>

              <SavingsGoalProgressBar
                percentage={overview.overallProgressPercentage}
                progressBarPercent={overview.overallProgressBarPercent}
                color="#14B8A6"
                size="md"
                ariaLabel="Dashboard overall active savings goals progress"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-border/50 pt-3 text-xs">
              <div>
                <p className="text-[11px] text-muted-foreground">Total Saved</p>
                <p className="mt-0.5 font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatPaiseToRupees(overview.totalSavedAmountPaise)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Target</p>
                <p className="mt-0.5 font-mono font-semibold text-foreground tabular-nums">
                  {formatPaiseToRupees(overview.combinedTargetAmountPaise)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-muted-foreground">Remaining</p>
                <p className="mt-0.5 font-mono font-semibold text-foreground tabular-nums">
                  {formatPaiseToRupees(overview.totalRemainingAmountPaise)}
                </p>
              </div>
            </div>

            {/* Footer Info Pill */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
              <span>
                This month:{" "}
                <strong className="font-mono text-foreground">
                  {overview.currentMonthNetSavedPaise >= 0 ? "+" : ""}
                  {formatPaiseToRupees(overview.currentMonthNetSavedPaise)}
                </strong>
              </span>
              {overview.completedGoalsCount > 0 && (
                <span className="inline-flex items-center gap-1 text-primary font-medium">
                  <CheckCircle2 className="size-3" />
                  {overview.completedGoalsCount} completed
                </span>
              )}
            </div>
          </div>

          {/* Right 2 Columns: Top 3 Active Goals */}
          <div className="space-y-3 lg:col-span-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                Top Active Savings Goals
              </span>
              <span className="text-muted-foreground">
                Showing top {topActiveGoals.length} of{" "}
                {overview.activeGoalsCount} active
              </span>
            </div>

            <div className="space-y-3">
              {topActiveGoals.map((goal) => (
                <Link
                  key={goal.id}
                  href={`/savings-goals/${goal.id}`}
                  className="block rounded-xl border border-border/60 bg-background/40 px-3.5 py-2.5 space-y-1.5 transition-colors hover:border-primary/35 hover:bg-background/70"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="flex size-5 shrink-0 items-center justify-center rounded-md text-white"
                        style={{ backgroundColor: goal.color || "#14B8A6" }}
                      >
                        <CategoryIcon
                          iconName={goal.icon}
                          className="size-3"
                        />
                      </span>
                      <span className="truncate font-medium text-foreground">
                        {goal.name}
                      </span>
                      <SavingsGoalStatusBadge
                        status={goal.status}
                        isTargetReached={goal.isTargetReached}
                        size="sm"
                      />
                    </div>

                    <div className="shrink-0 font-mono text-xs tabular-nums">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatPaiseToRupees(goal.savedAmountPaise)}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}
                        / {formatPaiseToRupees(goal.targetAmountPaise)} (
                        {goal.progressPercentage.toFixed(1)}%)
                      </span>
                    </div>
                  </div>

                  <SavingsGoalProgressBar
                    percentage={goal.progressPercentage}
                    progressBarPercent={goal.progressBarPercent}
                    status={goal.status}
                    color={goal.color}
                    size="sm"
                    ariaLabel={`${goal.name} savings progress`}
                  />

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      Remaining:{" "}
                      <strong className="font-mono text-foreground">
                        {formatPaiseToRupees(goal.remainingAmountPaise)}
                      </strong>
                    </span>
                    {goal.targetDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-2.5" />
                        Target: {goal.targetDate}
                        {goal.daysRemaining !== null &&
                          goal.daysRemaining >= 0 &&
                          ` (${goal.daysRemaining}d left)`}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
