"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type {
  ComparisonDelta,
  HistoricalComparisonSummary,
  PeriodComparisons,
} from "@/lib/cash-flow/types";
import { AlertCircle, ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface CashFlowComparisonsProps {
  summary: HistoricalComparisonSummary;
  comparisons: PeriodComparisons;
}

export function CashFlowComparisons({
  summary,
  comparisons,
}: CashFlowComparisonsProps) {
  const rows: Array<{
    label: string;
    delta: ComparisonDelta;
    invertGoodBad?: boolean;
  }> = [
    { label: "Total Cash Inflows", delta: comparisons.totalInflows },
    {
      label: "Total Cash Outflows",
      delta: comparisons.totalOutflows,
      invertGoodBad: true,
    },
    { label: "Consolidated Net Cash Flow", delta: comparisons.netCashFlow },
    { label: "Operating Inflows", delta: comparisons.operatingInflows },
    {
      label: "Operating Outflows",
      delta: comparisons.operatingOutflows,
      invertGoodBad: true,
    },
    { label: "Net Operating Cash Flow", delta: comparisons.netOperatingCashFlow },
    { label: "Financing Inflows", delta: comparisons.financingInflows },
    { label: "Financing Outflows", delta: comparisons.financingOutflows },
  ];

  return (
    <div className="space-y-6">
      {summary.isCurrentIncomplete && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/8 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong>In-Progress Period Notice:</strong> Current period ({summary.currentPeriodLabel}) includes dates up to today/month-end and is still accruing activity compared to the completed prior period ({summary.previousPeriodLabel}).
          </span>
        </div>
      )}

      {/* Monthly Averages & Extremes */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Avg Monthly Inflow
          </span>
          <p className="mt-1.5 font-mono text-xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatPaiseToRupees(summary.averageMonthlyInflowPaise)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Avg Monthly Outflow
          </span>
          <p className="mt-1.5 font-mono text-xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {formatPaiseToRupees(summary.averageMonthlyOutflowPaise)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Best Net Cash Month
          </span>
          <p className="mt-1.5 font-mono text-xl font-bold text-foreground tabular-nums">
            {summary.bestNetMonth
              ? formatPaiseToRupees(summary.bestNetMonth.amountPaise)
              : "—"}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {summary.bestNetMonth?.label ?? "No data"}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Lowest Net Cash Month
          </span>
          <p className="mt-1.5 font-mono text-xl font-bold text-foreground tabular-nums">
            {summary.worstNetMonth
              ? formatPaiseToRupees(summary.worstNetMonth.amountPaise)
              : "—"}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {summary.worstNetMonth?.label ?? "No data"}
          </p>
        </div>
      </div>

      {/* Period-over-Period Comparison Table */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Period-over-Period Comparison
          </h3>
          <p className="text-xs text-muted-foreground">
            {summary.currentPeriodLabel} vs {summary.previousPeriodLabel}
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="text-xs font-semibold">Metric</TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Current Period
                </TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Previous Equivalent
                </TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Absolute Change
                </TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  % Change
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const isUp = r.delta.direction === "up";
                const isFlat = r.delta.direction === "flat";
                const isGood = r.invertGoodBad ? !isUp : isUp;
                return (
                  <TableRow key={r.label} className="hover:bg-muted/20">
                    <TableCell className="text-xs font-semibold text-foreground">
                      {r.label}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-bold tabular-nums">
                      {formatPaiseToRupees(r.delta.currentPaise)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                      {formatPaiseToRupees(r.delta.previousPaise)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-mono text-xs font-semibold tabular-nums",
                        isFlat
                          ? "text-muted-foreground"
                          : isGood
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                      )}
                    >
                      {isUp ? "+" : ""}
                      {formatPaiseToRupees(r.delta.deltaPaise)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {isFlat ? (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Minus className="size-3" /> 0.0%
                        </span>
                      ) : r.delta.changePercent === null ? (
                        <span className="text-muted-foreground">N/A (from ₹0)</span>
                      ) : (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 font-semibold",
                            isGood
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          )}
                        >
                          {isUp ? (
                            <ArrowUpRight className="size-3.5" />
                          ) : (
                            <ArrowDownRight className="size-3.5" />
                          )}
                          {r.delta.changePercent > 0 ? "+" : ""}
                          {r.delta.changePercent.toFixed(1)}%
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
