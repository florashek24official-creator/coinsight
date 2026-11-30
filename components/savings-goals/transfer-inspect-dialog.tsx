"use client";

import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  Wallet,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { LinkedTransferInfo } from "@/lib/savings-goals/actions";
import type { AccountType } from "@/src/types/database.types";

interface TransferInspectDialogProps {
  transfer: LinkedTransferInfo | null;
  goalName?: string;
  entryType?: "contribution" | "withdrawal";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function AccountTypeIcon({ type }: { type: AccountType }) {
  switch (type) {
    case "bank":
      return <Building2 className="size-4 text-primary" />;
    case "credit_card":
      return <CreditCard className="size-4 text-amber-500" />;
    default:
      return <Wallet className="size-4 text-emerald-500" />;
  }
}

export function TransferInspectDialog({
  transfer,
  goalName,
  entryType,
  open,
  onOpenChange,
}: TransferInspectDialogProps) {
  if (!transfer) return null;

  const formattedDate = new Date(
    `${transfer.transferDate}T00:00:00Z`
  ).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/10 text-primary text-[10px]"
            >
              Linked Ledger Transfer
            </Badge>
            {entryType && (
              <Badge variant="secondary" className="text-[10px] capitalize">
                Goal {entryType}
              </Badge>
            )}
          </div>
          <DialogTitle className="text-base font-semibold">
            Referenced Account Transfer
          </DialogTitle>
          <DialogDescription className="text-xs">
            This savings goal entry references an existing inter-account transfer in your financial ledger
            {goalName ? ` for "${goalName}"` : ""} (1:1 amount match).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Amount & Date Banner */}
          <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/30 p-3.5">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">
                Transfer Amount
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-foreground tabular-nums">
                {formatPaiseToRupees(transfer.amountPaise)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium text-muted-foreground">
                Transfer Date
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-foreground">
                <Calendar className="size-3.5 text-primary" />
                {formattedDate}
              </p>
            </div>
          </div>

          {/* Source -> Destination Accounts */}
          <div className="rounded-xl border border-border/60 bg-card p-3.5 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Fund Movement Path
            </p>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-border/50 bg-background/60 p-2.5">
                <AccountTypeIcon type={transfer.fromAccountType} />
                <div className="min-w-0">
                  <p className="text-[10px] text-muted-foreground">From</p>
                  <p className="truncate text-xs font-semibold text-foreground">
                    {transfer.fromAccountName}
                  </p>
                </div>
              </div>

              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />

              <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-border/50 bg-background/60 p-2.5">
                <AccountTypeIcon type={transfer.toAccountType} />
                <div className="min-w-0">
                  <p className="text-[10px] text-muted-foreground">To</p>
                  <p className="truncate text-xs font-semibold text-foreground">
                    {transfer.toAccountName}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Description & Notes */}
          {(transfer.description || transfer.notes) && (
            <div className="rounded-xl border border-border/60 bg-background/40 p-3.5 space-y-2 text-xs">
              {transfer.description && (
                <div>
                  <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                    <FileText className="size-3" /> Description
                  </span>
                  <p className="mt-0.5 text-foreground font-medium">
                    {transfer.description}
                  </p>
                </div>
              )}
              {transfer.notes && (
                <div>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Notes
                  </span>
                  <p className="mt-0.5 text-muted-foreground">
                    {transfer.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Accounting Rule Verification Notice */}
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-[11px] text-muted-foreground">
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
            <span>
              Savings goals are account-independent tracking targets. A linked transfer is an informational 1:1 reference only and does not prove that funds entered or left the goal. Account balances derive exclusively from your account ledger without double-counting.
            </span>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
