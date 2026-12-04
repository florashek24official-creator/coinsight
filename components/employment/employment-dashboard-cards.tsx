"use client";

import {
  AlertCircle,
  Banknote,
  Briefcase,
  CheckCircle2,
  PiggyBank,
  Sparkles,
} from "lucide-react";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { EmploymentDashboardMetrics } from "@/lib/employment/actions";

interface EmploymentDashboardCardsProps {
  metrics: EmploymentDashboardMetrics;
}

export function EmploymentDashboardCards({
  metrics,
}: EmploymentDashboardCardsProps) {
  const totalEpfPaise =
    metrics.employeeEpfContributionTotalPaise +
    metrics.employerEpfContributionTotalPaise;
  const hasOutstanding = metrics.outstandingSalaryPaise > BigInt(0);

  return (
    <section aria-label="Compensation overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Monthly Take-home Pay */}
      <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Monthly Take-home
          </span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <Briefcase className="size-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-2 font-mono text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
          {formatPaiseToRupees(metrics.expectedMonthlyNetPaise)}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          <span>Expected net credit</span>
          <span className="font-mono font-medium text-foreground tabular-nums">
            Gross {formatPaiseToRupees(metrics.currentMonthlyGrossPaise)}
          </span>
        </div>
      </div>

      {/* 2. Salary Received YTD */}
      <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Received This Year (YTD)
          </span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
            <Banknote className="size-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-2 font-mono text-xl font-bold tracking-tight text-emerald-600 tabular-nums sm:text-2xl dark:text-emerald-400">
          {formatPaiseToRupees(metrics.totalSalaryReceivedYtdPaise)}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          <span>Confirmed bank deposits</span>
          {metrics.totalBonusReceivedYtdPaise > BigInt(0) && (
            <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
              <Sparkles className="size-3" />
              +{formatPaiseToRupees(metrics.totalBonusReceivedYtdPaise)} bonus
            </span>
          )}
        </div>
      </div>

      {/* 3. Pending / Outstanding Salary */}
      <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Pending Disbursement
          </span>
          <span
            className={
              hasOutstanding
                ? "flex size-8 shrink-0 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-500"
                : "flex size-8 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500"
            }
          >
            {hasOutstanding ? (
              <AlertCircle className="size-4" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
          </span>
        </div>
        <p
          className={`mt-2 font-mono text-xl font-bold tracking-tight tabular-nums sm:text-2xl ${
            hasOutstanding
              ? "text-amber-600 dark:text-amber-400"
              : "text-foreground"
          }`}
        >
          {formatPaiseToRupees(metrics.outstandingSalaryPaise)}
        </p>
        <p className="mt-2 text-[11px] text-muted-foreground">
          {hasOutstanding
            ? "Unsettled payslip balance ready to confirm"
            : "All generated payslips are settled"}
        </p>
      </div>

      {/* 4. Total EPF Retirement Corpus */}
      <div className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            EPF Retirement Corpus
          </span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-500">
            <PiggyBank className="size-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-2 font-mono text-xl font-bold tracking-tight text-violet-600 tabular-nums sm:text-2xl dark:text-violet-400">
          {formatPaiseToRupees(totalEpfPaise)}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          <span className="font-mono tabular-nums">
            You: {formatPaiseToRupees(metrics.employeeEpfContributionTotalPaise)}
          </span>
          <span className="font-mono tabular-nums">
            Employer: {formatPaiseToRupees(metrics.employerEpfContributionTotalPaise)}
          </span>
        </div>
      </div>
    </section>
  );
}
