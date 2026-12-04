"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { LoansOverviewMetrics } from "@/lib/loans/actions";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Percent,
} from "lucide-react";

interface LoansOverviewCardsProps {
  metrics: LoansOverviewMetrics;
}

export function LoansOverviewCards({ metrics }: LoansOverviewCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* 1. Money Lent (Asset) */}
      <Card className="border-border/60 shadow-2xs">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Money Lent (Receivable)
          </CardTitle>
          <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <ArrowUpRight className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-foreground">
            {formatPaiseToRupees(metrics.outstandingLentPaise)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Outstanding asset · Total disbursed:{" "}
            <span className="font-medium text-foreground">
              {formatPaiseToRupees(metrics.totalLentPaise)}
            </span>
          </p>
        </CardContent>
      </Card>

      {/* 2. Money Borrowed (Liability) */}
      <Card className="border-border/60 shadow-2xs">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Money Borrowed (Debt)
          </CardTitle>
          <span className="flex size-8 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
            <ArrowDownLeft className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-foreground">
            {formatPaiseToRupees(metrics.outstandingBorrowedPaise)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Outstanding liability · Total borrowed:{" "}
            <span className="font-medium text-foreground">
              {formatPaiseToRupees(metrics.totalBorrowedPaise)}
            </span>
          </p>
        </CardContent>
      </Card>

      {/* 3. Interest Summary */}
      <Card className="border-border/60 shadow-2xs">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Interest Cash Flow
          </CardTitle>
          <span className="flex size-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <Percent className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            +{formatPaiseToRupees(metrics.totalInterestReceivedPaise)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Interest earned · Paid:{" "}
            <span className="font-medium text-rose-500">
              {formatPaiseToRupees(metrics.totalInterestPaidPaise)}
            </span>
          </p>
        </CardContent>
      </Card>

      {/* 4. Active & Overdue */}
      <Card className="border-border/60 shadow-2xs">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Loan Portfolio
          </CardTitle>
          <span className="flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Coins className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metrics.activeLoansCount}
            </span>
            <span className="text-xs text-muted-foreground">Active</span>
            {metrics.overdueLoansCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                <AlertTriangle className="size-3" />
                {metrics.overdueLoansCount} Overdue
              </span>
            )}
          </div>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <CheckCircle2 className="size-3 text-emerald-500" />
            <span>{metrics.settledLoansCount} settled loans completed</span>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
