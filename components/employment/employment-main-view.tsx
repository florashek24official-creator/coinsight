"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  CreditCard,
  Layers,
  Loader2,
  PiggyBank,
  Plus,
  Sparkles,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { computePaydayDate } from "@/lib/employment/calculations";
import {
  generateSalaryPeriodAction,
  type EmploymentDashboardMetrics,
} from "@/lib/employment/actions";
import { EmploymentDashboardCards } from "./employment-dashboard-cards";
import { SalaryStructureView } from "./salary-structure-view";
import { MonthlySalaryRecordsView } from "./monthly-salary-records-view";
import { SalaryBonusView } from "./salary-bonus-view";
import { EpfManagementView } from "./epf-management-view";
import { CompensationAnalyticsView } from "./compensation-analytics-view";
import { ProfileFormDialog } from "./profile-form-dialog";
import { SalaryPaymentDialog } from "./salary-payment-dialog";
import { BonusFormDialog, BonusPaymentDialog } from "./salary-bonus-dialog";
import {
  BonusStatusBadge,
  EmploymentStatusBadge,
  SalaryPeriodStatusBadge,
} from "./employment-status-badge";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatCalendarDate,
  formatPaydaySchedule,
  formatPeriodMonth,
} from "./employment-formatters";
import type {
  AccountBalance,
  EmploymentProfile,
  EpfAccountSummary,
  EpfContribution,
  EpfInterest,
  EpfWithdrawal,
  SalaryBonus,
  SalaryPayment,
  SalaryPeriodSummary,
  SalaryStructure,
  SalaryStructureComponent,
} from "@/src/types/database.types";

type EmploymentTabKey =
  | "overview"
  | "payroll"
  | "structure"
  | "bonuses"
  | "epf"
  | "analytics";

export type ProfileWithActiveStructure = EmploymentProfile & {
  activeStructure:
    | (SalaryStructure & { components: SalaryStructureComponent[] })
    | null;
};

interface EmploymentMainViewProps {
  metrics: EmploymentDashboardMetrics;
  profiles: ProfileWithActiveStructure[];
  periods: SalaryPeriodSummary[];
  bonuses: SalaryBonus[];
  epfAccounts: EpfAccountSummary[];
  epfContributions: EpfContribution[];
  epfWithdrawals: EpfWithdrawal[];
  epfInterests: EpfInterest[];
  payments: Array<
    SalaryPayment & {
      accounts: { name: string; currency: string } | null;
    }
  >;
  accounts: AccountBalance[];
}

export function EmploymentMainView({
  metrics,
  profiles,
  periods,
  bonuses,
  epfAccounts,
  epfContributions,
  epfWithdrawals,
  epfInterests,
  payments,
  accounts,
}: EmploymentMainViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<EmploymentTabKey>("overview");
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    profiles[0]?.id || ""
  );
  const [isGeneratingCurrent, setIsGeneratingCurrent] = useState(false);

  const activeProfile =
    profiles.find((p) => p.id === selectedProfileId) || profiles[0] || null;

  const currentYearMonth = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  const nextYearMonth = useMemo(() => {
    const now = new Date();
    const y = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    const m = now.getMonth() === 11 ? 1 : now.getMonth() + 2;
    return `${y}-${String(m).padStart(2, "0")}`;
  }, []);

  // Pending / unsettled salary periods (sorted oldest due first so user clears overdue first)
  const unsettledPeriods = useMemo(() => {
    return periods
      .filter(
        (p) =>
          p.outstanding_paise > 0 &&
          p.status !== "paid" &&
          p.status !== "skipped" &&
          p.status !== "cancelled"
      )
      .sort((a, b) => a.period_month.localeCompare(b.period_month));
  }, [periods]);

  const pendingBonuses = useMemo(
    () => bonuses.filter((b) => b.status === "pending"),
    [bonuses]
  );

  // Check if active profile has current month's period generated
  const hasCurrentMonthPeriod = useMemo(() => {
    if (!activeProfile) return false;
    return periods.some(
      (p) =>
        p.employment_profile_id === activeProfile.id &&
        p.period_month === currentYearMonth
    );
  }, [activeProfile, periods, currentYearMonth]);

  const handleGenerateCurrentMonth = async () => {
    if (!activeProfile) return;
    setIsGeneratingCurrent(true);
    try {
      const res = await generateSalaryPeriodAction(
        activeProfile.id,
        currentYearMonth
      );
      if (!res.success) {
        toast.error(res.error || "Could not generate payslip for this month.");
        return;
      }
      toast.success(
        `${formatPeriodMonth(currentYearMonth)} payslip generated!`
      );
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to generate payslip."
      );
    } finally {
      setIsGeneratingCurrent(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Guided First-Time Onboarding Empty State (Zero Clutter)
  // ---------------------------------------------------------------------------
  if (profiles.length === 0) {
    return (
      <section
        aria-label="Employment setup onboarding"
        className="glass-card relative overflow-hidden rounded-3xl p-6 sm:p-10"
      >
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary shadow-xs">
            <Briefcase className="size-7" aria-hidden="true" />
          </div>

          <h2 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Set up your salary &amp; benefits in under a minute
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Connect your compensation structure to your bank accounts so monthly payslips, tax deductions, bonuses, and EPF retirement contributions stay reconciled automatically.
          </p>

          {/* 3-Step Visual Guide */}
          <div className="mt-8 grid grid-cols-1 gap-4 text-left sm:grid-cols-3">
            <div className="rounded-2xl border border-border/70 bg-background/50 p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 font-mono text-xs font-bold text-primary">
                  1
                </span>
                <h3 className="text-xs font-semibold text-foreground">
                  Define Salary Structure
                </h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Add your employer, payday schedule, earnings (Basic, HRA, Allowances), and statutory deductions.
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/50 p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  2
                </span>
                <h3 className="text-xs font-semibold text-foreground">
                  Confirm Monthly Deposits
                </h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Auto-generate monthly payslips, adjust single months for LOP or arrears, and record bank credits in one click.
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/50 p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 font-mono text-xs font-bold text-violet-600 dark:text-violet-400">
                  3
                </span>
                <h3 className="text-xs font-semibold text-foreground">
                  Track EPF &amp; Bonuses
                </h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Monitor your employee + employer EPF corpus separately from liquid cash, plus annual bonuses and increments.
              </p>
            </div>
          </div>

          {accounts.length === 0 && (
            <div className="mx-auto mt-6 flex max-w-lg flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-left text-xs text-amber-700 dark:text-amber-300">
              <span>
                Tip: Add a bank account first if you want salary deposits linked directly to your account balance.
              </span>
              <Link
                href="/accounts"
                className="font-semibold underline underline-offset-2 hover:opacity-80"
              >
                Add Account &rarr;
              </Link>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <ProfileFormDialog
              accounts={accounts}
              trigger={
                <Button size="lg" className="gap-2 rounded-xl px-6 font-semibold shadow-sm">
                  <Plus className="size-4" />
                  Set Up Employment Profile
                </Button>
              }
            />
          </div>
        </div>
      </section>
    );
  }

  // Active structure calculations for Overview visual breakdown
  const activeStructure = activeProfile?.activeStructure || null;
  const structComponents = activeStructure?.components || [];
  const structEarningsPaise = structComponents
    .filter((c) => c.component_type === "earning")
    .reduce((acc, c) => acc + BigInt(c.monthly_amount_paise), BigInt(0));
  const structDeductionsPaise = structComponents
    .filter((c) => c.component_type === "deduction")
    .reduce((acc, c) => acc + BigInt(c.monthly_amount_paise), BigInt(0));
  const structBenefitsPaise = structComponents
    .filter((c) => c.component_type === "employer_benefit")
    .reduce((acc, c) => acc + BigInt(c.monthly_amount_paise), BigInt(0));
  const structNetPaise =
    structEarningsPaise >= structDeductionsPaise
      ? structEarningsPaise - structDeductionsPaise
      : BigInt(0);
  const structTotalCtcMonthlyPaise = structEarningsPaise + structBenefitsPaise;

  const netPct =
    structTotalCtcMonthlyPaise > BigInt(0)
      ? Number((structNetPaise * BigInt(1000)) / structTotalCtcMonthlyPaise) / 10
      : 0;
  const dedPct =
    structTotalCtcMonthlyPaise > BigInt(0)
      ? Number((structDeductionsPaise * BigInt(1000)) / structTotalCtcMonthlyPaise) / 10
      : 0;
  const benPct =
    structTotalCtcMonthlyPaise > BigInt(0)
      ? Math.max(0, 100 - netPct - dedPct)
      : 0;

  const receivingAccount = accounts.find(
    (a) => a.account_id === activeStructure?.receiving_account_id
  );

  const nextPaydayStr = activeStructure
    ? computePaydayDate(
        hasCurrentMonthPeriod ? nextYearMonth : currentYearMonth,
        activeStructure.payday_type,
        activeStructure.payday_day ?? 1,
        activeStructure.weekend_handling
      )
    : null;

  const primaryUnsettled = unsettledPeriods[0] || null;
  const totalEpfBalancePaise = epfAccounts.reduce(
    (acc, a) => acc + BigInt(a.total_current_balance_paise || 0),
    BigInt(0)
  );

  const NAV_TABS: Array<{
    key: EmploymentTabKey;
    label: string;
    icon: typeof Briefcase;
    badge?: number;
    badgeTone?: "amber" | "default";
  }> = [
    {
      key: "overview",
      label: "Overview",
      icon: Briefcase,
    },
    {
      key: "payroll",
      label: "Monthly Payroll",
      icon: CalendarCheck2,
      badge: unsettledPeriods.length > 0 ? unsettledPeriods.length : periods.length,
      badgeTone: unsettledPeriods.length > 0 ? "amber" : "default",
    },
    {
      key: "structure",
      label: "Salary Structure",
      icon: Layers,
    },
    {
      key: "bonuses",
      label: "Bonuses",
      icon: Award,
      badge: pendingBonuses.length > 0 ? pendingBonuses.length : bonuses.length,
      badgeTone: pendingBonuses.length > 0 ? "amber" : "default",
    },
    {
      key: "epf",
      label: "EPF & Retirement",
      icon: PiggyBank,
    },
    {
      key: "analytics",
      label: "Analytics",
      icon: BarChart3,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Active Employer Bar & Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          {profiles.length > 1 && activeProfile ? (
            <Select
              value={activeProfile.id}
              onValueChange={(val) => {
                if (val) setSelectedProfileId(val);
              }}
            >
              <SelectTrigger className="h-9 min-w-[220px] rounded-xl bg-card text-xs font-semibold">
                <SelectValue placeholder="Switch employer">
                  <span className="flex items-center gap-2">
                    <Building2 className="size-3.5 text-primary" />
                    <span>{activeProfile.company_name}</span>
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {profiles.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.company_name} ({p.designation})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : activeProfile ? (
            <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-card/70 px-3 py-1.5 text-xs">
              <Building2 className="size-3.5 text-primary" aria-hidden="true" />
              <span className="font-semibold text-foreground">
                {activeProfile.company_name}
              </span>
              <span className="text-muted-foreground">•</span>
              <span className="text-muted-foreground">
                {activeProfile.designation}
              </span>
              <EmploymentStatusBadge status={activeProfile.status} />
            </div>
          ) : null}

          {activeStructure && (
            <span className="hidden items-center gap-1.5 rounded-xl border border-border/60 bg-muted/30 px-2.5 py-1.5 text-[11px] text-muted-foreground xl:inline-flex">
              <CalendarClock className="size-3.5 text-primary" />
              {formatPaydaySchedule(
                activeStructure.payday_type,
                activeStructure.payday_day,
                activeStructure.weekend_handling
              )}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <BonusFormDialog
            profiles={profiles}
            trigger={
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <Sparkles className="size-3.5 text-amber-500" />
                Record Bonus
              </Button>
            }
          />
          <ProfileFormDialog
            accounts={accounts}
            trigger={
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <Plus className="size-3.5" />
                Add Employer
              </Button>
            }
          />
        </div>
      </div>

      {/* KPI Summary Cards */}
      <EmploymentDashboardCards metrics={metrics} />

      {/* Clean Pill Section Navigation */}
      <nav
        aria-label="Employment sections"
        className="glass-card flex flex-wrap items-center gap-1.5 rounded-2xl p-2"
      >
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-all",
                isActive
                  ? "border-primary/35 bg-primary/15 text-foreground shadow-2xs"
                  : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <Icon
                className={cn(
                  "size-3.5",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
              {typeof tab.badge === "number" && tab.badge > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold tabular-nums",
                    tab.badgeTone === "amber"
                      ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                      : "bg-background/80 text-muted-foreground"
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* =================================================================== */}
      {/* 1. OVERVIEW COMMAND CENTER                                          */}
      {/* =================================================================== */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Smart Actionable Payday Banner */}
          {primaryUnsettled ? (
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/8 p-4 sm:flex-row sm:items-center sm:p-5">
              <div className="flex items-start gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Wallet className="size-5" />
                </span>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {formatPeriodMonth(primaryUnsettled.period_month)} Salary Ready to Confirm
                    </h3>
                    <SalaryPeriodStatusBadge
                      status={primaryUnsettled.status}
                      isOverdue={primaryUnsettled.is_overdue}
                    />
                    {unsettledPeriods.length > 1 && (
                      <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                        +{unsettledPeriods.length - 1} more pending
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {primaryUnsettled.company_name} • Expected payday{" "}
                    <strong className="text-foreground">
                      {formatCalendarDate(primaryUnsettled.expected_payday)}
                    </strong>{" "}
                    • Outstanding{" "}
                    <strong className="font-mono text-amber-600 dark:text-amber-400">
                      {formatPaiseToRupees(primaryUnsettled.outstanding_paise)}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab("payroll")}
                  className="text-xs"
                >
                  Inspect Payslip
                </Button>
                <SalaryPaymentDialog
                  period={primaryUnsettled}
                  accounts={accounts}
                />
              </div>
            </div>
          ) : activeProfile &&
            activeProfile.status === "active" &&
            !hasCurrentMonthPeriod ? (
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-primary/25 bg-primary/8 p-4 sm:flex-row sm:items-center sm:p-5">
              <div className="flex items-start gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
                  <CalendarPlus className="size-5" />
                </span>
                <div className="space-y-0.5">
                  <h3 className="text-sm font-semibold text-foreground">
                    Generate {formatPeriodMonth(currentYearMonth)} Payslip
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Create this month&apos;s expected salary record ({formatPaiseToRupees(structNetPaise)} net take-home) so you can adjust components or confirm bank deposit on payday.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleGenerateCurrentMonth}
                  disabled={isGeneratingCurrent}
                  className="gap-1.5 text-xs"
                >
                  {isGeneratingCurrent ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <CalendarPlus className="size-3.5" />
                  )}
                  Generate {formatPeriodMonth(currentYearMonth, "short")} Payslip
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/6 p-4 sm:flex-row sm:items-center sm:p-5">
              <div className="flex items-start gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="size-5" />
                </span>
                <div className="space-y-0.5">
                  <h3 className="text-sm font-semibold text-foreground">
                    All generated payslips are settled
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {nextPaydayStr ? (
                      <>
                        Next scheduled payday:{" "}
                        <strong className="text-foreground">
                          {formatCalendarDate(nextPaydayStr)}
                        </strong>
                      </>
                    ) : (
                      "Your salary ledger is up to date"
                    )}
                    {receivingAccount && (
                      <>
                        {" "}
                        • Credited to{" "}
                        <strong className="text-foreground">
                          {receivingAccount.account_name}
                        </strong>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab("payroll")}
                className="gap-1.5 self-end text-xs sm:self-center"
              >
                Open Payroll Ledger
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          )}

          {/* Main 2-Column Overview Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Package Breakdown + Recent Payslips */}
            <div className="space-y-6 lg:col-span-7">
              {/* Active Package Split Card */}
              {activeProfile && (
                <div className="glass-card rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-foreground">
                          Monthly Compensation Split
                        </h3>
                        <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {EMPLOYMENT_TYPE_LABELS[activeProfile.employment_type] ||
                            activeProfile.employment_type}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {activeProfile.company_name} • Est. Annual CTC{" "}
                        <strong className="font-mono text-foreground">
                          {formatPaiseToRupees(
                            structTotalCtcMonthlyPaise * BigInt(12)
                          )}
                        </strong>
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setActiveTab("structure")}
                      className="h-8 gap-1 text-xs text-primary"
                    >
                      View Structure
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </div>

                  {/* Stacked Proportion Bar */}
                  <div className="space-y-2">
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                      {netPct > 0 && (
                        <div
                          style={{ width: `${netPct}%` }}
                          className="bg-emerald-500 transition-all"
                          title={`Net Take-home (${netPct.toFixed(1)}%)`}
                        />
                      )}
                      {dedPct > 0 && (
                        <div
                          style={{ width: `${dedPct}%` }}
                          className="bg-rose-500 transition-all"
                          title={`Deductions (${dedPct.toFixed(1)}%)`}
                        />
                      )}
                      {benPct > 0 && (
                        <div
                          style={{ width: `${benPct}%` }}
                          className="bg-violet-500 transition-all"
                          title={`Employer Benefits (${benPct.toFixed(1)}%)`}
                        />
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
                      <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="size-2 rounded-full bg-emerald-500" />
                          Net Take-home ({netPct.toFixed(0)}%)
                        </div>
                        <p className="mt-1 font-mono text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                          {formatPaiseToRupees(structNetPaise)}
                        </p>
                      </div>

                      <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="size-2 rounded-full bg-rose-500" />
                          Deductions ({dedPct.toFixed(0)}%)
                        </div>
                        <p className="mt-1 font-mono text-sm font-bold text-rose-600 tabular-nums dark:text-rose-400">
                          -{formatPaiseToRupees(structDeductionsPaise)}
                        </p>
                      </div>

                      <div className="rounded-xl border border-border/60 bg-background/40 p-3">
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="size-2 rounded-full bg-violet-500" />
                          Employer EPF/Benefits
                        </div>
                        <p className="mt-1 font-mono text-sm font-bold text-violet-600 tabular-nums dark:text-violet-400">
                          {formatPaiseToRupees(structBenefitsPaise)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Payday & Bank Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <CreditCard className="size-3.5 text-primary" />
                      Bank:{" "}
                      <strong className="text-foreground">
                        {receivingAccount
                          ? receivingAccount.account_name
                          : "Not linked"}
                      </strong>
                    </span>
                    <span>
                      Started {formatCalendarDate(activeProfile.start_date)}
                    </span>
                  </div>
                </div>
              )}

              {/* Recent Monthly Payslips Preview */}
              <div className="glass-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Recent Monthly Payslips
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Latest generated salary periods and deposit status
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab("payroll")}
                    className="h-8 gap-1 text-xs text-primary"
                  >
                    View all ({periods.length})
                    <ArrowRight className="size-3.5" />
                  </Button>
                </div>

                {periods.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border/70 bg-background/40 p-6 text-center">
                    <p className="text-xs text-muted-foreground">
                      No monthly payslips generated yet. Generate this month&apos;s payslip above or sync past months in Monthly Payroll.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border/60 rounded-xl border border-border/60 bg-background/30">
                    {periods.slice(0, 4).map((period) => (
                      <div
                        key={period.salary_period_id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-foreground">
                              {formatPeriodMonth(period.period_month)}
                            </span>
                            <SalaryPeriodStatusBadge
                              status={period.status}
                              isOverdue={period.is_overdue}
                            />
                            {period.is_overridden && (
                              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                                Adjusted
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {period.company_name} • Payday{" "}
                            {formatCalendarDate(period.expected_payday)}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                              {formatPaiseToRupees(period.net_salary_paise)}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              Gross {formatPaiseToRupees(period.gross_salary_paise)}
                            </p>
                          </div>

                          {period.status !== "paid" &&
                            period.status !== "skipped" &&
                            period.status !== "cancelled" && (
                              <SalaryPaymentDialog
                                period={period}
                                accounts={accounts}
                                trigger={
                                  <Button size="sm" className="h-7 px-2.5 text-xs">
                                    Confirm
                                  </Button>
                                }
                              />
                            )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: EPF Snapshot + Bonuses */}
            <div className="space-y-6 lg:col-span-5">
              {/* EPF Retirement Card */}
              <div className="glass-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex size-8 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-500">
                      <PiggyBank className="size-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">
                        EPF Retirement Passbook
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        {epfAccounts.length > 0
                          ? epfAccounts[0].establishment_name
                          : "Long-term statutory savings"}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab("epf")}
                    className="h-8 gap-1 text-xs text-primary"
                  >
                    Manage
                    <ArrowRight className="size-3.5" />
                  </Button>
                </div>

                {epfAccounts.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border/70 bg-background/40 p-4 text-xs text-muted-foreground">
                    No EPF account linked yet. Add an employer profile with EPF enabled to track passbook contributions.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-violet-500/20 bg-violet-500/8 p-3.5">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Total Accumulated Corpus
                      </span>
                      <p className="mt-0.5 font-mono text-xl font-bold text-violet-600 tabular-nums dark:text-violet-400">
                        {formatPaiseToRupees(totalEpfBalancePaise)}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span>
                          Employee:{" "}
                          <strong className="font-mono text-foreground">
                            {formatPaiseToRupees(
                              metrics.employeeEpfContributionTotalPaise
                            )}
                          </strong>
                        </span>
                        <span>
                          Employer:{" "}
                          <strong className="font-mono text-foreground">
                            {formatPaiseToRupees(
                              metrics.employerEpfContributionTotalPaise
                            )}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {epfAccounts[0]?.uan && (
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>UAN</span>
                        <span className="font-mono font-medium text-foreground">
                          {epfAccounts[0].uan}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Variable Pay & Bonuses Card */}
              <div className="glass-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex size-8 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-500">
                      <Award className="size-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">
                        Bonuses &amp; Incentives
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        Variable payouts &amp; expected incentives
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab("bonuses")}
                    className="h-8 gap-1 text-xs text-primary"
                  >
                    View all
                    <ArrowRight className="size-3.5" />
                  </Button>
                </div>

                {bonuses.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border/70 bg-background/40 p-5 text-center space-y-2.5">
                    <p className="text-xs text-muted-foreground">
                      Track performance bonuses, joining payouts, commissions, or arrears.
                    </p>
                    <BonusFormDialog
                      profiles={profiles}
                      trigger={
                        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                          <Plus className="size-3.5" />
                          Add Bonus
                        </Button>
                      }
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-border/60 rounded-xl border border-border/60 bg-background/30">
                    {bonuses.slice(0, 3).map((bonus) => (
                      <div
                        key={bonus.id}
                        className="flex items-center justify-between gap-2.5 p-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-xs font-semibold text-foreground">
                              {bonus.title}
                            </span>
                            <BonusStatusBadge status={bonus.status} />
                          </div>
                          <p className="mt-0.5 text-[11px] capitalize text-muted-foreground">
                            {bonus.bonus_type.replace("_", " ")} •{" "}
                            {formatCalendarDate(bonus.expected_date)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                            {formatPaiseToRupees(bonus.amount_paise)}
                          </span>
                          {bonus.status === "pending" && (
                            <BonusPaymentDialog
                              bonus={bonus}
                              accounts={accounts}
                              trigger={
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-[11px]"
                                >
                                  Confirm
                                </Button>
                              }
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 2. MONTHLY PAYROLL, PAYSLIP INSPECTOR, LEDGER & DEDUCTIONS          */}
      {/* =================================================================== */}
      {activeTab === "payroll" && (
        <MonthlySalaryRecordsView
          periods={periods}
          profiles={profiles}
          accounts={accounts}
          payments={payments}
        />
      )}

      {/* =================================================================== */}
      {/* 3. SALARY STRUCTURE & REVISIONS                                     */}
      {/* =================================================================== */}
      {activeTab === "structure" && (
        <SalaryStructureView
          profiles={profiles}
          accounts={accounts}
          selectedProfileId={activeProfile?.id}
          onSelectProfile={setSelectedProfileId}
        />
      )}

      {/* =================================================================== */}
      {/* 4. BONUSES & INCENTIVES                                             */}
      {/* =================================================================== */}
      {activeTab === "bonuses" && (
        <SalaryBonusView
          bonuses={bonuses}
          profiles={profiles}
          accounts={accounts}
        />
      )}

      {/* =================================================================== */}
      {/* 5. EPF & RETIREMENT                                                 */}
      {/* =================================================================== */}
      {activeTab === "epf" && (
        <EpfManagementView
          accounts={epfAccounts}
          contributions={epfContributions}
          withdrawals={epfWithdrawals}
          interestList={epfInterests}
          bankAccounts={accounts}
          activeStructure={activeStructure}
        />
      )}

      {/* =================================================================== */}
      {/* 6. ANALYTICS                                                        */}
      {/* =================================================================== */}
      {activeTab === "analytics" && (
        <CompensationAnalyticsView
          periods={periods}
          bonuses={bonuses}
          epfAccounts={epfAccounts}
        />
      )}
    </div>
  );
}
