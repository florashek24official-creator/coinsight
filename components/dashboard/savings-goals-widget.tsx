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
      className="glass-card relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-teal-500/55 via-transparent to-transparent"
      />

      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-teal-500/25 bg-teal-500/10 text-teal-500">
              <PiggyBank className="size-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
                  Savings Goals
                </h2>
                {hasBuildSavingsPriority && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] font-medium text-teal-600 dark:text-teal-400">
                    <Sparkles className="size-2.5" />
                    Focus
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Progress toward your financial targets
              </p>
            </div>
          </div>

          <Link
            href="/savings-goals"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border/70 bg-background/60 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <span>{hasActiveGoals ? "Manage" : "Set Up"}</span>
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>

        {!hasActiveGoals ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/70 bg-background/35 p-6 text-center">
            <p className="text-sm font-semibold text-foreground">
              No active savings goals yet
            </p>
            <p className="text-xs text-muted-foreground">
              Create a goal for an Emergency Fund, Travel, or big purchase and track your progress.
            </p>
            <Link
              href="/savings-goals"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <Plus className="size-3.5" />
              <span>Create Goal</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Compact Summary Box */}
            <div className="rounded-xl border border-border/60 bg-background/45 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-xl font-bold text-foreground tabular-nums">
                    {overview.overallProgressPercentage.toFixed(0)}%
                  </span>
                  <span className="text-xs text-muted-foreground">saved</span>
                </div>
                <span className="rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-teal-600 dark:text-teal-400">
                  {overview.activeGoalsCount} active
                </span>
              </div>

              <SavingsGoalProgressBar
                percentage={overview.overallProgressPercentage}
                progressBarPercent={overview.overallProgressBarPercent}
                color="#14B8A6"
                size="md"
                ariaLabel="Dashboard overall active savings goals progress"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-muted-foreground">
                <span className="font-mono tabular-nums">
                  {formatPaiseToRupees(overview.totalSavedAmountPaise)} of{" "}
                  {formatPaiseToRupees(overview.combinedTargetAmountPaise)}
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  Left: {formatPaiseToRupees(overview.totalRemainingAmountPaise)}
                </span>
              </div>
            </div>

            {/* Top Active Goals */}
            <div className="space-y-2.5">
              {topActiveGoals.slice(0, 3).map((goal) => (
                <Link
                  key={goal.id}
                  href={`/savings-goals/${goal.id}`}
                  className="block rounded-xl border border-border/60 bg-background/40 px-3 py-2.5 space-y-1.5 transition-colors hover:border-primary/35 hover:bg-background/70"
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

                    <span className="shrink-0 font-mono text-xs tabular-nums">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatPaiseToRupees(goal.savedAmountPaise)}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}
                        / {formatPaiseToRupees(goal.targetAmountPaise)}
                      </span>
                    </span>
                  </div>

                  <SavingsGoalProgressBar
                    percentage={goal.progressPercentage}
                    progressBarPercent={goal.progressBarPercent}
                    status={goal.status}
                    color={goal.color}
                    size="sm"
                    ariaLabel={`${goal.name} savings progress`}
                  />

                  {goal.targetDate && (
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-2.5" />
                        Target: {goal.targetDate}
                      </span>
                      {goal.daysRemaining !== null && goal.daysRemaining >= 0 && (
                        <span>{goal.daysRemaining}d left</span>
                      )}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {hasActiveGoals && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
          <span>
            This month:{" "}
            <strong className="font-mono text-foreground">
              {overview.currentMonthNetSavedPaise >= 0 ? "+" : ""}
              {formatPaiseToRupees(overview.currentMonthNetSavedPaise)}
            </strong>
          </span>
          {overview.completedGoalsCount > 0 ? (
            <span className="inline-flex items-center gap-1 font-medium text-primary">
              <CheckCircle2 className="size-3" />
              {overview.completedGoalsCount} completed
            </span>
          ) : (
            <Link
              href="/savings-goals"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              <span>All goals</span>
              <ArrowRight className="size-3" />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
