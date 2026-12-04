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
import type { RecurringCommitmentsData } from "@/lib/cash-flow/types";
import { CalendarClock, Info, Sparkles } from "lucide-react";

interface CashFlowCommitmentsProps {
  commitments: RecurringCommitmentsData;
}

export function CashFlowCommitments({ commitments }: CashFlowCommitmentsProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-2xl border border-sky-500/25 bg-sky-500/8 px-4 py-3 text-xs text-sky-700 dark:text-sky-300">
        <Info className="mt-0.5 size-4 shrink-0" />
        <span>
          <strong>Projected &amp; Expected Only:</strong> These recurring subscriptions, loan obligations, expected salaries, and pending bonuses are kept strictly separate from completed historical cash flows.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <span className="text-xs font-medium text-muted-foreground">
            Monthly Recurring Outflows
          </span>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {formatPaiseToRupees(commitments.monthlyOutflowCommitmentPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Normalized monthly subscriptions
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <span className="text-xs font-medium text-muted-foreground">
            Annualized Outflow Estimate
          </span>
          <p className="mt-2 font-mono text-2xl font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(commitments.annualOutflowCommitmentPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            12-month recurring projection
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Expected Salary Receipts
            </span>
            <CalendarClock className="size-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatPaiseToRupees(commitments.monthlyExpectedSalaryPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Unpaid generated payslips
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Pending Bonuses
            </span>
            <Sparkles className="size-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
            {formatPaiseToRupees(commitments.pendingBonusesPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Scheduled variable incentives
          </p>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-semibold text-foreground">
          Configured Commitments &amp; Upcoming Schedule
        </h3>

        {commitments.items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border/70 p-8 text-center text-xs text-muted-foreground">
            No active recurring subscriptions, unpaid salaries, or active loans configured.
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="text-xs font-semibold">Item</TableHead>
                  <TableHead className="text-xs font-semibold">
                    Frequency
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Next Date
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    Status
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold">
                    Amount
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commitments.items.map((item) => (
                  <TableRow key={item.id} className="hover:bg-muted/20">
                    <TableCell className="text-xs font-semibold text-foreground">
                      {item.title}
                      {item.accountName && (
                        <span className="block text-[10px] font-normal text-muted-foreground">
                          {item.accountName}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs capitalize text-muted-foreground">
                      {item.frequencyLabel}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {item.nextDate || "—"}
                    </TableCell>
                    <TableCell>
                      <span className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {item.statusLabel}
                      </span>
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono text-xs font-bold tabular-nums ${
                        item.direction === "inflow"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {item.direction === "inflow" ? "+" : "-"}
                      {formatPaiseToRupees(item.amountPaise)}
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
