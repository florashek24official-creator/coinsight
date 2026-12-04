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
import { BonusStatusBadge } from "./employment-status-badge";
import {
  BONUS_TYPE_LABELS,
  BonusFormDialog,
  BonusPaymentDialog,
} from "./salary-bonus-dialog";
import { formatCalendarDate } from "./employment-formatters";
import type {
  AccountBalance,
  EmploymentProfile,
  SalaryBonus,
} from "@/src/types/database.types";
import { Award, Coins, Sparkles } from "lucide-react";

interface SalaryBonusViewProps {
  bonuses: SalaryBonus[];
  profiles: EmploymentProfile[];
  accounts: AccountBalance[];
}

export function SalaryBonusView({
  bonuses,
  profiles,
  accounts,
}: SalaryBonusViewProps) {
  const totalPaidBonusPaise = bonuses
    .filter((b) => b.status === "paid")
    .reduce((acc, b) => acc + BigInt(b.amount_paise), BigInt(0));

  const totalPendingBonusPaise = bonuses
    .filter((b) => b.status === "pending")
    .reduce((acc, b) => acc + BigInt(b.amount_paise), BigInt(0));

  return (
    <div className="space-y-5">
      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Bonuses Received
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
              <Award className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-emerald-600 tabular-nums sm:text-2xl dark:text-emerald-400">
            {formatPaiseToRupees(totalPaidBonusPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Confirmed variable payouts credited to bank accounts
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Expected / Pending Bonuses
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-500">
              <Coins className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-amber-600 tabular-nums sm:text-2xl dark:text-amber-400">
            {formatPaiseToRupees(totalPendingBonusPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Scheduled performance payouts awaiting bank deposit
          </p>
        </div>
      </div>

      {/* Main Bonuses Card */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Variable Pay &amp; Incentives
            </h2>
            <p className="text-xs text-muted-foreground">
              Record performance bonuses, joining bonuses, festival payouts, or commissions.
            </p>
          </div>

          {profiles.length > 0 && <BonusFormDialog profiles={profiles} />}
        </div>

        {bonuses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/70 bg-background/40 p-10 text-center">
            <Sparkles className="mx-auto mb-3 size-9 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">
              No Bonuses Recorded Yet
            </h3>
            <p className="mx-auto mt-1 mb-4 max-w-sm text-xs text-muted-foreground">
              Add anticipated or received annual variable pay, joining bonuses, or incentives to track them alongside your salary.
            </p>
            {profiles.length > 0 && <BonusFormDialog profiles={profiles} />}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="text-xs font-semibold">Bonus</TableHead>
                  <TableHead className="text-xs font-semibold">
                    Category
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Expected Date
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Amount
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Status
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bonuses.map((b) => (
                  <TableRow
                    key={b.id}
                    className="transition-colors hover:bg-muted/20"
                  >
                    <TableCell className="text-xs font-semibold text-foreground">
                      {b.title}
                      {b.notes && (
                        <span className="block text-[11px] font-normal text-muted-foreground">
                          {b.notes}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {BONUS_TYPE_LABELS[b.bonus_type] ||
                        b.bonus_type.replace("_", " ")}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatCalendarDate(b.expected_date)}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-bold text-foreground tabular-nums">
                      {formatPaiseToRupees(b.amount_paise)}
                    </TableCell>
                    <TableCell>
                      <BonusStatusBadge status={b.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {b.status === "pending" && (
                        <BonusPaymentDialog bonus={b} accounts={accounts} />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
