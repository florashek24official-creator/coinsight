"use client";

import { useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { SalaryReversalDialog } from "./salary-reversal-dialog";
import { formatCalendarDate, formatPeriodMonth } from "./employment-formatters";
import type {
  SalaryPayment,
  SalaryPeriodSummary,
} from "@/src/types/database.types";
import { CheckCircle2, History, RotateCcw } from "lucide-react";

interface SalaryHistoryViewProps {
  payments: Array<
    SalaryPayment & {
      accounts: { name: string; currency: string } | null;
      salary_periods?: { period_month: string } | null;
    }
  >;
  periods: SalaryPeriodSummary[];
}

export function SalaryHistoryView({
  payments,
  periods,
}: SalaryHistoryViewProps) {
  const periodMap = useMemo(() => {
    const map = new Map<string, SalaryPeriodSummary>();
    for (const p of periods) {
      map.set(p.salary_period_id, p);
    }
    return map;
  }, [periods]);

  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          Confirmed Salary Deposit Ledger
        </h3>
        <p className="text-xs text-muted-foreground">
          Auditable history of bank deposits and compensating reversals linked to your accounts.
        </p>
      </div>

      {payments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/70 bg-background/40 p-10 text-center">
          <History className="mx-auto mb-3 size-9 text-muted-foreground" />
          <h4 className="text-sm font-semibold text-foreground">
            No Confirmed Deposits Yet
          </h4>
          <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
            Once you confirm a monthly payslip deposit, the verified bank credit will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="text-xs font-semibold">
                  Credit Date
                </TableHead>
                <TableHead className="text-xs font-semibold">
                  Salary Month
                </TableHead>
                <TableHead className="text-xs font-semibold">Employer</TableHead>
                <TableHead className="text-xs font-semibold">
                  Bank Account
                </TableHead>
                <TableHead className="text-xs font-semibold">Amount</TableHead>
                <TableHead className="text-xs font-semibold">Status</TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => {
                const period = periodMap.get(payment.salary_period_id);

                return (
                  <TableRow
                    key={payment.id}
                    className={`hover:bg-muted/20 ${
                      payment.is_reversed
                        ? "bg-muted/10 opacity-60 line-through"
                        : ""
                    }`}
                  >
                    <TableCell className="text-xs font-semibold text-foreground">
                      {formatCalendarDate(payment.payment_date)}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {formatPeriodMonth(period?.period_month)}
                    </TableCell>
                    <TableCell className="text-xs text-foreground">
                      {period?.company_name || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {payment.accounts?.name || "Direct Deposit"}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {formatPaiseToRupees(payment.amount_paise)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {payment.is_reversed ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                          <RotateCcw className="size-3" />
                          Reversed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3" />
                          Confirmed
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {!payment.is_reversed && (
                        <SalaryReversalDialog payment={payment} />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
