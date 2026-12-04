"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPaiseToRupees, parsePaiseNumericToBigInt } from "@/lib/finance/money";
import type {
  CategoryCashFlowRow,
  ComparisonDelta,
  MonthlyTrendPoint,
  PeriodComparisons,
  PeriodMetricsSummary,
} from "@/lib/cash-flow/types";
import { cn } from "@/lib/utils";

interface CashFlowOverviewProps {
  metrics: PeriodMetricsSummary;
  comparisons: PeriodComparisons;
  trends?: MonthlyTrendPoint[];
  expenseCategories?: CategoryCashFlowRow[];
  incomeCategories?: CategoryCashFlowRow[];
  onDrillDown: (filter: {
    title: string;
    subtitle: string;
    cashFlowClass?: "operating" | "financing";
    direction?: "inflow" | "outflow";
  }) => void;
}

function toRupeesNumber(paiseStr: string): number {
  const big = parsePaiseNumericToBigInt(paiseStr);
  return Number(big / BigInt(100)) + Number(big % BigInt(100)) / 100;
}

function formatAxisRupees(v: number): string {
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}₹${Math.round(abs / 1000)}k`;
  return `${sign}₹${v}`;
}

const TOOLTIP_STYLE = {
  backgroundColor: "var(--popover)",
  color: "var(--popover-foreground)",
  borderRadius: "12px",
  fontSize: "12px",
  border: "1px solid var(--border)",
};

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
        No change vs prior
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
      {delta.changePercent !== null && (
        <span>
          ({delta.changePercent > 0 ? "+" : ""}
          {delta.changePercent.toFixed(1)}%)
        </span>
      )}
    </span>
  );
}

export function CashFlowOverview({
  metrics,
  comparisons,
  trends = [],
  expenseCategories = [],
  incomeCategories = [],
  onDrillDown,
}: CashFlowOverviewProps) {
  const [trendMode, setTrendMode] = useState<"bars" | "balance">("bars");
  const [categoryType, setCategoryType] = useState<"expense" | "income">("expense");

  const netCash = parsePaiseNumericToBigInt(metrics.netCashFlowPaise);
  const netOp = parsePaiseNumericToBigInt(metrics.netOperatingCashFlowPaise);
  const netFin =
    parsePaiseNumericToBigInt(metrics.financingInflowsPaise) -
    parsePaiseNumericToBigInt(metrics.financingOutflowsPaise);

  const trendData = useMemo(
    () =>
      trends.map((t) => ({
        month: t.label,
        Inflows: toRupeesNumber(t.totalInflowsPaise),
        Outflows: toRupeesNumber(t.totalOutflowsPaise),
        ClosingBalance: toRupeesNumber(t.closingBalancePaise),
      })),
    [trends]
  );

  const categoryChartData = useMemo(() => {
    const source =
      categoryType === "expense" ? expenseCategories : incomeCategories;
    return source.slice(0, 6).map((c) => ({
      name: c.categoryName,
      amount: toRupeesNumber(c.totalPaise),
      color: c.color || (categoryType === "expense" ? "#f43f5e" : "#10b981"),
    }));
  }, [categoryType, expenseCategories, incomeCategories]);

  return (
    <div className="space-y-5">
      {/* 4-Card Primary KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() =>
            onDrillDown({
              title: "Total Cash Inflows",
              subtitle: "Operating and financing inflows for the selected period",
              direction: "inflow",
            })
          }
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40 sm:p-5"
        >
          <p className="text-xs font-medium text-muted-foreground">
            Total Inflows
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatPaiseToRupees(metrics.totalInflowsPaise)}
          </p>
          <div className="mt-2">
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
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40 sm:p-5"
        >
          <p className="text-xs font-medium text-muted-foreground">
            Total Outflows
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {formatPaiseToRupees(metrics.totalOutflowsPaise)}
          </p>
          <div className="mt-2">
            <DeltaPill delta={comparisons.totalOutflows} invertGoodBad />
          </div>
        </button>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Net Cash Flow
          </p>
          <p
            className={cn(
              "mt-2 font-mono text-2xl font-bold tabular-nums",
              netCash >= BigInt(0)
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            )}
          >
            {netCash > BigInt(0) ? "+" : ""}
            {formatPaiseToRupees(metrics.netCashFlowPaise)}
          </p>
          <div className="mt-2">
            <DeltaPill delta={comparisons.netCashFlow} />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">
              Closing Balance
            </p>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-medium",
                metrics.reconciledWithAccounts
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
              )}
            >
              {metrics.reconciledWithAccounts ? "Reconciled" : "Filtered"}
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-primary tabular-nums">
            {formatPaiseToRupees(metrics.closingLiquidBalancePaise)}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Opening: {formatPaiseToRupees(metrics.openingLiquidBalancePaise)}
          </p>
        </div>
      </div>

      {/* Interactive Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left (7 cols): Inflows vs Outflows or Balance Trend Chart */}
        <div className="glass-card rounded-2xl p-5 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-sm font-semibold text-foreground">
                {trendMode === "bars" ? "Inflows vs Outflows" : "Balance Trajectory"}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                {trendMode === "bars"
                  ? "Monthly cash in vs cash out"
                  : "Closing liquid balance over time"}
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-border/70 bg-muted/40 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setTrendMode("bars")}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  trendMode === "bars"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                In vs Out
              </button>
              <button
                type="button"
                onClick={() => setTrendMode("balance")}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  trendMode === "balance"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Balance
              </button>
            </div>
          </div>

          {trendData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border/70 text-xs text-muted-foreground">
              No trend data for this period.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {trendMode === "bars" ? (
                  <BarChart
                    data={trendData}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={formatAxisRupees}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(val: unknown) =>
                        `₹${Number(val ?? 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}`
                      }
                    />
                    <Bar
                      dataKey="Inflows"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="Outflows"
                      fill="#f43f5e"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                ) : (
                  <AreaChart
                    data={trendData}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="cfBalGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6354e6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6354e6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={formatAxisRupees}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(val: unknown) =>
                        `₹${Number(val ?? 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}`
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="ClosingBalance"
                      name="Closing Balance"
                      stroke="#6354e6"
                      strokeWidth={2}
                      fill="url(#cfBalGrad)"
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right (5 cols): Category Breakdown Chart */}
        <div className="glass-card rounded-2xl p-5 lg:col-span-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-sm font-semibold text-foreground">
                Top Categories
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Where money {categoryType === "expense" ? "went" : "came from"}
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-border/70 bg-muted/40 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setCategoryType("expense")}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  categoryType === "expense"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Expenses
              </button>
              <button
                type="button"
                onClick={() => setCategoryType("income")}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  categoryType === "income"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Income
              </button>
            </div>
          </div>

          {categoryChartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border/70 text-xs text-muted-foreground">
              No {categoryType} categories in this period.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={formatAxisRupees}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={95}
                    tick={{ fontSize: 11, fill: "var(--foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val: unknown) =>
                      `₹${Number(val ?? 0).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                      })}`
                    }
                  />
                  <Bar dataKey="amount" radius={[0, 6, 6, 0]}>
                    {categoryChartData.map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Operating vs Financing Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() =>
            onDrillDown({
              title: "Operating Inflows",
              subtitle: "Salary, bonuses, interest, and other income",
              cashFlowClass: "operating",
              direction: "inflow",
            })
          }
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40"
        >
          <p className="text-xs font-medium text-muted-foreground">
            Operating Inflows
          </p>
          <p className="mt-1.5 font-mono text-lg font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(metrics.operatingInflowsPaise)}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            onDrillDown({
              title: "Operating Outflows",
              subtitle: "Ordinary expenses and subscriptions",
              cashFlowClass: "operating",
              direction: "outflow",
            })
          }
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40"
        >
          <p className="text-xs font-medium text-muted-foreground">
            Operating Outflows
          </p>
          <p className="mt-1.5 font-mono text-lg font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(metrics.operatingOutflowsPaise)}
          </p>
        </button>

        <div className="glass-card rounded-2xl p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Net Operating
          </p>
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
        </div>

        <button
          type="button"
          onClick={() =>
            onDrillDown({
              title: "Financing Cash Flows",
              subtitle: "Loan principal lent, borrowed, or repaid",
              cashFlowClass: "financing",
            })
          }
          className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-primary/40"
        >
          <p className="text-xs font-medium text-muted-foreground">
            Net Financing
          </p>
          <p className="mt-1.5 font-mono text-lg font-bold text-foreground tabular-nums">
            {netFin > BigInt(0) ? "+" : ""}
            {formatPaiseToRupees(netFin)}
          </p>
        </button>
      </div>
    </div>
  );
}
