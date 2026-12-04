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
import { recordLoanRepaymentAction } from "@/lib/loans/actions";
import { formatPaiseToRupees, parseRupeesToPaise } from "@/lib/finance/money";
import type { AccountBalance, LoanSummary } from "@/src/types/database.types";
import { Banknote, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface LoanRepaymentDialogProps {
  loan: LoanSummary;
  accounts: AccountBalance[];
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

export function LoanRepaymentDialog({
  loan,
  accounts,
  trigger,
  onSuccess,
}: LoanRepaymentDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [principalAmount, setPrincipalAmount] = useState("");
  const [interestAmount, setInterestAmount] = useState("");
  const [repaymentDate, setRepaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [accountId, setAccountId] = useState(
    accounts.find((a) => a.is_active)?.account_id || ""
  );
  const [notes, setNotes] = useState("");

  const outstandingPaise = BigInt(loan.outstanding_principal || 0);

  // Compute live remaining balance preview
  const parsedPrincipal = parseRupeesToPaise(principalAmount);
  const principalPaise = parsedPrincipal.success ? BigInt(parsedPrincipal.paise) : BigInt(0);
  const newOutstandingPaise =
    principalPaise > outstandingPaise
      ? BigInt(0)
      : outstandingPaise - principalPaise;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!accountId) {
      toast.error("Account selection is strictly mandatory for ledger attribution.");
      return;
    }

    if (parsedPrincipal.success && BigInt(parsedPrincipal.paise) > outstandingPaise) {
      toast.error(
        `Principal repayment cannot exceed remaining balance of ${formatPaiseToRupees(
          outstandingPaise
        )}.`
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await recordLoanRepaymentAction({
        loanId: loan.loan_id,
        principalAmount: principalAmount || undefined,
        interestAmount: interestAmount || undefined,
        repaymentDate,
        accountId,
        notes: notes || undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to record repayment.");
        setIsSubmitting(false);
        return;
      }

      toast.success(
        res.data?.idempotent
          ? "Repayment already recorded (idempotent submission)."
          : "Loan repayment recorded successfully."
      );

      setOpen(false);
      setPrincipalAmount("");
      setInterestAmount("");
      setNotes("");
      router.refresh();
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to record repayment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          (trigger as React.ReactElement) || (
            <Button size="sm" className="gap-1.5 shadow-2xs font-medium">
              <Banknote className="size-4" />
              Record Repayment
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Banknote className="size-5 text-primary" />
            Record Repayment
          </DialogTitle>
          <DialogDescription>
            {loan.type === "lent"
              ? `Record repayment received from ${loan.contact_name}.`
              : `Record repayment paid to ${loan.contact_name}.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Current Loan Status Callout */}
          <div className="rounded-lg border p-3 bg-muted/20 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Current Outstanding:</span>
              <span className="font-semibold text-foreground">
                {formatPaiseToRupees(loan.outstanding_principal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Repaid to date:</span>
              <span className="font-medium text-foreground">
                {formatPaiseToRupees(loan.total_repaid_principal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Interest paid to date:</span>
              <span className="font-medium text-foreground">
                {formatPaiseToRupees(loan.total_interest_paid)}
              </span>
            </div>
          </div>

          {/* Account Selection (MANDATORY) */}
          <div className="space-y-1.5">
            <Label htmlFor="account" className="text-sm font-medium">
              {loan.type === "lent"
                ? "Deposit Into Account *"
                : "Deduct From Account *"}
            </Label>
            <Select value={accountId} onValueChange={(val) => setAccountId(val ?? "")} required>
              <SelectTrigger id="account">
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
            <p className="text-[11px] text-muted-foreground">
              {loan.type === "lent"
                ? "Cash inflow will be credited to this account."
                : "Cash outflow will be debited from this account."}
            </p>
          </div>

          {/* Principal & Interest Breakdown */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="principal" className="text-xs font-medium">
                  Principal (₹)
                </Label>
                <button
                  type="button"
                  onClick={() =>
                    setPrincipalAmount(
                      (Number(loan.outstanding_principal) / 100).toString()
                    )
                  }
                  className="text-[10px] text-primary hover:underline"
                >
                  Full balance
                </button>
              </div>
              <Input
                id="principal"
                placeholder="e.g. 5,000"
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="interest" className="text-xs font-medium">
                Interest Amount (₹)
              </Label>
              <Input
                id="interest"
                placeholder="e.g. 500"
                value={interestAmount}
                onChange={(e) => setInterestAmount(e.target.value)}
                disabled={loan.interest_type === "none"}
              />
              {loan.interest_type === "none" && (
                <span className="text-[10px] text-muted-foreground block">
                  Interest-free agreement
                </span>
              )}
            </div>
          </div>

          {/* Repayment Date */}
          <div className="space-y-1.5">
            <Label htmlFor="repayDate" className="text-sm font-medium">
              Repayment Date *
            </Label>
            <Input
              id="repayDate"
              type="date"
              value={repaymentDate}
              onChange={(e) => setRepaymentDate(e.target.value)}
              required
            />
          </div>

          {/* Remaining Balance Live Preview */}
          {principalPaise > BigInt(0) && (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-2.5 text-xs flex items-center justify-between">
              <span className="text-muted-foreground">Remaining after this:</span>
              <span className="font-bold text-foreground">
                {formatPaiseToRupees(newOutstandingPaise)}
              </span>
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="repayNotes" className="text-sm font-medium">
              Notes (optional)
            </Label>
            <Input
              id="repayNotes"
              placeholder="e.g. Bank reference, installment #2"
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
              Confirm Repayment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
