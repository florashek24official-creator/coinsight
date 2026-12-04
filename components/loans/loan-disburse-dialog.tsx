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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { disburseLoanAction } from "@/lib/loans/actions";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { AccountBalance, LoanSummary } from "@/src/types/database.types";
import { ArrowUpRight, ArrowDownLeft, Banknote, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface LoanDisburseDialogProps {
  loan: LoanSummary;
  accounts: AccountBalance[];
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

export function LoanDisburseDialog({
  loan,
  accounts,
  trigger,
  onSuccess,
}: LoanDisburseDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [accountId, setAccountId] = useState(
    accounts.find((a) => a.is_active)?.account_id || ""
  );
  const [disbursementDate, setDisbursementDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!accountId) {
      toast.error("Please select an active account.");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await disburseLoanAction({
        loanId: loan.loan_id,
        accountId,
        disbursementDate,
        notes: notes || undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to disburse loan.");
        setIsSubmitting(false);
        return;
      }

      toast.success(
        loan.type === "lent"
          ? "Loan disbursed successfully. Outflow debited from account."
          : "Loan disbursed successfully. Inflow credited to account."
      );

      setOpen(false);
      router.refresh();
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to disburse loan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          (trigger as React.ReactElement) || (
            <Button size="sm" variant="outline" className="gap-1.5 font-medium">
              <Banknote className="size-4" />
              Disburse Funds
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Banknote className="size-5 text-primary" />
            Disburse Loan Funds
          </DialogTitle>
          <DialogDescription>
            Execute the actual cash movement for contractual agreement with{" "}
            <span className="font-semibold text-foreground">
              {loan.contact_name}
            </span>
            .
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Summary Box */}
          <div className="rounded-xl border p-3 bg-muted/20 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Contractual Principal:</span>
              <span className="font-bold text-foreground">
                {formatPaiseToRupees(loan.principal_amount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Movement Type:</span>
              <span className="font-medium text-foreground flex items-center gap-1">
                {loan.type === "lent" ? (
                  <>
                    <ArrowUpRight className="size-3.5 text-rose-500" />
                    Account Outflow (Deduction)
                  </>
                ) : (
                  <>
                    <ArrowDownLeft className="size-3.5 text-emerald-500" />
                    Account Inflow (Deposit)
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Account Selector */}
          <div className="space-y-1.5">
            <Label htmlFor="disbAccount" className="text-sm font-medium">
              {loan.type === "lent"
                ? "Deduct Funds From Account *"
                : "Deposit Funds Into Account *"}
            </Label>
            <Select value={accountId} onValueChange={(val) => setAccountId(val ?? "")} required>
              <SelectTrigger id="disbAccount">
                <SelectValue placeholder="Select active account" />
              </SelectTrigger>
              <SelectContent>
                {accounts
                  .filter((a) => a.is_active)
                  .map((acc) => (
                    <SelectItem key={acc.account_id} value={acc.account_id}>
                      {acc.account_name} ({acc.account_type}) ·{" "}
                      {formatPaiseToRupees(acc.current_balance)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          {/* Disbursement Date */}
          <div className="space-y-1.5">
            <Label htmlFor="disbDate" className="text-sm font-medium">
              Disbursement Date *
            </Label>
            <Input
              id="disbDate"
              type="date"
              value={disbursementDate}
              onChange={(e) => setDisbursementDate(e.target.value)}
              required
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="disbNotes" className="text-sm font-medium">
              Notes (optional)
            </Label>
            <Input
              id="disbNotes"
              placeholder="e.g. Bank transfer reference number"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
            <Button type="submit" disabled={isSubmitting} className="gap-2">
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Confirm Disbursement
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
