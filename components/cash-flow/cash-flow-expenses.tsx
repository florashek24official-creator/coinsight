"use client";

import { formatPaiseToRupees } from "@/lib/finance/money";
import type {
  CategoryCashFlowRow,
  ExpenseCompositionData,
  NormalizedCashFlowEvent,
} from "@/lib/cash-flow/types";
import { ArrowUpRight, CalendarSync, Receipt } from "lucide-react";

interface CashFlowExpensesProps {
  expenseAnalysis: ExpenseCompositionData;
  expenseCategories: CategoryCashFlowRow[];
  onDrillDownCategory: (categoryId: string, categoryName: string) => void;
}

export function CashFlowExpenses({
  expenseAnalysis,
  expenseCategories,
  onDrillDownCategory,
}: CashFlowExpensesProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Total Operating Expenses
            </span>
            <ArrowUpRight className="size-4 text-rose-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {formatPaiseToRupees(expenseAnalysis.totalExpensesPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Excludes loan principal repayments &amp; transfers
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Recurring (Subscriptions)
            </span>
            <CalendarSync className="size-4 text-violet-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(expenseAnalysis.recurringExpensesPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {expenseAnalysis.recurringSharePercent.toFixed(1)}% of operating outflows
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              One-Time &amp; Variable Spend
            </span>
            <Receipt className="size-4 text-primary" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(expenseAnalysis.oneTimeExpensesPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Non-subscription operating expenses
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <span className="text-xs font-medium text-muted-foreground">
            Debt Interest Paid
          </span>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
            {formatPaiseToRupees(expenseAnalysis.interestPaidPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Interest portion of loan repayments
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Highest Spending Categories */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Highest Spending Categories
            </h3>
            <p className="text-xs text-muted-foreground">
              Click a category to inspect its underlying expense transactions
            </p>
          </div>

          {expenseCategories.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 p-8 text-center text-xs text-muted-foreground">
              No operating expenses recorded for this selection.
            </p>
          ) : (
            <div className="space-y-3">
              {expenseCategories.slice(0, 8).map((cat) => (
                <button
                  key={cat.categoryId}
                  type="button"
                  onClick={() =>
                    onDrillDownCategory(cat.categoryId, cat.categoryName)
                  }
                  className="block w-full rounded-xl border border-border/60 bg-background/40 p-3 text-left transition-colors hover:border-primary/40"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">
                      {cat.categoryName}
                    </span>
                    <span className="font-mono font-bold text-rose-600 tabular-nums dark:text-rose-400">
                      {formatPaiseToRupees(cat.totalPaise)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, cat.percentageOfTotal)}%`,
                        backgroundColor: cat.color || "#f43f5e",
                      }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      {cat.transactionCount} tx • Avg{" "}
                      {formatPaiseToRupees(cat.averageTransactionPaise)}
                    </span>
                    <span className="font-mono">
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

        {/* Largest Individual Expenses */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Largest Individual Expenses
            </h3>
            <p className="text-xs text-muted-foreground">
              Top single outflows during the selected period
            </p>
          </div>

          {expenseAnalysis.largestExpenses.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 p-8 text-center text-xs text-muted-foreground">
              No individual expense transactions found.
            </p>
          ) : (
            <div className="divide-y divide-border/60 rounded-xl border border-border/60 bg-background/40">
              {expenseAnalysis.largestExpenses.map(
                (ev: NormalizedCashFlowEvent) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="block truncate font-medium text-foreground">
                        {ev.description}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {ev.eventDate} • {ev.accountName} • {ev.categoryName}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-rose-600 tabular-nums dark:text-rose-400">
                      -{formatPaiseToRupees(ev.amountPaise)}
                    </span>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
