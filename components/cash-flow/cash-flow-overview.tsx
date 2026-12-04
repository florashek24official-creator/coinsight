"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Landmark,
  Scale,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { formatPaiseToRupees, parsePaiseNumericToBigInt } from "@/lib/finance/money";
import type {
  ComparisonDelta,
  PeriodComparisons,
  PeriodMetricsSummary,
} from "@/lib/cash-flow/types";
import { cn } from "@/lib/utils";

interface CashFlowOverviewProps {
  metrics: PeriodMetricsSummary;
  comparisons: PeriodComparisons;
  onDrillDown: (filter: {
    title: string;
    subtitle: string;
    cashFlowClass?: "operating" | "financing";
    direction?: "inflow" | "outflow";
  }) => void;
}

function DeltaPill({
  delta,
  invertGoodBad = false,
}: {
  delta: ComparisonDelta;
  invertGoodBad?: boolean;
}) {
  if (delta.direction === "flat") {
    return (
      <span className="text-[11px] text-muted-foreground">
        No change vs prior period
      </span>
    );
  }

  const isPositiveMove = delta.direction === "up";
  const isGood = invertGoodBad ? !isPositiveMove : isPositiveMove;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[11px] font-medium",
        isGood
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-rose-600 dark:text-rose-400"
      )}
    >
      {isPositiveMove ? "+" : ""}
      {formatPaiseToRupees(delta.deltaPaise)}
      {delta.changePercent !== null ? (
        <span>
          ({delta.changePercent > 0 ? "+" : ""}
          {delta.changePercent.toFixed(1)}%)
        </span>
      ) : (
        <span>(from ₹0.00)</span>
      )}
    </span>
  );
}

export function CashFlowOverview({
  metrics,
  comparisons,
  onDrillDown,
}: CashFlowOverviewProps) {
  const netCash = parsePaiseNumericToBigInt(metrics.netCashFlowPaise);
  const netOp = parsePaiseNumericToBigInt(metrics.netOperatingCashFlowPaise);
  const netFin =
    parsePaiseNumericToBigInt(metrics.financingInflowsPaise) -
    parsePaiseNumericToBigInt(metrics.financingOutflowsPaise);

  return (
    <div className="space-y-6">
      {/* Reconciliation Banner */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs",
          metrics.reconciledWithAccounts
            ? "border-emerald-500/25 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300"
            : "border-amber-500/25 bg-amber-500/8 text-amber-700 dark:text-amber-300"
        )}
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-4 shrink-0" />
          <span>
            {metrics.reconciledWithAccounts
              ? "Reconciled: Opening Liquid Balance + Net Cash Flow equals Closing Liquid Balance and matches live account balances."
              : "Filtered slice active: Opening and Closing balances reflect full account balances while flow totals reflect your active filters."}
          </span>
        </div>
        <span className="font-mono text-[11px] font-semibold">
          Net Change: {netCash >= BigInt(0) ? "+" : ""}
          {formatPaiseToRupees(metrics.netCashFlowPaise)}
        </span>
      </div>

      {/* Primary Consolidated Cash & Balance Row (5 cards) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <button
          type="button"
          onClick={() =>
            onDrillDown({
              title: "Total Cash Inflows",
              subtitle: "Operating and financing inflows for the selected period",
              direction: "inflow",
            })
          }
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Total Cash Inflows
            </span>
            <ArrowDownLeft className="size-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatPaiseToRupees(metrics.totalInflowsPaise)}
          </p>
          <div className="mt-1.5">
            <DeltaPill delta={comparisons.totalInflows} />
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onDrillDown({
              title: "Total Cash Outflows",
              subtitle: "Operating and financing outflows for the selected period",
              direction: "outflow",
            })
          }
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Total Cash Outflows
            </span>
            <ArrowUpRight className="size-4 text-rose-500" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {formatPaiseToRupees(metrics.totalOutflowsPaise)}
          </p>
          <div className="mt-1.5">
            <DeltaPill delta={comparisons.totalOutflows} invertGoodBad />
          </div>
        </button>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Net Cash Flow
            </span>
            {netCash >= BigInt(0) ? (
              <TrendingUp className="size-4 text-emerald-500" />
            ) : (
              <TrendingDown className="size-4 text-rose-500" />
            )}
          </div>
          <p
            className={cn(
              "mt-2 font-mono text-xl font-bold tabular-nums",
              netCash >= BigInt(0)
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            )}
          >
            {netCash > BigInt(0) ? "+" : ""}
            {formatPaiseToRupees(metrics.netCashFlowPaise)}
          </p>
          <div className="mt-1.5">
            <DeltaPill delta={comparisons.netCashFlow} />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Opening Liquid Balance
            </span>
            <Wallet className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(metrics.openingLiquidBalancePaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Start-of-period liquid position
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Closing Liquid Balance
            </span>
            <Scale className="size-4 text-primary" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-primary tabular-nums">
            {formatPaiseToRupees(metrics.closingLiquidBalancePaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Opening + Net Cash Flow
          </p>
        </div>
      </div>

      {/* Operating vs Financing Breakdown Row (5 cards) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <button
          type="button"
          onClick={() =>
            onDrillDown({
              title: "Operating Cash Inflows",
              subtitle: "Salary, bonuses, interest, EPF withdrawals, and other income",
              cashFlowClass: "operating",
              direction: "inflow",
            })
          }
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40"
        >
          <span className="text-xs font-medium text-muted-foreground">
            Operating Inflows
          </span>
          <p className="mt-1.5 font-mono text-lg font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(metrics.operatingInflowsPaise)}
          </p>
          <div className="mt-1">
            <DeltaPill delta={comparisons.operatingInflows} />
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onDrillDown({
              title: "Operating Cash Outflows",
              subtitle: "Ordinary expenses, subscriptions, and debt interest paid",
              cashFlowClass: "operating",
              direction: "outflow",
            })
          }
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40"
        >
          <span className="text-xs font-medium text-muted-foreground">
            Operating Outflows
          </span>
          <p className="mt-1.5 font-mono text-lg font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(metrics.operatingOutflowsPaise)}
          </p>
          <div className="mt-1">
            <DeltaPill delta={comparisons.operatingOutflows} invertGoodBad />
          </div>
        </button>

        <div className="glass-card rounded-2xl p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Net Operating Cash Flow
          </span>
          <p
            className={cn(
              "mt-1.5 font-mono text-lg font-bold tabular-nums",
              netOp >= BigInt(0)
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            )}
          >
            {netOp > BigInt(0) ? "+" : ""}
            {formatPaiseToRupees(metrics.netOperatingCashFlowPaise)}
          </p>
          <div className="mt-1">
            <DeltaPill delta={comparisons.netOperatingCashFlow} />
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onDrillDown({
              title: "Financing Cash Inflows",
              subtitle: "Loan principal received and borrower principal repayments",
              cashFlowClass: "financing",
              direction: "inflow",
            })
          }
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Financing Inflows
            </span>
            <Landmark className="size-3.5 text-violet-500" />
          </div>
          <p className="mt-1.5 font-mono text-lg font-bold text-violet-600 tabular-nums dark:text-violet-400">
            {formatPaiseToRupees(metrics.financingInflowsPaise)}
          </p>
          <div className="mt-1">
            <DeltaPill delta={comparisons.financingInflows} />
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onDrillDown({
              title: "Financing Cash Outflows",
              subtitle: "Loan principal repaid and money lent out",
              cashFlowClass: "financing",
              direction: "outflow",
            })
          }
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Financing Outflows
            </span>
            <Landmark className="size-3.5 text-violet-500" />
          </div>
          <p className="mt-1.5 font-mono text-lg font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(metrics.financingOutflowsPaise)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Net Financing: {netFin >= BigInt(0) ? "+" : ""}
            {formatPaiseToRupees(netFin)}
          </p>
        </button>
      </div>
    </div>
  );
}
