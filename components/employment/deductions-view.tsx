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
import { formatPeriodMonth } from "./employment-formatters";
import type { SalaryPeriodSummary } from "@/src/types/database.types";
import { Banknote, FileSpreadsheet, TrendingDown } from "lucide-react";

interface DeductionsViewProps {
  periods: SalaryPeriodSummary[];
}

export function DeductionsView({ periods }: DeductionsViewProps) {
  const totalDeductionsPaise = periods.reduce(
    (acc, p) => acc + BigInt(p.total_deductions_paise),
    BigInt(0)
  );

  const averageMonthlyDeductionsPaise =
    periods.length > 0
      ? totalDeductionsPaise / BigInt(periods.length)
      : BigInt(0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Total Recorded Deductions
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-500">
              <Banknote className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-rose-600 tabular-nums sm:text-2xl dark:text-rose-400">
            {formatPaiseToRupees(totalDeductionsPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Cumulative statutory withholdings across generated months
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Monthly Average
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-500">
              <TrendingDown className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-foreground tabular-nums sm:text-2xl">
            {formatPaiseToRupees(averageMonthlyDeductionsPaise)}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Average monthly TDS, Employee EPF &amp; PT
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Tracked Payslips
            </span>
            <span className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <FileSpreadsheet className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-foreground tabular-nums sm:text-2xl">
            {periods.length}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Months with gross-to-net reconciliation
          </p>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-4 sm:p-5">
        <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="text-xs font-semibold">Month</TableHead>
                <TableHead className="text-xs font-semibold">Employer</TableHead>
                <TableHead className="text-xs font-semibold">
                  Gross Salary
                </TableHead>
                <TableHead className="text-xs font-semibold">
                  Deductions
                </TableHead>
                <TableHead className="text-xs font-semibold">
                  Withholding %
                </TableHead>
                <TableHead className="text-xs font-semibold">
                  Effective Net
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {periods.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-8 text-center text-xs text-muted-foreground"
                  >
                    No salary periods generated yet.
                  </TableCell>
                </TableRow>
              ) : (
                periods.map((p) => {
                  const gross = BigInt(p.gross_salary_paise);
                  const ded = BigInt(p.total_deductions_paise);
                  const pct =
                    gross > BigInt(0)
                      ? Number((ded * BigInt(10000)) / gross) / 100
                      : 0;

                  return (
                    <TableRow
                      key={p.salary_period_id}
                      className="hover:bg-muted/20"
                    >
                      <TableCell className="text-xs font-semibold text-foreground">
                        {formatPeriodMonth(p.period_month)}
                      </TableCell>
                      <TableCell className="text-xs">{p.company_name}</TableCell>
                      <TableCell className="font-mono text-xs font-medium tabular-nums">
                        {formatPaiseToRupees(p.gross_salary_paise)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold text-rose-600 tabular-nums dark:text-rose-400">
                        -{formatPaiseToRupees(p.total_deductions_paise)}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                        {pct.toFixed(1)}%
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                        {formatPaiseToRupees(p.net_salary_paise)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
