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
import { recordSalaryPaymentAction } from "@/lib/employment/actions";
import { formatPaiseToRupees, parseRupeesToPaise } from "@/lib/finance/money";
import { formatPeriodMonth } from "./employment-formatters";
import type {
  AccountBalance,
  SalaryPeriodSummary,
} from "@/src/types/database.types";
import { Banknote, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface SalaryPaymentDialogProps {
  period: SalaryPeriodSummary;
  accounts: AccountBalance[];
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  bank_transfer: "Direct Deposit / NEFT",
  upi: "UPI / IMPS",
  cheque: "Cheque",
  cash: "Cash",
};

export function SalaryPaymentDialog({
  period,
  accounts,
  trigger,
  onSuccess,
}: SalaryPaymentDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const defaultAmountRupees = (period.outstanding_paise / 100).toFixed(2);
  const [amountRupees, setAmountRupees] = useState(defaultAmountRupees);
  const [accountId, setAccountId] = useState(
    period.receiving_account_id || accounts[0]?.account_id || ""
  );
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [notes, setNotes] = useState("");

  const parsedPayment = parseRupeesToPaise(amountRupees);
  const paymentPaise = parsedPayment.success
    ? parsedPayment.paiseBigInt
    : BigInt(0);
  const outstandingPaise = BigInt(period.outstanding_paise);
  const isOverpaying = paymentPaise > outstandingPaise;
  const remainingAfterPayment =
    outstandingPaise >= paymentPaise
      ? outstandingPaise - paymentPaise
      : BigInt(0);

  const selectedAccount = accounts.find((acc) => acc.account_id === accountId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!parsedPayment.success || paymentPaise <= BigInt(0)) {
      toast.error("Please enter a valid payment amount greater than zero.");
      return;
    }

    if (isOverpaying) {
      toast.error(
        `Payment cannot exceed outstanding salary (${formatPaiseToRupees(outstandingPaise)}).`
      );
      return;
    }

    if (!accountId) {
      toast.error("Please select a receiving bank account.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await recordSalaryPaymentAction({
        periodId: period.salary_period_id,
        accountId,
        amountRupees: amountRupees.trim(),
        paymentDate,
        paymentMethod,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to record salary payment.");
        setIsSubmitting(false);
        return;
      }

      toast.success("Salary deposit confirmed and credited to your account!");
      setOpen(false);
      router.refresh();
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          (trigger as React.ReactElement) || (
            <Button size="sm" className="gap-1.5 text-xs font-medium shadow-2xs">
              <Banknote className="size-3.5" />
              Confirm Deposit
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
            Confirm Salary Deposit
          </DialogTitle>
          <DialogDescription>
            Record salary received from{" "}
            <span className="font-semibold text-foreground">
              {period.company_name} ({formatPeriodMonth(period.period_month)})
            </span>
            . Creates an income transaction in your bank account.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Outstanding Summary */}
          <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Net Salary Payable</span>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {formatPaiseToRupees(period.net_salary_paise)}
              </span>
            </div>
            {period.total_paid_paise > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Already Received</span>
                <span className="font-mono font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {formatPaiseToRupees(period.total_paid_paise)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-border/60 pt-1.5 font-bold">
              <span>Remaining Due</span>
              <span className="font-mono text-sm text-amber-600 tabular-nums dark:text-amber-400">
                {formatPaiseToRupees(period.outstanding_paise)}
              </span>
            </div>
          </div>

          {/* Amount Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="salaryAmount" className="text-xs">
                Amount Credited *
              </Label>
              <button
                type="button"
                onClick={() => setAmountRupees(defaultAmountRupees)}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                Use Full Balance
              </button>
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                ₹
              </span>
              <Input
                id="salaryAmount"
                className="pl-7 font-mono text-base font-bold tabular-nums"
                placeholder="0.00"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
              />
            </div>
            {isOverpaying && (
              <p className="text-xs font-medium text-rose-500">
                Amount exceeds remaining due ({formatPaiseToRupees(outstandingPaise)}).
              </p>
            )}
            {!isOverpaying &&
              paymentPaise > BigInt(0) &&
              remainingAfterPayment > BigInt(0) && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Partial credit: {formatPaiseToRupees(remainingAfterPayment)} will remain pending.
                </p>
              )}
          </div>

          {/* Receiving Account */}
          <div className="space-y-1.5">
            <Label htmlFor="paymentAccount" className="text-xs">
              Receiving Bank Account *
            </Label>
            {accounts.length === 0 ? (
              <p className="rounded-lg border border-dashed border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-300">
                Please create an active bank account in Accounts &amp; Cards before recording a deposit.
              </p>
            ) : (
              <Select
                value={accountId}
                onValueChange={(val) => setAccountId(val ?? "")}
              >
                <SelectTrigger id="paymentAccount" className="h-9 w-full text-xs">
                  <SelectValue placeholder="Choose bank account">
                    {selectedAccount
                      ? `${selectedAccount.account_name} (${selectedAccount.currency})`
                      : "Choose bank account"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((acc) => (
                    <SelectItem key={acc.account_id} value={acc.account_id}>
                      {acc.account_name} ({acc.currency})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Date & Method */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="paymentDate" className="text-xs">
                Credit Date *
              </Label>
              <Input
                id="paymentDate"
                type="date"
                className="h-9 text-xs"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="paymentMethod" className="text-xs">
                Method
              </Label>
              <Select
                value={paymentMethod}
                onValueChange={(val) => setPaymentMethod(val ?? "bank_transfer")}
              >
                <SelectTrigger id="paymentMethod" className="h-9 w-full text-xs">
                  <SelectValue>
                    {PAYMENT_METHOD_LABELS[paymentMethod] || paymentMethod}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">
                    Direct Deposit / NEFT
                  </SelectItem>
                  <SelectItem value="upi">UPI / IMPS</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="paymentNotes" className="text-xs">
              Notes (optional)
            </Label>
            <Input
              id="paymentNotes"
              className="h-9 text-xs"
              placeholder="e.g. NEFT reference or bank credit narration"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter className="gap-2 pt-1">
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
              disabled={
                isSubmitting ||
                isOverpaying ||
                paymentPaise <= BigInt(0) ||
                accounts.length === 0
              }
              className="gap-2"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Confirm Deposit
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
