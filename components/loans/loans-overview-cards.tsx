"use client";

import { formatPaiseToRupees } from "@/lib/finance/money";
import type { LoansOverviewMetrics } from "@/lib/loans/actions";
import { cn } from "@/lib/utils";

interface LoansOverviewCardsProps {
  metrics: LoansOverviewMetrics;
}

export function LoansOverviewCards({ metrics }: LoansOverviewCardsProps) {
  return (
    <section aria-label="Loans overview">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Money Lent (Receivable) */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Money Lent
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatPaiseToRupees(metrics.outstandingLentPaise)}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Total lent: {formatPaiseToRupees(metrics.totalLentPaise)}
          </p>
        </div>

        {/* 2. Money Borrowed (Debt) */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Money Borrowed
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {formatPaiseToRupees(metrics.outstandingBorrowedPaise)}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Total borrowed: {formatPaiseToRupees(metrics.totalBorrowedPaise)}
          </p>
        </div>

        {/* 3. Interest */}
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Interest Earned
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
            +{formatPaiseToRupees(metrics.totalInterestReceivedPaise)}
          </p>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Paid: {formatPaiseToRupees(metrics.totalInterestPaidPaise)}
          </p>
        </div>

        {/* 4. Portfolio */}
        <div
          className={cn(
            "glass-card rounded-2xl p-4 sm:p-5",
            metrics.overdueLoansCount > 0 && "border-rose-500/35"
          )}
        >
          <p className="text-xs font-medium text-muted-foreground">
            Portfolio
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {metrics.activeLoansCount}
            </span>
            <span className="text-xs text-muted-foreground">active</span>
            {metrics.overdueLoansCount > 0 && (
              <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                {metrics.overdueLoansCount} overdue
              </span>
            )}
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">
            {metrics.settledLoansCount} settled
          </p>
        </div>
      </div>
    </section>
  );
}
