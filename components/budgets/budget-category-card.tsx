"use client";

import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/categories/category-icon";
import { BudgetProgressBar } from "@/components/budgets/budget-progress-bar";
import { BudgetStatusBadge } from "@/components/budgets/budget-status-badge";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { BudgetWithSpending } from "@/lib/budgets/actions";
import { cn } from "@/lib/utils";

interface BudgetCategoryCardProps {
  budget: BudgetWithSpending;
  periodRelation: "past" | "current" | "future";
  onEdit: (budget: BudgetWithSpending) => void;
  onDelete: (budget: BudgetWithSpending) => void;
}

export function BudgetCategoryCard({
  budget,
  periodRelation,
  onEdit,
  onDelete,
}: BudgetCategoryCardProps) {
  const colorHex = budget.categoryColor || "#6366F1";
  const isOverBudget = budget.status === "over_budget";
  const isApproaching = budget.status === "approaching_limit";

  return (
    <div
      className={cn(
        "glass-card group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 transition-all duration-200 hover:border-primary/35",
        isOverBudget && "border-rose-500/35",
        isApproaching && "border-amber-500/30"
      )}
    >
      {/* Top Color Accent Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 opacity-85"
        style={{
          backgroundColor: isOverBudget
            ? "#F43F5E"
            : isApproaching
              ? "#F59E0B"
              : colorHex,
        }}
      />

      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white shadow-2xs"
              style={{ backgroundColor: colorHex }}
            >
              <CategoryIcon iconName={budget.categoryIcon} className="size-4" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate font-heading text-sm font-semibold text-foreground">
                {budget.categoryName}
              </h3>
              <p className="text-[11px] text-muted-foreground">
                {periodRelation === "future"
                  ? "Planned"
                  : `${budget.transactionCount} ${
                      budget.transactionCount === 1 ? "entry" : "entries"
                    }`}
              </p>
            </div>
          </div>

          <BudgetStatusBadge status={budget.status} size="sm" />
        </div>

        {/* Spend vs Limit + Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-lg font-bold text-foreground tabular-nums">
              {formatPaiseToRupees(budget.spentPaise)}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                / {formatPaiseToRupees(budget.allocatedPaise)}
              </span>
            </p>
            <span
              className={cn(
                "font-mono text-xs font-semibold tabular-nums",
                isOverBudget
                  ? "text-rose-600 dark:text-rose-400"
                  : isApproaching
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-muted-foreground"
              )}
            >
              {budget.utilizationPercentage.toFixed(0)}%
            </span>
          </div>

          <BudgetProgressBar
            percentage={budget.utilizationPercentage}
            progressBarPercent={budget.progressBarPercent}
            status={budget.status}
            size="md"
            ariaLabel={`${budget.categoryName} budget utilization`}
          />

          <p
            className={cn(
              "text-xs font-medium",
              isOverBudget
                ? "text-rose-600 dark:text-rose-400"
                : isApproaching
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400"
            )}
          >
            {isOverBudget
              ? `Over by ${formatPaiseToRupees(budget.exceededPaise)}`
              : `${formatPaiseToRupees(budget.remainingPaise)} left`}
          </p>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/50 pt-3">
        <Link
          href={`/transactions?categoryId=${budget.categoryId}&type=expense&startDate=${budget.periodStart}&endDate=${budget.periodEnd}`}
          className="text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          View entries →
        </Link>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onEdit(budget)}
            aria-label={`Edit ${budget.categoryName} budget`}
            title="Edit"
            className="size-7 text-muted-foreground hover:text-foreground"
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onDelete(budget)}
            aria-label={`Delete ${budget.categoryName} budget`}
            title="Delete"
            className="size-7 text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
