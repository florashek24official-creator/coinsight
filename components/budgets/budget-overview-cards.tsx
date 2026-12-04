"use client";

import { AlertTriangle, Flame } from "lucide-react";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { BudgetProgressBar } from "@/components/budgets/budget-progress-bar";
import { BudgetStatusBadge } from "@/components/budgets/budget-status-badge";
import type { BudgetOverviewMetrics } from "@/lib/budgets/actions";
import { cn } from "@/lib/utils";

interface BudgetOverviewCardsProps {
  overview: BudgetOverviewMetrics;
}

export function BudgetOverviewCards({ overview }: BudgetOverviewCardsProps) {
  const isOverBudget = overview.remainingBudgetPaise < 0;
  const hasBudgets = overview.totalBudgetsCount > 0;

  return (
    <section aria-label="Monthly budget overview" className="space-y-4">
      {/* Compact Alert Bar (only when needed) */}
      {hasBudgets && overview.periodRelation !== "future" && (
        <>
          {overview.overBudgetCount > 0 ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs"
            >
              <span className="flex items-center gap-2 font-medium text-rose-600 dark:text-rose-300">
                <Flame className="size-4 shrink-0 text-rose-500" />
                {overview.overBudgetCount}{" "}
                {overview.overBudgetCount === 1 ? "category is" : "categories are"} over budget
              </span>
              {overview.exceededBudgetPaise > 0 && (
                <span className="font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                  +{formatPaiseToRupees(overview.exceededBudgetPaise)} over
                </span>
              )}
            </div>
          ) : overview.approachingLimitCount > 0 ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-600 dark:text-amber-300"
            >
              <AlertTriangle className="size-4 shrink-0 text-amber-500" />
              <span>
                {overview.approachingLimitCount}{" "}
                {overview.approachingLimitCount === 1 ? "category is" : "categories are"} nearing its limit (80%+)
              </span>
            </div>
          ) : null}
        </>
      )}

      {/* 4-Card High-Hierarchy KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Total Budgeted */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">Total Budgeted</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {formatPaiseToRupees(overview.totalBudgetPaise)}
          </p>
          <div className="mt-3 space-y-1.5">
            <BudgetProgressBar
              percentage={overview.overallUtilizationPercentage}
              progressBarPercent={overview.overallProgressBarPercent}
              status={overview.overallStatus}
              size="sm"
              ariaLabel="Overall budget utilization"
            />
            <p className="text-[11px] text-muted-foreground">
              {overview.totalBudgetsCount}{" "}
              {overview.totalBudgetsCount === 1 ? "category" : "categories"}
            </p>
          </div>
        </div>

        {/* 2. Spent So Far */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">Spent So Far</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {formatPaiseToRupees(overview.totalSpentPaise)}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            <span className="font-mono font-semibold text-foreground">
              {overview.overallUtilizationPercentage.toFixed(0)}%
            </span>{" "}
            of monthly limit used
          </p>
        </div>

        {/* 3. Remaining / Over */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">
            {isOverBudget ? "Over Budget" : "Remaining"}
          </p>
          <p
            className={cn(
              "mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums",
              isOverBudget
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
            )}
          >
            {isOverBudget ? "-" : ""}
            {formatPaiseToRupees(Math.abs(overview.remainingBudgetPaise))}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            {isOverBudget ? "Exceeded total limit" : "Available to spend"}
          </p>
        </div>

        {/* 4. Budget Health */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">Health</p>
            {hasBudgets && <BudgetStatusBadge status={overview.overallStatus} size="sm" />}
          </div>

          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {overview.onTrackCount}
            </span>
            <span className="text-xs text-muted-foreground">
              of {overview.totalBudgetsCount} on track
            </span>
          </div>

          <p className="mt-3 text-[11px] text-muted-foreground">
            {overview.overBudgetCount > 0
              ? `${overview.overBudgetCount} over • ${overview.approachingLimitCount} nearing`
              : overview.approachingLimitCount > 0
                ? `${overview.approachingLimitCount} nearing limit`
                : "All budgets within limit"}
          </p>
        </div>
      </div>
    </section>
  );
}
