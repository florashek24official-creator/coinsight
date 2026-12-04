"use client";

import { formatPaiseToRupees } from "@/lib/finance/money";
import type { LoanPrincipalMovement } from "@/src/types/database.types";
import {
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

interface LoanAuditTimelineProps {
  movements: (LoanPrincipalMovement & {
    accounts: { name: string; currency: string } | null;
  })[];
}

export function LoanAuditTimeline({ movements }: LoanAuditTimelineProps) {
  if (movements.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-dashed bg-muted/10">
        <p className="text-sm font-medium text-foreground">No ledger movements yet.</p>
        <p className="text-xs text-muted-foreground mt-1">
          This loan is currently undisbursed. When funds are disbursed or repaid, immutable movements will be tracked here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 text-emerald-500" />
        <span>
          Immutable financial ledger: All cash-flow movements recorded with full account attribution.
        </span>
      </div>

      <div className="relative border-l border-border/80 pl-6 space-y-6 ml-3">
        {movements.map((m) => {
          const isInflow = m.direction === "inflow";
          const isReversal = m.movement_type === "repayment_reversal";
          const isDisbursement = m.movement_type === "disbursement";

          return (
            <div key={m.id} className="relative group">
              {/* Dot Icon */}
              <span
                className={`absolute -left-[35px] top-0 flex size-7 items-center justify-center rounded-full border bg-background ${
                  isReversal
                    ? "border-amber-500/50 text-amber-500"
                    : isInflow
                    ? "border-emerald-500/50 text-emerald-500"
                    : "border-rose-500/50 text-rose-500"
                }`}
              >
                {isReversal ? (
                  <RotateCcw className="size-3.5" />
                ) : isInflow ? (
                  <ArrowDownLeft className="size-3.5" />
                ) : (
                  <ArrowUpRight className="size-3.5" />
                )}
              </span>

              {/* Content Card */}
              <div className="rounded-xl border p-3.5 bg-card/60 shadow-2xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold capitalize tracking-wide text-foreground flex items-center gap-1.5">
                    {isDisbursement
                      ? "Initial Disbursement"
                      : isReversal
                      ? "Compensating Reversal"
                      : "Principal Repayment"}
                  </span>
                  <span
                    className={`text-sm font-bold ${
                      isInflow
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {isInflow ? "+" : "-"}
                    {formatPaiseToRupees(m.amount)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Account:{" "}
                    <strong className="text-foreground font-medium">
                      {m.accounts?.name || "Account"}
                    </strong>{" "}
                    ({m.direction})
                  </span>
                  <span>{m.movement_date}</span>
                </div>

                {m.notes && (
                  <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/40 mt-1">
                    {m.notes}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
