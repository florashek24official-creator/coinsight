import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  PieChart,
  Plus,
} from "lucide-react";
import { CategoryIcon } from "@/components/categories/category-icon";
import { BudgetProgressBar } from "@/components/budgets/budget-progress-bar";
import { BudgetStatusBadge } from "@/components/budgets/budget-status-badge";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type {
  BudgetOverviewMetrics,
  BudgetWithSpending,
} from "@/lib/budgets/actions";
import { cn } from "@/lib/utils";

interface BudgetSummaryWidgetProps {
  overview: BudgetOverviewMetrics;
  topBudgets: BudgetWithSpending[];
}

export function BudgetSummaryWidget({
  overview,
  topBudgets,
}: BudgetSummaryWidgetProps) {
  const hasBudgets = overview.totalBudgetsCount > 0;
  const isOverBudget = overview.remainingBudgetPaise < 0;

  return (
    <section
      id="budgets"
      aria-label="Monthly budget overview"
      className="glass-card relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary/50 via-transparent to-transparent"
      />

      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <PieChart className="size-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
                {overview.monthLabel} Budgets
              </h2>
              <p className="text-xs text-muted-foreground">
                Monthly spending limits by category
              </p>
            </div>
          </div>

          <Link
            href="/budgets"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border/70 bg-background/60 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <span>{hasBudgets ? "Manage" : "Set Up"}</span>
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>

        {!hasBudgets ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/70 bg-background/35 p-6 text-center">
            <p className="text-sm font-semibold text-foreground">
              No budgets set for {overview.monthLabel}
            </p>
            <p className="text-xs text-muted-foreground">
              Set monthly limits on categories like Food or Shopping to spot overspending early.
            </p>
            <Link
              href="/budgets"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <Plus className="size-3.5" />
              <span>Create Budget</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Compact Summary Box */}
            <div className="rounded-xl border border-border/60 bg-background/45 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-xl font-bold text-foreground tabular-nums">
                    {overview.overallUtilizationPercentage.toFixed(0)}%
                  </span>
                  <span className="text-xs text-muted-foreground">used</span>
                </div>
                <BudgetStatusBadge status={overview.overallStatus} size="sm" />
              </div>

              <BudgetProgressBar
                percentage={overview.overallUtilizationPercentage}
                progressBarPercent={overview.overallProgressBarPercent}
                status={overview.overallStatus}
                size="md"
                ariaLabel="Dashboard overall monthly budget utilization"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-muted-foreground">
                <span className="font-mono tabular-nums">
                  {formatPaiseToRupees(overview.totalSpentPaise)} of{" "}
                  {formatPaiseToRupees(overview.totalBudgetPaise)}
                </span>
                <span
                  className={cn(
                    "font-mono font-semibold tabular-nums",
                    isOverBudget
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  )}
                >
                  {isOverBudget ? "Over by " : "Left: "}
                  {formatPaiseToRupees(Math.abs(overview.remainingBudgetPaise))}
                </span>
              </div>
            </div>

            {/* Top Categories */}
            <div className="space-y-2.5">
              {topBudgets.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-border/60 bg-background/40 px-3 py-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="flex size-5 shrink-0 items-center justify-center rounded-md text-white"
                        style={{ backgroundColor: b.categoryColor || "#6366F1" }}
                      >
                        <CategoryIcon
                          iconName={b.categoryIcon}
                          className="size-3"
                        />
                      </span>
                      <span className="truncate font-medium text-foreground">
                        {b.categoryName}
                      </span>
                    </div>

                    <span className="shrink-0 font-mono text-xs tabular-nums">
                      <span className="font-semibold text-foreground">
                        {formatPaiseToRupees(b.spentPaise)}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}
                        / {formatPaiseToRupees(b.allocatedPaise)}
                      </span>
                    </span>
                  </div>

                  <BudgetProgressBar
                    percentage={b.utilizationPercentage}
                    progressBarPercent={b.progressBarPercent}
                    status={b.status}
                    size="sm"
                    ariaLabel={`${b.categoryName} budget utilization`}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {hasBudgets && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3 text-[11px]">
          {overview.overBudgetCount > 0 ? (
            <span className="inline-flex items-center gap-1 font-medium text-rose-500">
              <Flame className="size-3" />
              {overview.overBudgetCount} over limit
            </span>
          ) : overview.approachingLimitCount > 0 ? (
            <span className="inline-flex items-center gap-1 font-medium text-amber-500">
              <AlertTriangle className="size-3" />
              {overview.approachingLimitCount} nearing limit
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-500">
              <CheckCircle2 className="size-3" />
              All {overview.totalBudgetsCount} budgets on track
            </span>
          )}
          <Link
            href="/budgets"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            <span>All budgets</span>
            <ArrowRight className="size-3" />
          </Link>
        </div>
      )}
    </section>
  );
}
