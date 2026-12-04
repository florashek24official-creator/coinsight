"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPaiseToRupees, parsePaiseNumericToBigInt } from "@/lib/finance/money";
import type { AccountCashFlowRow } from "@/lib/cash-flow/types";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface CashFlowAccountsProps {
  accountSummaries: AccountCashFlowRow[];
  onDrillDownAccount: (accountId: string, accountName: string) => void;
}

export function CashFlowAccounts({
  accountSummaries,
  onDrillDownAccount,
}: CashFlowAccountsProps) {
  if (accountSummaries.length === 0) {
    return (
      <div className="glass-card rounded-2xl border border-dashed p-12 text-center text-xs text-muted-foreground">
        No accounts match the current filter.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Account-wise Cash Flow &amp; Balance Reconciliation
            </h3>
            <p className="text-xs text-muted-foreground">
              Includes internal transfers per account; click any row to inspect account movements
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="text-xs font-semibold">Account</TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Opening
                </TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Inflows
                </TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Outflows
                </TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Net Movement
                </TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Closing
                </TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Avg / Mo
                </TableHead>
                <TableHead className="text-right text-xs font-semibold">
                  Tx
                </TableHead>
                <TableHead className="text-center text-xs font-semibold">
                  Ledger Check
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accountSummaries.map((acc) => {
                const net = parsePaiseNumericToBigInt(acc.netMovementPaise);
                return (
                  <TableRow
                    key={acc.accountId}
                    onClick={() =>
                      onDrillDownAccount(acc.accountId, acc.accountName)
                    }
                    className="cursor-pointer hover:bg-muted/25"
                  >
                    <TableCell className="text-xs">
                      <span className="block font-semibold text-foreground">
                        {acc.accountName}
                      </span>
                      <span className="text-[10px] capitalize text-muted-foreground">
                        {acc.accountType.replace("_", " ")} • {acc.currency}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {formatPaiseToRupees(acc.openingBalancePaise)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
                      +{formatPaiseToRupees(acc.totalInflowsPaise)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-medium text-rose-600 tabular-nums dark:text-rose-400">
                      -{formatPaiseToRupees(acc.totalOutflowsPaise)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-mono text-xs font-bold tabular-nums",
                        net >= BigInt(0)
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      )}
                    >
                      {net > BigInt(0) ? "+" : ""}
                      {formatPaiseToRupees(acc.netMovementPaise)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-bold text-foreground tabular-nums">
                      {formatPaiseToRupees(acc.closingBalancePaise)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                      {formatPaiseToRupees(acc.averageMonthlyMovementPaise)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                      {acc.transactionCount}
                    </TableCell>
                    <TableCell className="text-center">
                      {acc.reconciled ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600">
                          <AlertCircle className="size-3" />
                          Check
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
