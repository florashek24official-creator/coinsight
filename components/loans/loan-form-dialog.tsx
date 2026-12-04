"use client";

import { useMemo, useState } from "react";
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
import { createLoanAction } from "@/lib/loans/actions";
import type { AccountBalance, LoanContact } from "@/src/types/database.types";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { ArrowDownLeft, ArrowUpRight, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface LoanFormDialogProps {
  contacts: LoanContact[];
  accounts: AccountBalance[];
  trigger?: React.ReactNode;
}

function parseAmount(raw: string): number {
  const cleaned = raw.replace(/[,₹\s]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function formatRupees(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function LoanFormDialog({
  contacts,
  accounts,
  trigger,
}: LoanFormDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isNewContact, setIsNewContact] = useState(contacts.length === 0);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.is_active),
    [accounts]
  );

  // Form State
  const [contactId, setContactId] = useState(contacts[0]?.id || "");
  const [newContactName, setNewContactName] = useState("");
  const [newContactEmail, setNewContactEmail] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [type, setType] = useState<"lent" | "borrowed">("lent");
  const [principal, setPrincipal] = useState("");
  const [interestType, setInterestType] = useState<"none" | "fixed" | "simple">(
    "none"
  );
  const [interestRate, setInterestRate] = useState("");
  const [interestPeriod, setInterestPeriod] = useState<"annual" | "monthly">(
    "annual"
  );
  const [fixedInterestAmount, setFixedInterestAmount] = useState("");
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState("");
  const [disburseNow, setDisburseNow] = useState(true);
  const [accountId, setAccountId] = useState(
    activeAccounts[0]?.account_id || ""
  );
  const [notes, setNotes] = useState("");

  const selectedContact = useMemo(
    () => contacts.find((c) => c.id === contactId),
    [contacts, contactId]
  );

  const selectedAccount = useMemo(
    () => activeAccounts.find((a) => a.account_id === accountId),
    [activeAccounts, accountId]
  );

  // Live automatic interest calculation
  const interestPreview = useMemo(() => {
    const principalNum = parseAmount(principal);
    if (principalNum <= 0) return null;

    if (interestType === "none") {
      return {
        principal: principalNum,
        interest: 0,
        total: principalNum,
        note: "Interest-free",
      };
    }

    if (interestType === "fixed") {
      const fixedNum = parseAmount(fixedInterestAmount);
      return {
        principal: principalNum,
        interest: fixedNum,
        total: principalNum + fixedNum,
        note: "Fixed agreed interest",
      };
    }

    // Simple interest calculation
    const rateNum = Number(interestRate);
    if (!Number.isFinite(rateNum) || rateNum <= 0) {
      return {
        principal: principalNum,
        interest: 0,
        total: principalNum,
        note: "Enter rate to calculate",
      };
    }

    let days = 0;
    if (dueDate && startDate && dueDate > startDate) {
      const startMs = new Date(`${startDate}T00:00:00Z`).getTime();
      const dueMs = new Date(`${dueDate}T00:00:00Z`).getTime();
      days = Math.max(1, Math.round((dueMs - startMs) / (1000 * 60 * 60 * 24)));
    }

    if (interestPeriod === "annual") {
      const years = days > 0 ? days / 365 : 1;
      const interest = principalNum * (rateNum / 100) * years;
      return {
        principal: principalNum,
        interest,
        total: principalNum + interest,
        note:
          days > 0
            ? `${rateNum}% /yr for ${days} days`
            : `${rateNum}% /yr (1-year estimate)`,
      };
    } else {
      const months = days > 0 ? days / 30 : 1;
      const interest = principalNum * (rateNum / 100) * months;
      return {
        principal: principalNum,
        interest,
        total: principalNum + interest,
        note:
          days > 0
            ? `${rateNum}% /mo for ${days} days`
            : `${rateNum}% /mo (1-month estimate)`,
      };
    }
  }, [
    principal,
    interestType,
    interestRate,
    interestPeriod,
    fixedInterestAmount,
    startDate,
    dueDate,
  ]);

  const resetForm = () => {
    setIsNewContact(contacts.length === 0);
    setContactId(contacts[0]?.id || "");
    setNewContactName("");
    setNewContactEmail("");
    setNewContactPhone("");
    setType("lent");
    setPrincipal("");
    setInterestType("none");
    setInterestRate("");
    setInterestPeriod("annual");
    setFixedInterestAmount("");
    setStartDate(new Date().toISOString().slice(0, 10));
    setDueDate("");
    setDisburseNow(true);
    setAccountId(activeAccounts[0]?.account_id || "");
    setNotes("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const res = await createLoanAction({
        contactId: isNewContact ? undefined : contactId,
        newContactName: isNewContact ? newContactName : undefined,
        newContactEmail: isNewContact ? newContactEmail : undefined,
        newContactPhone: isNewContact ? newContactPhone : undefined,
        type,
        principal,
        interestType,
        interestRate: interestType === "simple" ? interestRate : undefined,
        interestPeriod,
        fixedInterestAmount:
          interestType === "fixed" ? fixedInterestAmount : undefined,
        startDate,
        dueDate: dueDate || undefined,
        disburseNow,
        accountId: disburseNow ? accountId : undefined,
        notes: notes || undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to create loan.");
        setIsSubmitting(false);
        return;
      }

      toast.success(
        type === "lent"
          ? "Loan agreement created."
          : "Debt agreement recorded."
      );
      setOpen(false);
      resetForm();
      router.refresh();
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
            <Button size="sm" className="h-9 gap-1.5 text-xs shadow-sm">
              <Plus className="size-4" />
              <span>Add Loan / Debt</span>
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            New Loan / Debt
          </DialogTitle>
          <DialogDescription className="text-xs">
            Record money you lent or borrowed.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Direction: Lent vs Borrowed */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setType("lent")}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-xl border p-3 text-center transition-colors",
                type === "lent"
                  ? "border-emerald-500/50 bg-emerald-500/10 font-semibold text-emerald-600 dark:text-emerald-400"
                  : "border-border/70 text-muted-foreground hover:bg-muted"
              )}
            >
              <div className="flex items-center gap-1.5 text-xs">
                <ArrowUpRight className="size-3.5" />
                <span>I Lent Money</span>
              </div>
              <span className="text-[11px] font-normal text-muted-foreground">
                Someone owes me
              </span>
            </button>

            <button
              type="button"
              onClick={() => setType("borrowed")}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-xl border p-3 text-center transition-colors",
                type === "borrowed"
                  ? "border-primary/50 bg-primary/10 font-semibold text-primary"
                  : "border-border/70 text-muted-foreground hover:bg-muted"
              )}
            >
              <div className="flex items-center gap-1.5 text-xs">
                <ArrowDownLeft className="size-3.5" />
                <span>I Borrowed Money</span>
              </div>
              <span className="text-[11px] font-normal text-muted-foreground">
                I need to repay
              </span>
            </button>
          </div>

          {/* Contact Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Person / Contact</Label>
              {contacts.length > 0 && (
                <button
                  type="button"
                  className="text-xs font-medium text-primary hover:underline"
                  onClick={() => setIsNewContact(!isNewContact)}
                >
                  {isNewContact ? "Choose existing" : "+ New contact"}
                </button>
              )}
            </div>

            {isNewContact ? (
              <div className="grid gap-2.5 rounded-xl border border-border/70 bg-muted/20 p-3">
                <div>
                  <Label htmlFor="contactName" className="text-xs">
                    Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="contactName"
                    placeholder="e.g. Ramesh Kumar"
                    value={newContactName}
                    onChange={(e) => setNewContactName(e.target.value)}
                    required={isNewContact}
                    className="mt-1 h-8 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label htmlFor="contactEmail" className="text-xs">
                      Email <span className="text-muted-foreground font-normal">(Optional)</span>
                    </Label>
                    <Input
                      id="contactEmail"
                      type="email"
                      placeholder="name@example.com"
                      value={newContactEmail}
                      onChange={(e) => setNewContactEmail(e.target.value)}
                      className="mt-1 h-8 text-xs"
                    />
                  </div>
                  <div>
                    <Label htmlFor="contactPhone" className="text-xs">
                      Phone <span className="text-muted-foreground font-normal">(Optional)</span>
                    </Label>
                    <Input
                      id="contactPhone"
                      placeholder="9876543210"
                      value={newContactPhone}
                      onChange={(e) => setNewContactPhone(e.target.value)}
                      className="mt-1 h-8 text-xs"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <Select
                value={contactId}
                onValueChange={(val) => setContactId(val ?? "")}
                required
              >
                <SelectTrigger className="w-full min-w-0 text-xs">
                  <SelectValue placeholder="Choose a contact">
                    {selectedContact ? (
                      <span className="block truncate font-medium">
                        {selectedContact.name}
                        {selectedContact.phone ? ` (${selectedContact.phone})` : ""}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        Choose a contact
                      </span>
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {contacts.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} {c.phone ? `(${c.phone})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Principal Amount & Dates */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="principal" className="text-xs font-medium">
                Amount (₹) <span className="text-destructive">*</span>
              </Label>
              <Input
                id="principal"
                placeholder="e.g. 50,000"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                required
                className="h-9 font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="startDate" className="text-xs font-medium">
                Start Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dueDate" className="text-xs font-medium">
                Due Date <span className="text-muted-foreground font-normal">(Optional)</span>
              </Label>
              <Input
                id="dueDate"
                type="date"
                min={startDate}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* User-Friendly Interest Agreement with Live Auto-Calculation */}
          <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-3.5">
            <Label className="text-xs font-medium">Interest</Label>

            <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-border/70 bg-background/70 p-1">
              {(
                [
                  { key: "none", label: "No Interest" },
                  { key: "simple", label: "Rate (%)" },
                  { key: "fixed", label: "Fixed (₹)" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setInterestType(opt.key)}
                  className={cn(
                    "rounded-md py-1.5 text-xs font-medium transition-colors",
                    interestType === opt.key
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {interestType === "fixed" && (
              <div className="space-y-1.5">
                <Label htmlFor="fixedInt" className="text-xs font-medium">
                  Fixed Interest Amount (₹) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="fixedInt"
                  placeholder="e.g. 2,000"
                  value={fixedInterestAmount}
                  onChange={(e) => setFixedInterestAmount(e.target.value)}
                  required
                  className="h-9 font-mono text-xs"
                />
              </div>
            )}

            {interestType === "simple" && (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label htmlFor="rate" className="text-xs font-medium">
                    Interest Rate (%) <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="rate"
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="e.g. 12"
                    value={interestRate}
                    onChange={(e) => setInterestRate(e.target.value)}
                    required
                    className="h-9 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Rate Period</Label>
                  <Select
                    value={interestPeriod}
                    onValueChange={(val) =>
                      setInterestPeriod(
                        (val as "annual" | "monthly") ?? "annual"
                      )
                    }
                  >
                    <SelectTrigger className="h-9 w-full text-xs">
                      <SelectValue>
                        {interestPeriod === "annual"
                          ? "Per Year (Annual)"
                          : "Per Month (Monthly)"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="annual">Per Year (Annual)</SelectItem>
                      <SelectItem value="monthly">
                        Per Month (Monthly)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* Automatic Live Interest & Repayment Preview */}
            {interestPreview && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/80 px-3 py-2 text-xs">
                <div>
                  <span className="text-muted-foreground">
                    {interestPreview.note}
                  </span>
                  {interestPreview.interest > 0 && (
                    <span className="ml-2 font-mono font-medium text-amber-600 dark:text-amber-400">
                      +{formatRupees(interestPreview.interest)} interest
                    </span>
                  )}
                </div>
                <div className="font-mono font-semibold text-foreground tabular-nums">
                  Total: {formatRupees(interestPreview.total)}
                </div>
              </div>
            )}
          </div>

          {/* Account Disbursement */}
          <div className="space-y-3 rounded-xl border border-border/70 bg-muted/15 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="disburseToggle" className="text-xs font-medium">
                  Update bank account balance now?
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  {disburseNow
                    ? type === "lent"
                      ? "Money will be deducted from the selected account."
                      : "Money will be added to the selected account."
                    : "Record agreement only without changing any balance yet."}
                </p>
              </div>
              <input
                type="checkbox"
                id="disburseToggle"
                checked={disburseNow}
                onChange={(e) => setDisburseNow(e.target.checked)}
                className="size-4 cursor-pointer rounded accent-primary"
              />
            </div>

            {disburseNow && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">
                  {type === "lent" ? "From Account" : "Deposit Into Account"}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={accountId}
                  onValueChange={(val) => setAccountId(val ?? "")}
                  required
                >
                  <SelectTrigger className="w-full min-w-0 text-xs">
                    <SelectValue placeholder="Choose an account">
                      {selectedAccount ? (
                        <span className="block truncate font-medium">
                          {selectedAccount.account_name} (
                          {formatPaiseToRupees(selectedAccount.current_balance)})
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          Choose an account
                        </span>
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {activeAccounts.map((acc) => (
                      <SelectItem key={acc.account_id} value={acc.account_id}>
                        <div className="flex w-full items-center justify-between gap-3">
                          <span>{acc.account_name}</span>
                          <span className="font-mono text-xs text-muted-foreground">
                            ({formatPaiseToRupees(acc.current_balance)})
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="notes" className="text-xs font-medium">
              Notes <span className="text-muted-foreground font-normal">(Optional)</span>
            </Label>
            <Input
              id="notes"
              placeholder="e.g. Purpose or repayment terms"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="gap-1.5"
            >
              {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
              Create Agreement
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
