"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { LoanRepayment } from "@/src/types/database.types";
import { LoanReversalDialog } from "./loan-reversal-dialog";
import { CheckCircle2, RotateCcw } from "lucide-react";

interface LoanRepaymentHistoryProps {
  repayments: (LoanRepayment & {
    accounts: { name: string; currency: string } | null;
  })[];
  onRefresh?: () => void;
}

export function LoanRepaymentHistory({
  repayments,
  onRefresh,
}: LoanRepaymentHistoryProps) {
  if (repayments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed bg-muted/10">
        <p className="text-sm font-medium text-foreground">No repayments recorded yet.</p>
        <p className="text-xs text-muted-foreground mt-1">
          When installments or partial payments are made, they will appear here with full ledger breakdown.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Account</TableHead>
            <TableHead className="text-right">Principal Repaid</TableHead>
            <TableHead className="text-right">Interest Paid</TableHead>
            <TableHead className="text-right">Total Repaid</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {repayments.map((r) => {
            const total = r.principal_amount + r.interest_amount;
            return (
              <TableRow
                key={r.id}
                className={r.is_reversed ? "opacity-60 bg-muted/30" : undefined}
              >
                <TableCell className="font-medium text-xs">
                  {r.repayment_date}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {r.accounts?.name || "Linked Account"}
                </TableCell>
                <TableCell
                  className={`text-right text-xs font-medium ${
                    r.is_reversed ? "line-through text-muted-foreground" : "text-foreground"
                  }`}
                >
                  {formatPaiseToRupees(r.principal_amount)}
                </TableCell>
                <TableCell
                  className={`text-right text-xs ${
                    r.is_reversed ? "line-through text-muted-foreground" : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {formatPaiseToRupees(r.interest_amount)}
                </TableCell>
                <TableCell
                  className={`text-right text-xs font-bold ${
                    r.is_reversed ? "line-through text-muted-foreground" : "text-foreground"
                  }`}
                >
                  {formatPaiseToRupees(total)}
                </TableCell>
                <TableCell>
                  {r.is_reversed ? (
                    <div className="flex flex-col items-start gap-0.5">
                      <Badge
                        variant="destructive"
                        className="h-5 px-1.5 text-[10px] gap-1 font-normal"
                      >
                        <RotateCcw className="size-2.5" />
                        Reversed
                      </Badge>
                      {r.reversal_reason && (
                        <span className="text-[10px] text-muted-foreground max-w-[140px] truncate" title={r.reversal_reason}>
                          {r.reversal_reason}
                        </span>
                      )}
                    </div>
                  ) : (
                    <Badge
                      variant="outline"
                      className="h-5 px-1.5 text-[10px] gap-1 border-emerald-500/30 text-emerald-600 font-normal"
                    >
                      <CheckCircle2 className="size-2.5" />
                      Effective
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {!r.is_reversed && (
                    <LoanReversalDialog
                      repayment={r}
                      onSuccess={onRefresh}
                    />
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
