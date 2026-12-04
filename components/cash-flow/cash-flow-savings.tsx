"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPaiseToRupees, parsePaiseNumericToBigInt } from "@/lib/finance/money";
import type { SavingsAnalysisData } from "@/lib/cash-flow/types";
import { PiggyBank, ShieldCheck, Target, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

interface CashFlowSavingsProps {
  savings: SavingsAnalysisData;
}

export function CashFlowSavings({ savings }: CashFlowSavingsProps) {
  const opRetained = parsePaiseNumericToBigInt(savings.operatingCashRetainedPaise);
  const finAdjusted = parsePaiseNumericToBigInt(
    savings.financingAdjustedCashRetainedPaise
  );

  const chartData = savings.monthlySavingsSeries.map((pt) => ({
    month: pt.label,
    Retained: Number(parsePaiseNumericToBigInt(pt.operatingRetainedPaise) / BigInt(100)),
    Rate: pt.savingsRatePercent,
  }));

  return (
    <div className="space-y-6">
      {/* Savings KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Operating Cash Retained
            </span>
            <Wallet className="size-4 text-emerald-500" />
          </div>
          <p
            className={cn(
              "mt-2 font-mono text-2xl font-bold tabular-nums",
              opRetained >= BigInt(0)
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            )}
          >
            {opRetained > BigInt(0) ? "+" : ""}
            {formatPaiseToRupees(savings.operatingCashRetainedPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Operating Inflows minus Operating Outflows
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Operating Savings Rate
            </span>
            <Target className="size-4 text-primary" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-primary tabular-nums">
            {savings.savingsRatePercent.toFixed(1)}%
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Share of operating income retained
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Financing-Adjusted Retained
            </span>
            <ShieldCheck className="size-4 text-violet-500" />
          </div>
          <p
            className={cn(
              "mt-2 font-mono text-2xl font-bold tabular-nums",
              finAdjusted >= BigInt(0)
                ? "text-foreground"
                : "text-rose-600 dark:text-rose-400"
            )}
          >
            {finAdjusted > BigInt(0) ? "+" : ""}
            {formatPaiseToRupees(savings.financingAdjustedCashRetainedPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Includes loan principal inflows &amp; repayments ({savings.financingAdjustedSavingsRatePercent.toFixed(1)}%)
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Goal Allocations (Period)
            </span>
            <PiggyBank className="size-4 text-teal-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-teal-600 tabular-nums dark:text-teal-400">
            {formatPaiseToRupees(savings.goalContributionsInPeriodPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Withdrawals: {formatPaiseToRupees(savings.goalWithdrawalsInPeriodPaise)}
          </p>
        </div>
      </div>

      {/* Monthly Savings Trend + Non-Liquid EPF */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-card rounded-2xl p-5 space-y-3 lg:col-span-7">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Monthly Liquid Savings Trend
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Operating cash retained after living expenses (excludes internal transfers)
            </p>
          </div>
          {chartData.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-border/70 text-xs text-muted-foreground">
              No monthly savings data in this range.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <ReferenceLine y={0} stroke="var(--border)" />
                  <Tooltip
                    formatter={(val: unknown) => [
                      `₹${Number(val).toLocaleString("en-IN")}`,
                      "Cash Retained",
                    ]}
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      color: "var(--popover-foreground)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      border: "1px solid var(--border)",
                    }}
                  />
                  <Bar dataKey="Retained" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Non-Liquid EPF Retirement Accumulation */}
        <div className="glass-card rounded-2xl p-5 space-y-4 lg:col-span-5">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Non-Liquid Retirement Accumulation (EPF)
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Tracked separately from liquid cash savings until withdrawn
            </p>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-violet-500/25 bg-violet-500/8 p-3.5">
              <span className="text-[11px] text-muted-foreground">
                Total EPF Corpus
              </span>
              <p className="mt-0.5 font-mono text-xl font-bold text-violet-600 tabular-nums dark:text-violet-400">
                {formatPaiseToRupees(savings.epfTotalCorpusPaise)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <span className="block text-[11px] text-muted-foreground">
                  Employee + VPF (Period)
                </span>
                <span className="mt-1 block font-mono font-bold text-foreground tabular-nums">
                  {formatPaiseToRupees(savings.epfEmployeePeriodPaise)}
                </span>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                <span className="block text-[11px] text-muted-foreground">
                  Employer Share (Period)
                </span>
                <span className="mt-1 block font-mono font-bold text-foreground tabular-nums">
                  {formatPaiseToRupees(savings.epfEmployerPeriodPaise)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-background/40 p-3 text-xs">
              <span className="text-muted-foreground">EPF Interest Credited (Period)</span>
              <span className="font-mono font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                {formatPaiseToRupees(savings.epfInterestCreditedPaise)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Savings Goals Progress */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-foreground">
          Savings Goals Progress
        </h3>
        {savings.goals.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border/70 p-6 text-center text-xs text-muted-foreground">
            No savings goals configured yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {savings.goals.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-border/60 bg-background/40 p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">{g.name}</span>
                  <span className="font-mono text-[11px] text-primary">
                    {g.progressPercent.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-teal-500"
                    style={{ width: `${g.progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="font-mono">
                    {formatPaiseToRupees(g.savedAmountPaise)} /{" "}
                    {formatPaiseToRupees(g.targetAmountPaise)}
                  </span>
                  <span>
                    +{formatPaiseToRupees(g.periodContributionPaise)} in period
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
