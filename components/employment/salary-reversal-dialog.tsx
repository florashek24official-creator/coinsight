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
import { reverseSalaryPaymentAction } from "@/lib/employment/actions";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { SalaryPayment } from "@/src/types/database.types";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";

interface SalaryReversalDialogProps {
  payment: SalaryPayment;
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

export function SalaryReversalDialog({
  payment,
  trigger,
  onSuccess,
}: SalaryReversalDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reason, setReason] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!reason.trim() || reason.trim().length < 5) {
      toast.error("A reversal reason of at least 5 characters is mandatory.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await reverseSalaryPaymentAction({
        paymentId: payment.id,
        reason: reason.trim(),
      });

      if (!res.success) {
        toast.error(res.error || "Failed to reverse salary payment.");
        setIsSubmitting(false);
        return;
      }

      toast.success("Salary payment reversed with an auditable compensating transaction.");
      setOpen(false);
      router.refresh();
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "An unexpected error occurred.");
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
              className="h-7 text-xs text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400 gap-1"
            >
              <RotateCcw className="size-3" />
              Reverse
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="size-5" />
            Reverse Salary Payment
          </DialogTitle>
          <DialogDescription>
            Auditable compensating reversal for payment of{" "}
            <span className="font-semibold text-foreground">
              {formatPaiseToRupees(payment.amount_paise)}
            </span>{" "}
            recorded on {payment.payment_date}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3 space-y-1 text-xs">
            <p className="font-semibold text-rose-700 dark:text-rose-300">
              Financial Integrity & Double-Entry Guarantee:
            </p>
            <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
              <li>Original payment and transaction history are permanently preserved.</li>
              <li>A linked compensating expense transaction will offset your account balance.</li>
              <li>The salary period outstanding amount will be accurately restored.</li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reversalReason">
              Mandatory Audit Reason <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="reversalReason"
              placeholder="e.g. Credited to incorrect bank account / Bank transaction reversed"
              value={reason}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReason(e.target.value)}
              required
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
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
              disabled={isSubmitting || reason.trim().length < 5}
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
