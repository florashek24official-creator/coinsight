"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { reverseLoanRepaymentAction } from "@/lib/loans/actions";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { LoanRepayment } from "@/src/types/database.types";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";

interface LoanReversalDialogProps {
  repayment: LoanRepayment;
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

export function LoanReversalDialog({
  repayment,
  trigger,
  onSuccess,
}: LoanReversalDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reason, setReason] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!reason || reason.trim().length < 3) {
      toast.error("Please provide a reason for the reversal (at least 3 characters).");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await reverseLoanRepaymentAction({
        repaymentId: repayment.id,
        reason: reason.trim(),
      });

      if (!res.success) {
        toast.error(res.error || "Failed to reverse repayment.");
        setIsSubmitting(false);
        return;
      }

      toast.success("Repayment reversed cleanly with compensating ledger entries.");
      setOpen(false);
      setReason("");
      router.refresh();
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to reverse repayment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          (trigger as React.ReactElement) || (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1 text-xs text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400"
            >
              <RotateCcw className="size-3.5" />
              Reverse
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="size-5" />
            Reverse Repayment
          </DialogTitle>
          <DialogDescription>
            Auditable compensating reversal for repayment recorded on{" "}
            <span className="font-medium text-foreground">
              {repayment.repayment_date}
            </span>
            .
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Financial Impact Breakdown */}
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5 text-xs space-y-2">
            <p className="font-semibold text-rose-700 dark:text-rose-300">
              Compensating Audit Consequences:
            </p>
            <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
              <li>
                Original repayment record (₹
                {formatPaiseToRupees(
                  repayment.principal_amount + repayment.interest_amount,
                  { showCurrencySymbol: false }
                )}
                ) is preserved in audit history.
              </li>
              {repayment.principal_amount > 0 && (
                <li>
                  Offsetting principal movement of{" "}
                  <span className="font-semibold text-foreground">
                    {formatPaiseToRupees(repayment.principal_amount)}
                  </span>{" "}
                  will reverse the account balance.
                </li>
              )}
              {repayment.interest_amount > 0 && (
                <li>
                  Compensating transaction of{" "}
                  <span className="font-semibold text-foreground">
                    {formatPaiseToRupees(repayment.interest_amount)}
                  </span>{" "}
                  will be created to neutralize interest income/expense.
                </li>
              )}
              <li>Outstanding loan principal will be automatically restored.</li>
            </ul>
          </div>

          {/* Reason Input */}
          <div className="space-y-1.5">
            <Label htmlFor="reversalReason" className="text-sm font-medium">
              Reason for Reversal *
            </Label>
            <Input
              id="reversalReason"
              placeholder="e.g. Bounced cheque, erroneous duplicate entry"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              minLength={3}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={isSubmitting}
              className="gap-2"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Confirm Reversal
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
