"use client";

import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { EpfContributionStatusBadge } from "./employment-status-badge";
import { EpfContributionDialog } from "./epf-contribution-dialog";
import { EpfWithdrawalDialog } from "./epf-withdrawal-dialog";
import { formatCalendarDate, formatPeriodMonth } from "./employment-formatters";
import type {
  AccountBalance,
  EpfAccountSummary,
  EpfContribution,
  EpfInterest,
  EpfWithdrawal,
  SalaryStructure,
  SalaryStructureComponent,
} from "@/src/types/database.types";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Percent,
  PiggyBank,
  ShieldCheck,
} from "lucide-react";

type EpfSubTab = "contributions" | "withdrawals" | "interest";

interface EpfManagementViewProps {
  accounts: EpfAccountSummary[];
  contributions: EpfContribution[];
  withdrawals: EpfWithdrawal[];
  interestList: EpfInterest[];
  bankAccounts: AccountBalance[];
  activeStructure?:
    | (SalaryStructure & { components: SalaryStructureComponent[] })
    | null;
}

export function EpfManagementView({
  accounts,
  contributions,
  withdrawals,
  interestList,
  bankAccounts,
  activeStructure,
}: EpfManagementViewProps) {
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    accounts[0]?.epf_account_id || ""
  );
  const [subTab, setSubTab] = useState<EpfSubTab>("contributions");

  const activeAccount =
    accounts.find((a) => a.epf_account_id === selectedAccountId) ||
    accounts[0] ||
    null;

  if (!activeAccount) {
    return (
      <div className="glass-card rounded-2xl border border-dashed p-12 text-center">
        <PiggyBank className="mx-auto mb-3 size-10 text-muted-foreground" />
        <h3 className="text-base font-semibold text-foreground">
          No EPF Passbook Account Linked
        </h3>
        <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
          EPF accounts are created automatically when you add an employer profile with EPF enabled.
        </p>
      </div>
    );
  }

  // Smart default shares from active salary structure if available
  const empComp = activeStructure?.components.find(
    (c) => c.component_category === "employee_epf"
  );
  const emprComp = activeStructure?.components.find(
    (c) => c.component_category === "employer_epf"
  );
  const defaultEmployeeRupees = empComp
    ? (empComp.monthly_amount_paise / 100).toFixed(0)
    : "1800";
  const defaultEmployerRupees = emprComp
    ? (emprComp.monthly_amount_paise / 100).toFixed(0)
    : "1800";

  const accountContributions = contributions.filter(
    (c) => c.epf_account_id === activeAccount.epf_account_id
  );
  const accountWithdrawals = withdrawals.filter(
    (w) => w.epf_account_id === activeAccount.epf_account_id
  );
  const accountInterests = interestList.filter(
    (i) => i.epf_account_id === activeAccount.epf_account_id
  );

  return (
    <div className="space-y-6">
      {/* Establishment Header */}
      <div className="glass-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-heading text-xl font-bold tracking-tight text-foreground">
              {activeAccount.establishment_name}
            </h2>
            <span className="rounded-full border border-violet-500/25 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-violet-600 dark:text-violet-400">
              EPFO / Provident Fund
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            {activeAccount.uan ? (
              <span>
                UAN:{" "}
                <strong className="font-mono text-foreground">
                  {activeAccount.uan}
                </strong>
              </span>
            ) : (
              <span>UAN not set</span>
            )}
            {activeAccount.epf_number && (
              <span>
                Member ID:{" "}
                <strong className="font-mono text-foreground">
                  {activeAccount.epf_number}
                </strong>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {accounts.length > 1 && (
            <Select
              value={activeAccount.epf_account_id}
              onValueChange={(val) => {
                if (val) setSelectedAccountId(val);
              }}
            >
              <SelectTrigger className="h-8 w-48 text-xs">
                <SelectValue>{activeAccount.establishment_name}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {accounts.map((acc) => (
                  <SelectItem
                    key={acc.epf_account_id}
                    value={acc.epf_account_id}
                  >
                    {acc.establishment_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <EpfContributionDialog
            accounts={accounts}
            defaultEmployeeRupees={defaultEmployeeRupees}
            defaultEmployerRupees={defaultEmployerRupees}
          />
          <EpfWithdrawalDialog
            epfAccounts={accounts}
            bankAccounts={bankAccounts}
          />
        </div>
      </div>

      {/* Corpus Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Total EPF Balance
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-500">
              <PiggyBank className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-violet-600 tabular-nums sm:text-2xl dark:text-violet-400">
            {formatPaiseToRupees(activeAccount.total_current_balance_paise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Employee + Employer shares &amp; interest
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Passbook Verified
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
              <CheckCircle2 className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-emerald-600 tabular-nums sm:text-2xl dark:text-emerald-400">
            {formatPaiseToRupees(activeAccount.verified_current_balance_paise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Confirmed in EPFO passbook
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Employee Share
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-500">
              <ShieldCheck className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-foreground tabular-nums sm:text-2xl">
            {formatPaiseToRupees(
              activeAccount.total_employee_contributions_paise
            )}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Deducted from your monthly gross
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Employer Share
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <ShieldCheck className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-foreground tabular-nums sm:text-2xl">
            {formatPaiseToRupees(
              activeAccount.total_employer_contributions_paise
            )}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Employer matching contribution
          </p>
        </div>
      </div>

      {/* Passbook Sub-tabs */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/70 bg-background/50 p-1">
          {[
            {
              key: "contributions" as const,
              label: "Monthly Contributions",
              icon: Clock,
              count: accountContributions.length,
            },
            {
              key: "withdrawals" as const,
              label: "Withdrawals & Claims",
              icon: ArrowUpRight,
              count: accountWithdrawals.length,
            },
            {
              key: "interest" as const,
              label: "Annual Interest",
              icon: Percent,
              count: accountInterests.length,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSubTab(tab.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-primary/15 text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "size-3.5",
                    active ? "text-primary" : "text-muted-foreground"
                  )}
                />
                <span>{tab.label}</span>
                <span className="rounded-full bg-background/80 px-1.5 py-0.2 font-mono text-[10px]">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {subTab === "contributions" && (
          <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="text-xs font-semibold">
                    Wage Month
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Employee Share
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Employer Share
                  </TableHead>
                  <TableHead className="text-xs font-semibold">VPF</TableHead>
                  <TableHead className="text-xs font-semibold">
                    Total Added
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Credit Date
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Status
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accountContributions.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-xs text-muted-foreground"
                    >
                      No EPF contributions recorded yet. Click &ldquo;Record Contribution&rdquo; above to log monthly passbook entries.
                    </TableCell>
                  </TableRow>
                ) : (
                  accountContributions.map((c) => (
                    <TableRow key={c.id} className="hover:bg-muted/20">
                      <TableCell className="text-xs font-semibold text-foreground">
                        {formatPeriodMonth(c.contribution_month)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium tabular-nums">
                        {formatPaiseToRupees(c.employee_share_paise)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium tabular-nums">
                        {formatPaiseToRupees(c.employer_share_paise)}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                        {c.vpf_share_paise > 0
                          ? formatPaiseToRupees(c.vpf_share_paise)
                          : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold text-violet-600 tabular-nums dark:text-violet-400">
                        {formatPaiseToRupees(c.total_contribution_paise)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatCalendarDate(c.deposit_date)}
                      </TableCell>
                      <TableCell>
                        <EpfContributionStatusBadge status={c.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {subTab === "withdrawals" && (
          <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="text-xs font-semibold">
                    Withdrawal Date
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Purpose
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Amount
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Status
                  </TableHead>
                  <TableHead className="text-xs font-semibold">Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accountWithdrawals.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="py-10 text-center text-xs text-muted-foreground"
                    >
                      No EPF withdrawals or advances recorded.
                    </TableCell>
                  </TableRow>
                ) : (
                  accountWithdrawals.map((w) => (
                    <TableRow key={w.id} className="hover:bg-muted/20">
                      <TableCell className="text-xs font-semibold text-foreground">
                        {formatCalendarDate(w.withdrawal_date)}
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {w.purpose}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold text-amber-600 tabular-nums dark:text-amber-400">
                        {formatPaiseToRupees(w.amount_paise)}
                      </TableCell>
                      <TableCell className="text-xs font-semibold capitalize text-emerald-600 dark:text-emerald-400">
                        {w.status}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {w.notes || "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {subTab === "interest" && (
          <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="text-xs font-semibold">
                    Financial Year
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Interest Rate
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Employee Interest
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Employer Interest
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Total Credited
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Credit Date
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accountInterests.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-xs text-muted-foreground"
                    >
                      No annual EPFO interest credits recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  accountInterests.map((i) => (
                    <TableRow key={i.id} className="hover:bg-muted/20">
                      <TableCell className="text-xs font-semibold text-foreground">
                        {i.financial_year}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-foreground">
                        {i.interest_rate_percent}%
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium tabular-nums">
                        {formatPaiseToRupees(i.employee_interest_paise)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium tabular-nums">
                        {formatPaiseToRupees(i.employer_interest_paise)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                        {formatPaiseToRupees(
                          BigInt(i.employee_interest_paise) +
                            BigInt(i.employer_interest_paise)
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatCalendarDate(i.credit_date)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
