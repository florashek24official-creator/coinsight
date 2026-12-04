"use client";

import Link from "next/link";
import { Archive, ArchiveRestore, Lock, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { CategoryIcon } from "@/components/categories/category-icon";
import type { CategoryWithStats } from "@/lib/categories/actions";
import { cn } from "@/lib/utils";

interface CategoryCardProps {
  category: CategoryWithStats;
  periodLabel: string;
  onInspect: (category: CategoryWithStats) => void;
  onEdit: (category: CategoryWithStats) => void;
  onArchiveToggle: (category: CategoryWithStats) => void;
}

export function CategoryCard({
  category,
  periodLabel,
  onInspect,
  onEdit,
  onArchiveToggle,
}: CategoryCardProps) {
  const isIncome = category.type === "income";
  const colorHex = category.color || (isIncome ? "#10B981" : "#6366F1");

  return (
    <div
      className={cn(
        "glass-card group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 transition-all hover:border-primary/35",
        !category.is_active && "opacity-75"
      )}
    >
      {/* Top Color Accent Line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 opacity-85"
        style={{ backgroundColor: colorHex }}
      />

      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onInspect(category)}
            className="flex min-w-0 items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white shadow-2xs"
              style={{ backgroundColor: colorHex }}
            >
              <CategoryIcon iconName={category.icon} className="size-4" />
            </span>

            <div className="min-w-0">
              <h3 className="truncate font-heading text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                {category.name}
              </h3>
              <p className="text-[11px] text-muted-foreground">
                {category.periodTransactionCount}{" "}
                {category.periodTransactionCount === 1 ? "entry" : "entries"} •{" "}
                {category.percentageOfTotal}% share
              </p>
            </div>
          </button>

          {!category.is_active ? (
            <span className="shrink-0 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
              Archived
            </span>
          ) : category.is_default ? (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
              title="System default category"
            >
              <Lock className="size-2.5" aria-hidden="true" />
              Default
            </span>
          ) : (
            <span className="shrink-0 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
              Custom
            </span>
          )}
        </div>

        {/* Metrics & Share Bar */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <p
              className={cn(
                "font-mono text-xl font-bold tabular-nums",
                category.periodAmount > 0
                  ? isIncome
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {formatPaiseToRupees(category.periodAmount)}
            </p>
            <span className="text-[11px] text-muted-foreground">
              {periodLabel}
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${
                  category.periodAmount > 0
                    ? Math.min(100, Math.max(3, category.percentageOfTotal))
                    : 0
                }%`,
                backgroundColor: colorHex,
              }}
            />
          </div>

          <p className="text-[11px] text-muted-foreground">
            Avg: {formatPaiseToRupees(category.averageAmount)}
          </p>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/50 pt-3">
        <div className="flex items-center gap-3 text-xs font-medium">
          <button
            type="button"
            onClick={() => onInspect(category)}
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            Details
          </button>
          <Link
            href={`/transactions?categoryId=${category.id}&type=${category.type}`}
            className="text-primary transition-colors hover:underline"
          >
            Entries →
          </Link>
        </div>

        {!category.is_default && (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onEdit(category)}
              className="size-7 text-muted-foreground hover:text-foreground"
              title="Edit"
              aria-label={`Edit ${category.name}`}
            >
              <Pencil className="size-3.5" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onArchiveToggle(category)}
              className={cn(
                "size-7",
                category.is_active
                  ? "text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400"
                  : "text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
              )}
              title={category.is_active ? "Archive" : "Restore"}
              aria-label={`${category.is_active ? "Archive" : "Restore"} ${category.name}`}
            >
              {category.is_active ? (
                <Archive className="size-3.5" />
              ) : (
                <ArchiveRestore className="size-3.5" />
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
