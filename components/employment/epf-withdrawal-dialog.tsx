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
import { recordEpfWithdrawalAction } from "@/lib/employment/actions";
import { formatPaiseToRupees, parseRupeesToPaise } from "@/lib/finance/money";
import type {
  AccountBalance,
  EpfAccountSummary,
} from "@/src/types/database.types";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface EpfWithdrawalDialogProps {
  epfAccounts: EpfAccountSummary[];
  bankAccounts: AccountBalance[];
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

export function EpfWithdrawalDialog({
  epfAccounts,
  bankAccounts,
  trigger,
  onSuccess,
}: EpfWithdrawalDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [epfAccountId, setEpfAccountId] = useState(
    epfAccounts[0]?.epf_account_id || ""
  );
  const [amountRupees, setAmountRupees] = useState("");
  const [purpose, setPurpose] = useState("");
  const [withdrawalDate, setWithdrawalDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [creditedToAccountId, setCreditedToAccountId] = useState(
    bankAccounts[0]?.account_id || ""
  );
  const [notes, setNotes] = useState("");

  const selectedEpfAccount = epfAccounts.find(
    (a) => a.epf_account_id === epfAccountId
  );
  const selectedBankAccount = bankAccounts.find(
    (a) => a.account_id === creditedToAccountId
  );
  const parsedAmt = parseRupeesToPaise(amountRupees);
  const withdrawalPaise = parsedAmt.success
    ? parsedAmt.paiseBigInt
    : BigInt(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!epfAccountId) {
      toast.error("Please select an EPF account.");
      return;
    }

    if (!parsedAmt.success || withdrawalPaise <= BigInt(0)) {
      toast.error("Please enter a valid withdrawal amount greater than zero.");
      return;
    }

    if (!purpose.trim()) {
      toast.error("Please state the withdrawal purpose.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await recordEpfWithdrawalAction({
        epfAccountId,
        amountRupees: amountRupees.trim(),
        withdrawalDate,
        purpose: purpose.trim(),
        creditedToAccountId: creditedToAccountId || undefined,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to record EPF withdrawal.");
        setIsSubmitting(false);
        return;
      }

      toast.success("EPF withdrawal recorded!");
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
            <Button size="sm" variant="outline" className="gap-1.5 text-xs font-medium">
              <ArrowUpRight className="size-3.5" />
              Record Withdrawal
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowUpRight className="size-5 text-amber-500" />
            Record EPF Withdrawal / Advance
          </DialogTitle>
          <DialogDescription>
            Record a partial advance (Form 31) or final settlement from your EPF corpus.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {epfAccounts.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor="withdrawalEpfAccount" className="text-xs">
                EPF Account *
              </Label>
              <Select
                value={epfAccountId}
                onValueChange={(val) => setEpfAccountId(val ?? "")}
              >
                <SelectTrigger
                  id="withdrawalEpfAccount"
                  className="h-9 w-full text-xs"
                >
                  <SelectValue placeholder="Choose EPF account">
                    {selectedEpfAccount
                      ? selectedEpfAccount.establishment_name
                      : "Choose EPF account"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {epfAccounts.map((acc) => (
                    <SelectItem
                      key={acc.epf_account_id}
                      value={acc.epf_account_id}
                    >
                      {acc.establishment_name} (
                      {formatPaiseToRupees(acc.total_current_balance_paise)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="withdrawalAmount" className="text-xs">
              Withdrawal Amount *
            </Label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                ₹
              </span>
              <Input
                id="withdrawalAmount"
                className="pl-7 font-mono text-base font-bold tabular-nums"
                placeholder="0.00"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
              />
            </div>
            {selectedEpfAccount && (
              <p className="text-[11px] text-muted-foreground">
                Available EPF corpus:{" "}
                <strong className="font-mono text-foreground">
                  {formatPaiseToRupees(
                    selectedEpfAccount.total_current_balance_paise
                  )}
                </strong>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="withdrawalPurpose" className="text-xs">
              Claim Purpose / Form *
            </Label>
            <Input
              id="withdrawalPurpose"
              className="h-9 text-xs"
              placeholder="e.g. Form 31 Housing Advance / Final Settlement"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="withdrawalDate" className="text-xs">
                Credit Date *
              </Label>
              <Input
                id="withdrawalDate"
                type="date"
                className="h-9 text-xs"
                value={withdrawalDate}
                onChange={(e) => setWithdrawalDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="creditedAccount" className="text-xs">
                Credited Bank Account
              </Label>
              <Select
                value={creditedToAccountId}
                onValueChange={(val) => setCreditedToAccountId(val ?? "")}
              >
                <SelectTrigger
                  id="creditedAccount"
                  className="h-9 w-full text-xs"
                >
                  <SelectValue placeholder="Choose account">
                    {selectedBankAccount
                      ? selectedBankAccount.account_name
                      : "Choose account"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {bankAccounts.map((acc) => (
                    <SelectItem key={acc.account_id} value={acc.account_id}>
                      {acc.account_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="epfWithdrawNotes" className="text-xs">
              Claim ID / Notes (optional)
            </Label>
            <Input
              id="epfWithdrawNotes"
              className="h-9 text-xs"
              placeholder="e.g. EPFO Claim ID"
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
              disabled={isSubmitting || withdrawalPaise <= BigInt(0)}
              className="gap-2"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Record Withdrawal
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
