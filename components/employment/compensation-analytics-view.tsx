"use client";

import { useMemo } from "react";
import type {
  EpfAccountSummary,
  SalaryBonus,
  SalaryPeriodSummary,
} from "@/src/types/database.types";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  LineChart,
  Line,
} from "recharts";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { formatPeriodMonth } from "./employment-formatters";
import { BarChart3, Gift, PiggyBank, TrendingUp } from "lucide-react";

interface CompensationAnalyticsViewProps {
  periods: SalaryPeriodSummary[];
  bonuses: SalaryBonus[];
  epfAccounts: EpfAccountSummary[];
}

export function CompensationAnalyticsView({
  periods,
  bonuses,
  epfAccounts,
}: CompensationAnalyticsViewProps) {
  const monthlyTrendData = useMemo(() => {
    const sorted = [...periods]
      .filter((p) => p.status !== "skipped" && p.status !== "cancelled")
      .sort((a, b) => a.period_month.localeCompare(b.period_month));
    return sorted.slice(-12).map((p) => ({
      month: formatPeriodMonth(p.period_month, "short"),
      Gross: Number(p.gross_salary_paise) / 100,
      Net: Number(p.net_salary_paise) / 100,
      Deposited: Number(p.total_paid_paise) / 100,
      Deductions: Number(p.total_deductions_paise) / 100,
    }));
  }, [periods]);

  const totalEmployeeEpfPaise = epfAccounts.reduce(
    (acc, a) => acc + BigInt(a.total_employee_contributions_paise || 0),
    BigInt(0)
  );
  const totalEmployerEpfPaise = epfAccounts.reduce(
    (acc, a) => acc + BigInt(a.total_employer_contributions_paise || 0),
    BigInt(0)
  );
  const totalPaidBonusPaise = bonuses
    .filter((b) => b.status === "paid")
    .reduce((acc, b) => acc + BigInt(b.amount_paise), BigInt(0));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Chart 1: Monthly Gross vs Net vs Deposited */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <TrendingUp className="size-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                12-Month Compensation Trend
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Gross earnings vs net take-home &amp; confirmed deposits
              </p>
            </div>
          </div>

          {monthlyTrendData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border/70 bg-background/40 text-xs text-muted-foreground">
              Generate monthly payslips to view compensation trends.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyTrendData}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) =>
                      v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                    }
                  />
                  <Tooltip
                    formatter={(val: unknown) => [
                      `₹${Number(val).toLocaleString("en-IN")}`,
                      undefined,
                    ]}
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      color: "var(--popover-foreground)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      border: "1px solid var(--border)",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                  <Bar dataKey="Gross" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Net" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Deposited" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Chart 2: Deductions vs Net Take-home */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-500">
              <BarChart3 className="size-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Net Take-home vs Statutory Deductions
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Monthly TDS, Employee EPF, and Professional Tax trajectory
              </p>
            </div>
          </div>

          {monthlyTrendData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border/70 bg-background/40 text-xs text-muted-foreground">
              Generate monthly payslips to view deduction trends.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={monthlyTrendData}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) =>
                      v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                    }
                  />
                  <Tooltip
                    formatter={(val: unknown) => [
                      `₹${Number(val).toLocaleString("en-IN")}`,
                      undefined,
                    ]}
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      color: "var(--popover-foreground)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      border: "1px solid var(--border)",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                  <Line
                    type="monotone"
                    dataKey="Net"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Deductions"
                    stroke="#f43f5e"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Long-Term Wealth & Variable Compensation Summary */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-500">
            <PiggyBank className="size-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Long-Term Retirement &amp; Variable Pay Summary
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Cumulative EPF wealth accumulation and paid variable bonuses
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border/60 bg-background/40 p-3.5">
            <span className="block text-[11px] text-muted-foreground">
              Employee EPF Share
            </span>
            <span className="mt-1 block font-mono text-lg font-bold text-foreground tabular-nums">
              {formatPaiseToRupees(totalEmployeeEpfPaise)}
            </span>
          </div>

          <div className="rounded-xl border border-border/60 bg-background/40 p-3.5">
            <span className="block text-[11px] text-muted-foreground">
              Employer EPF Match
            </span>
            <span className="mt-1 block font-mono text-lg font-bold text-primary tabular-nums">
              {formatPaiseToRupees(totalEmployerEpfPaise)}
            </span>
          </div>

          <div className="rounded-xl border border-violet-500/25 bg-violet-500/8 p-3.5">
            <span className="block text-[11px] text-violet-600 dark:text-violet-300">
              Combined EPF Corpus
            </span>
            <span className="mt-1 block font-mono text-lg font-bold text-violet-600 tabular-nums dark:text-violet-400">
              {formatPaiseToRupees(
                totalEmployeeEpfPaise + totalEmployerEpfPaise
              )}
            </span>
          </div>

          <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-3.5">
            <span className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-300">
              <Gift className="size-3" />
              Paid Variable Bonuses
            </span>
            <span className="mt-1 block font-mono text-lg font-bold text-amber-600 tabular-nums dark:text-amber-400">
              {formatPaiseToRupees(totalPaidBonusPaise)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
