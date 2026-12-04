"use client";

import { formatPaiseToRupees } from "@/lib/finance/money";
import type {
  CategoryCashFlowRow,
  IncomeAnalysisData,
  NormalizedCashFlowEvent,
} from "@/lib/cash-flow/types";
import {
  ArrowDownLeft,
  CalendarCheck,
  Clock,
  Sparkles,
} from "lucide-react";

interface CashFlowIncomeProps {
  income: IncomeAnalysisData;
  incomeCategories: CategoryCashFlowRow[];
  onDrillDownSource: (sourceKey: string, label: string) => void;
  onDrillDownCategory: (categoryId: string, categoryName: string) => void;
}

export function CashFlowIncome({
  income,
  incomeCategories,
  onDrillDownSource,
  onDrillDownCategory,
}: CashFlowIncomeProps) {
  return (
    <div className="space-y-6">
      {/* Top KPI Row: Actual vs Expected */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Actual Received Income
            </span>
            <ArrowDownLeft className="size-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatPaiseToRupees(income.totalActualIncomePaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Completed operating cash inflows
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Expected Unpaid Salary
            </span>
            <Clock className="size-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
            {formatPaiseToRupees(income.expectedUnpaidSalaryPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Generated payslips awaiting deposit (excluded from cash flow)
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Expected Pending Bonuses
            </span>
            <Sparkles className="size-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(income.expectedPendingBonusPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Scheduled variable pay not yet credited
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Income Consistency
            </span>
            <CalendarCheck className="size-4 text-primary" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-primary tabular-nums">
            {income.consistencyScorePercent}%
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {income.activeIncomeMonths} of {income.totalPeriodMonths} month(s) with inflows
          </p>
        </div>
      </div>

      {/* Sources + Categories */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Income by Source
            </h3>
            <p className="text-xs text-muted-foreground">
              Click any source to inspect contributing transactions
            </p>
          </div>

          {income.sources.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 p-8 text-center text-xs text-muted-foreground">
              No actual operating income recorded in this period.
            </p>
          ) : (
            <div className="space-y-3">
              {income.sources.map((src) => (
                <button
                  key={src.key}
                  type="button"
                  onClick={() => onDrillDownSource(src.key, src.label)}
                  className="block w-full rounded-xl border border-border/60 bg-background/40 p-3 text-left transition-colors hover:border-primary/40"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">
                      {src.label}
                    </span>
                    <span className="font-mono font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {formatPaiseToRupees(src.amountPaise)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.min(100, src.percentage)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{src.count} transaction(s)</span>
                    <span className="font-mono">{src.percentage.toFixed(1)}%</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Income by Category
            </h3>
            <p className="text-xs text-muted-foreground">
              Category breakdown with period-over-period change
            </p>
          </div>

          {incomeCategories.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 p-8 text-center text-xs text-muted-foreground">
              No categorized income in this period.
            </p>
          ) : (
            <div className="divide-y divide-border/60 rounded-xl border border-border/60 bg-background/40">
              {incomeCategories.map((cat) => (
                <button
                  key={cat.categoryId}
                  type="button"
                  onClick={() =>
                    onDrillDownCategory(cat.categoryId, cat.categoryName)
                  }
                  className="flex w-full items-center justify-between gap-3 p-3.5 text-left transition-colors hover:bg-muted/20"
                >
                  <div>
                    <span className="text-xs font-semibold text-foreground">
                      {cat.categoryName}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {cat.transactionCount} tx • Avg{" "}
                      {formatPaiseToRupees(cat.averageTransactionPaise)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                      {formatPaiseToRupees(cat.totalPaise)}
                    </span>
                    <span className="block font-mono text-[10px] text-muted-foreground">
                      {cat.percentageOfTotal.toFixed(1)}%
                      {cat.changePercent !== null
                        ? ` (${cat.changePercent > 0 ? "+" : ""}${cat.changePercent.toFixed(1)}%)`
                        : ""}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Largest Individual Inflows */}
      {income.largestInflows.length > 0 && (
        <div className="glass-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Largest Income Receipts
          </h3>
          <div className="divide-y divide-border/60 rounded-xl border border-border/60 bg-background/40">
            {income.largestInflows.map((ev: NormalizedCashFlowEvent) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 p-3 text-xs"
              >
                <div>
                  <span className="font-medium text-foreground">
                    {ev.description}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {ev.eventDate} • {ev.accountName} • {ev.categoryName}
                  </span>
                </div>
                <span className="font-mono font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                  +{formatPaiseToRupees(ev.amountPaise)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
