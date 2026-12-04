"use client";

import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { StructureRevisionDialog } from "./structure-revision-dialog";
import { ProfileFormDialog } from "./profile-form-dialog";
import { EmploymentStatusBadge } from "./employment-status-badge";
import {
  COMPONENT_CATEGORY_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  formatCalendarDate,
  formatPaydaySchedule,
} from "./employment-formatters";
import type {
  AccountBalance,
  EmploymentProfile,
  SalaryStructure,
  SalaryStructureComponent,
} from "@/src/types/database.types";
import {
  Banknote,
  Building2,
  Calendar,
  Coins,
  CreditCard,
  ShieldCheck,
} from "lucide-react";

interface SalaryStructureViewProps {
  profiles: Array<
    EmploymentProfile & {
      activeStructure:
        | (SalaryStructure & { components: SalaryStructureComponent[] })
        | null;
    }
  >;
  accounts: AccountBalance[];
  selectedProfileId?: string;
  onSelectProfile?: (id: string) => void;
}

export function SalaryStructureView({
  profiles,
  accounts,
  selectedProfileId: controlledProfileId,
  onSelectProfile,
}: SalaryStructureViewProps) {
  const [internalProfileId, setInternalProfileId] = useState<string>(
    profiles[0]?.id || ""
  );

  const currentProfileId = controlledProfileId ?? internalProfileId;
  const handleProfileChange = (id: string) => {
    setInternalProfileId(id);
    onSelectProfile?.(id);
  };

  const activeProfile =
    profiles.find((p) => p.id === currentProfileId) || profiles[0] || null;
  const activeStructure = activeProfile?.activeStructure || null;
  const components = activeStructure?.components || [];

  const earnings = components.filter((c) => c.component_type === "earning");
  const deductions = components.filter((c) => c.component_type === "deduction");
  const benefits = components.filter(
    (c) => c.component_type === "employer_benefit"
  );

  const totalEarningsPaise = earnings.reduce(
    (acc, c) => acc + BigInt(c.monthly_amount_paise),
    BigInt(0)
  );
  const totalDeductionsPaise = deductions.reduce(
    (acc, c) => acc + BigInt(c.monthly_amount_paise),
    BigInt(0)
  );
  const totalBenefitsPaise = benefits.reduce(
    (acc, c) => acc + BigInt(c.monthly_amount_paise),
    BigInt(0)
  );
  const netMonthlyPaise =
    totalEarningsPaise >= totalDeductionsPaise
      ? totalEarningsPaise - totalDeductionsPaise
      : BigInt(0);
  const totalMonthlyCtcPaise = totalEarningsPaise + totalBenefitsPaise;

  const netPct =
    totalMonthlyCtcPaise > BigInt(0)
      ? Number((netMonthlyPaise * BigInt(1000)) / totalMonthlyCtcPaise) / 10
      : 0;
  const dedPct =
    totalMonthlyCtcPaise > BigInt(0)
      ? Number((totalDeductionsPaise * BigInt(1000)) / totalMonthlyCtcPaise) / 10
      : 0;
  const benPct =
    totalMonthlyCtcPaise > BigInt(0) ? Math.max(0, 100 - netPct - dedPct) : 0;

  if (!activeProfile) {
    return (
      <div className="glass-card rounded-2xl border border-dashed p-12 text-center">
        <Building2 className="mx-auto mb-3 size-10 text-muted-foreground" />
        <h3 className="text-base font-semibold text-foreground">
          No Employment Profile Found
        </h3>
        <p className="mx-auto mt-1 mb-4 max-w-sm text-xs text-muted-foreground">
          Add your current employer and salary structure to start tracking your salary, deductions, and EPF.
        </p>
        <ProfileFormDialog accounts={accounts} />
      </div>
    );
  }

  const receivingAccount = accounts.find(
    (a) => a.account_id === activeStructure?.receiving_account_id
  );

  return (
    <div className="space-y-6">
      {/* Employer Header & Summary Card */}
      <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-heading text-xl font-bold tracking-tight text-foreground">
                {activeProfile.company_name}
              </h2>
              <EmploymentStatusBadge status={activeProfile.status} />
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {EMPLOYMENT_TYPE_LABELS[activeProfile.employment_type] ||
                  activeProfile.employment_type}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {activeProfile.designation} • Joined{" "}
              {formatCalendarDate(activeProfile.start_date)}
              {activeProfile.end_date
                ? ` • Ended ${formatCalendarDate(activeProfile.end_date)}`
                : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {profiles.length > 1 && (
              <Select
                value={activeProfile.id}
                onValueChange={(val) => {
                  if (val) handleProfileChange(val);
                }}
              >
                <SelectTrigger className="h-8 min-w-[180px] text-xs">
                  <SelectValue placeholder="Switch employer">
                    {activeProfile.company_name}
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
            )}

            <StructureRevisionDialog
              profileId={activeProfile.id}
              activeStructure={activeStructure}
              accounts={accounts}
            />
          </div>
        </div>

        {/* Visual Compensation Summary Banner */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="block text-xs font-medium text-muted-foreground">
                Net Monthly Take-home Pay
              </span>
              <span className="mt-0.5 block font-mono text-2xl font-bold tracking-tight text-emerald-600 tabular-nums sm:text-3xl dark:text-emerald-400">
                {formatPaiseToRupees(netMonthlyPaise)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs">
              <div>
                <span className="block text-[11px] text-muted-foreground">
                  Monthly Gross
                </span>
                <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                  {formatPaiseToRupees(totalEarningsPaise)}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-muted-foreground">
                  Monthly Deductions
                </span>
                <span className="font-mono text-sm font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                  -{formatPaiseToRupees(totalDeductionsPaise)}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-muted-foreground">
                  Annual CTC (Est.)
                </span>
                <span className="font-mono text-sm font-bold text-primary tabular-nums">
                  {formatPaiseToRupees(totalMonthlyCtcPaise * BigInt(12))}
                </span>
              </div>
            </div>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-background/80">
            {netPct > 0 && (
              <div
                style={{ width: `${netPct}%` }}
                className="bg-emerald-500"
                title={`Take-home: ${netPct.toFixed(1)}%`}
              />
            )}
            {dedPct > 0 && (
              <div
                style={{ width: `${dedPct}%` }}
                className="bg-rose-500"
                title={`Deductions: ${dedPct.toFixed(1)}%`}
              />
            )}
            {benPct > 0 && (
              <div
                style={{ width: `${benPct}%` }}
                className="bg-violet-500"
                title={`Employer Benefits: ${benPct.toFixed(1)}%`}
              />
            )}
          </div>
        </div>

        {/* Payday & Linked Bank Account Bar */}
        {activeStructure && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/40 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="size-4 text-primary" />
              <span>
                Payday:{" "}
                <strong className="text-foreground">
                  {formatPaydaySchedule(
                    activeStructure.payday_type,
                    activeStructure.payday_day,
                    activeStructure.weekend_handling
                  )}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-2 text-muted-foreground">
              <CreditCard className="size-4 text-primary" />
              <span>
                Salary Account:{" "}
                <strong className="text-foreground">
                  {receivingAccount
                    ? `${receivingAccount.account_name} (${receivingAccount.currency})`
                    : "Not linked"}
                </strong>
              </span>
            </div>

            <div className="text-[11px] text-muted-foreground">
              Effective since {formatCalendarDate(activeStructure.effective_from)}
            </div>
          </div>
        )}
      </div>

      {/* 3-Column Itemized Payslip Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Earnings */}
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/60 bg-emerald-500/6 px-5 py-3.5">
            <span className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Coins className="size-4" />
              Earnings ({earnings.length})
            </span>
            <span className="font-mono text-xs font-bold text-foreground tabular-nums">
              {formatPaiseToRupees(totalEarningsPaise)}
            </span>
          </div>
          <div className="divide-y divide-border/50 p-4">
            {earnings.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
              >
                <div className="min-w-0">
                  <span className="block truncate font-medium text-foreground">
                    {e.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {COMPONENT_CATEGORY_LABELS[e.component_category] ||
                      e.component_category.replace("_", " ")}
                    {e.is_taxable ? " • Taxable" : " • Tax-exempt"}
                  </span>
                </div>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatPaiseToRupees(e.monthly_amount_paise)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Deductions */}
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/60 bg-rose-500/6 px-5 py-3.5">
            <span className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <Banknote className="size-4" />
              Deductions ({deductions.length})
            </span>
            <span className="font-mono text-xs font-bold text-rose-600 tabular-nums dark:text-rose-400">
              -{formatPaiseToRupees(totalDeductionsPaise)}
            </span>
          </div>
          <div className="divide-y divide-border/50 p-4">
            {deductions.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No recurring statutory deductions configured.
              </p>
            ) : (
              deductions.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                >
                  <div className="min-w-0">
                    <span className="block truncate font-medium text-foreground">
                      {d.name}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {COMPONENT_CATEGORY_LABELS[d.component_category] ||
                        d.component_category.replace("_", " ")}
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                    -{formatPaiseToRupees(d.monthly_amount_paise)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Employer Benefits */}
        <div className="glass-card rounded-2xl overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border/60 bg-violet-500/6 px-5 py-3.5">
              <span className="flex items-center gap-2 text-xs font-semibold text-violet-600 dark:text-violet-400">
                <ShieldCheck className="size-4" />
                Employer Benefits ({benefits.length})
              </span>
              <span className="font-mono text-xs font-bold text-violet-600 tabular-nums dark:text-violet-400">
                {formatPaiseToRupees(totalBenefitsPaise)}
              </span>
            </div>
            <div className="divide-y divide-border/50 p-4">
              {benefits.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No employer retirement benefits configured.
                </p>
              ) : (
                benefits.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="block truncate font-medium text-foreground">
                        {b.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {COMPONENT_CATEGORY_LABELS[b.component_category] ||
                          b.component_category.replace("_", " ")}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-violet-600 tabular-nums dark:text-violet-400">
                      {formatPaiseToRupees(b.monthly_amount_paise)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
          <p className="border-t border-border/50 bg-muted/20 px-4 py-2.5 text-[11px] text-muted-foreground">
            Employer benefits accrue to your EPF/retirement corpus and are not part of liquid bank take-home.
          </p>
        </div>
      </div>
    </div>
  );
}
