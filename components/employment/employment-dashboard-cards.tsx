"use client";

import { formatPaiseToRupees } from "@/lib/finance/money";
import type { EmploymentDashboardMetrics } from "@/lib/employment/actions";
import { cn } from "@/lib/utils";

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
    <section
      aria-label="Compensation overview"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Monthly Take-home */}
      <div className="glass-card rounded-2xl p-4 sm:p-5">
        <p className="text-xs font-medium text-muted-foreground">
          Monthly Take-Home
        </p>
        <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {formatPaiseToRupees(metrics.expectedMonthlyNetPaise)}
        </p>
        <p className="mt-3 text-[11px] text-muted-foreground">
          Gross: {formatPaiseToRupees(metrics.currentMonthlyGrossPaise)}
        </p>
      </div>

      {/* 2. Received This Year */}
      <div className="glass-card rounded-2xl p-4 sm:p-5">
        <p className="text-xs font-medium text-muted-foreground">
          Received This Year
        </p>
        <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
          {formatPaiseToRupees(metrics.totalSalaryReceivedYtdPaise)}
        </p>
        <p className="mt-3 text-[11px] text-muted-foreground">
          {metrics.totalBonusReceivedYtdPaise > BigInt(0)
            ? `+${formatPaiseToRupees(metrics.totalBonusReceivedYtdPaise)} bonus`
            : "Confirmed bank deposits"}
        </p>
      </div>

      {/* 3. Pending Salary */}
      <div
        className={cn(
          "glass-card rounded-2xl p-4 sm:p-5",
          hasOutstanding && "border-amber-500/35"
        )}
      >
        <p className="text-xs font-medium text-muted-foreground">
          Pending Salary
        </p>
        <p
          className={cn(
            "mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums",
            hasOutstanding
              ? "text-amber-600 dark:text-amber-400"
              : "text-foreground"
          )}
        >
          {formatPaiseToRupees(metrics.outstandingSalaryPaise)}
        </p>
        <p className="mt-3 text-[11px] text-muted-foreground">
          {hasOutstanding ? "Ready to confirm" : "All payslips settled"}
        </p>
      </div>

      {/* 4. EPF Corpus */}
      <div className="glass-card rounded-2xl p-4 sm:p-5">
        <p className="text-xs font-medium text-muted-foreground">
          EPF Corpus
        </p>
        <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-primary tabular-nums">
          {formatPaiseToRupees(totalEpfPaise)}
        </p>
        <p className="mt-3 text-[11px] text-muted-foreground">
          You {formatPaiseToRupees(metrics.employeeEpfContributionTotalPaise)} •
          Employer{" "}
          {formatPaiseToRupees(metrics.employerEpfContributionTotalPaise)}
        </p>
      </div>
    </section>
  );
}
