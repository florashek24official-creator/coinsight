"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { parsePaiseNumericToBigInt } from "@/lib/finance/money";
import type { MonthlyTrendPoint } from "@/lib/cash-flow/types";

interface CashFlowTrendsProps {
  trends: MonthlyTrendPoint[];
  onSelectMonth?: (periodMonth: string, label: string) => void;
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

export function CashFlowTrends({ trends, onSelectMonth }: CashFlowTrendsProps) {
  const chartData = useMemo(
    () =>
      trends.map((t) => ({
        periodMonth: t.periodMonth,
        month: t.label,
        Inflows: toRupeesNumber(t.totalInflowsPaise),
        Outflows: toRupeesNumber(t.totalOutflowsPaise),
        NetCashFlow: toRupeesNumber(t.netCashFlowPaise),
        OperatingNet:
          toRupeesNumber(t.operatingInflowsPaise) -
          toRupeesNumber(t.operatingOutflowsPaise),
        FinancingNet:
          toRupeesNumber(t.financingInflowsPaise) -
          toRupeesNumber(t.financingOutflowsPaise),
        CumulativeNet: toRupeesNumber(t.cumulativeNetCashFlowPaise),
        OpeningBalance: toRupeesNumber(t.openingBalancePaise),
        ClosingBalance: toRupeesNumber(t.closingBalancePaise),
        IncomeGrowth: t.incomeGrowthPercent ?? 0,
        ExpenseGrowth: t.expenseGrowthPercent ?? 0,
      })),
    [trends]
  );

  if (chartData.length === 0) {
    return (
      <div className="glass-card rounded-2xl border border-dashed p-12 text-center text-xs text-muted-foreground">
        No monthly trend data available for the selected date range.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* A. Monthly Inflow vs Outflow */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            A. Monthly Inflow vs Outflow
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Total cash inflows compared against total cash outflows
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
              onClick={(state) => {
                const payload = (
                  state as { activePayload?: Array<{ payload?: { periodMonth: string; month: string } }> }
                )?.activePayload?.[0]?.payload;
                if (payload && onSelectMonth) {
                  onSelectMonth(payload.periodMonth, payload.month);
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={formatAxisRupees} />
              <Tooltip
                formatter={(val: unknown) => [
                  `₹${Number(val).toLocaleString("en-IN")}`,
                  undefined,
                ]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Inflows" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Outflows" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* B. Net Cash Flow Trend */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            B. Net Cash Flow Trend
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Positive surplus vs negative deficit per month
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={formatAxisRupees} />
              <ReferenceLine y={0} stroke="var(--border)" />
              <Tooltip
                formatter={(val: unknown) => [
                  `₹${Number(val).toLocaleString("en-IN")}`,
                  "Net Cash Flow",
                ]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Bar dataKey="NetCashFlow" name="Net Cash Flow" radius={[4, 4, 4, 4]}>
                {chartData.map((entry) => (
                  <Cell
                    key={entry.periodMonth}
                    fill={entry.NetCashFlow >= 0 ? "#10b981" : "#f43f5e"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* C. Operating vs Financing Cash Flow */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            C. Operating vs Financing Cash Flow
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Separates ordinary income/expenses from loan principal movements
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={formatAxisRupees} />
              <ReferenceLine y={0} stroke="var(--border)" />
              <Tooltip
                formatter={(val: unknown) => [
                  `₹${Number(val).toLocaleString("en-IN")}`,
                  undefined,
                ]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar
                dataKey="OperatingNet"
                name="Net Operating"
                fill="#6366f1"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="FinancingNet"
                name="Net Financing"
                fill="#8b5cf6"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* D. Cumulative Cash Flow */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            D. Cumulative Net Cash Flow
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Running cumulative net cash generated over the selected range
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={formatAxisRupees} />
              <ReferenceLine y={0} stroke="var(--border)" />
              <Tooltip
                formatter={(val: unknown) => [
                  `₹${Number(val).toLocaleString("en-IN")}`,
                  "Cumulative Net",
                ]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Area
                type="monotone"
                dataKey="CumulativeNet"
                stroke="#6366f1"
                fill="#6366f1"
                fillOpacity={0.18}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* E. Opening vs Closing Liquid Balance */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            E. Opening vs Closing Liquid Balance
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Liquid cash position movement across reporting months
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={formatAxisRupees} />
              <Tooltip
                formatter={(val: unknown) => [
                  `₹${Number(val).toLocaleString("en-IN")}`,
                  undefined,
                ]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Line
                type="monotone"
                dataKey="OpeningBalance"
                name="Opening Balance"
                stroke="#94a3b8"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="ClosingBalance"
                name="Closing Balance"
                stroke="#14b8a6"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* F. Income vs Expense Growth (%) */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            F. Income vs Expense Growth (%)
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Month-over-month percentage rate of change
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
              <ReferenceLine y={0} stroke="var(--border)" />
              <Tooltip
                formatter={(val: unknown) => [`${Number(val).toFixed(1)}%`, undefined]}
                contentStyle={TOOLTIP_STYLE}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Line
                type="monotone"
                dataKey="IncomeGrowth"
                name="Income Growth %"
                stroke="#10b981"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="ExpenseGrowth"
                name="Expense Growth %"
                stroke="#f43f5e"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
