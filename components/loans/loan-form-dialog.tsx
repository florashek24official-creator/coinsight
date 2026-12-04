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
import { createLoanAction } from "@/lib/loans/actions";
import type { AccountBalance, LoanContact } from "@/src/types/database.types";
import { formatPaiseToRupees } from "@/lib/finance/money";
import {
  ArrowDownLeft,
  ArrowUpRight,
  HandCoins,
  Loader2,
  Plus,
} from "lucide-react";
import { toast } from "sonner";

interface LoanFormDialogProps {
  contacts: LoanContact[];
  accounts: AccountBalance[];
  trigger?: React.ReactNode;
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

  // Form State
  const [contactId, setContactId] = useState(contacts[0]?.id || "");
  const [newContactName, setNewContactName] = useState("");
  const [newContactEmail, setNewContactEmail] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [type, setType] = useState<"lent" | "borrowed">("lent");
  const [principal, setPrincipal] = useState("");
  const [interestType, setInterestType] = useState<"none" | "fixed" | "simple">("none");
  const [interestRate, setInterestRate] = useState("");
  const [interestPeriod, setInterestPeriod] = useState<"annual" | "monthly">("annual");
  const [fixedInterestAmount, setFixedInterestAmount] = useState("");
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState("");
  const [disburseNow, setDisburseNow] = useState(true);
  const [accountId, setAccountId] = useState(
    accounts.find((a) => a.is_active)?.account_id || ""
  );
  const [notes, setNotes] = useState("");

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
    setAccountId(accounts.find((a) => a.is_active)?.account_id || "");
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
        fixedInterestAmount: interestType === "fixed" ? fixedInterestAmount : undefined,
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
          ? "Lent loan agreement created successfully."
          : "Borrowed loan agreement recorded successfully."
      );
      setOpen(false);
      resetForm();
      router.refresh();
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
            <Button className="gap-2 shadow-2xs font-medium">
              <Plus className="size-4" />
              Add Loan / Debt
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HandCoins className="size-5 text-primary" />
            New Loan / Debt Agreement
          </DialogTitle>
          <DialogDescription>
            Record money lent to someone (receivable asset) or borrowed from someone (debt liability).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          {/* Direction: Lent vs Borrowed */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setType("lent")}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-3 text-center transition-colors ${
                type === "lent"
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold"
                  : "border-border/60 hover:bg-muted text-muted-foreground"
              }`}
            >
              <div className="flex items-center gap-1.5 text-sm">
                <ArrowUpRight className="size-4" />
                I Lent Money
              </div>
              <span className="text-[11px] font-normal text-muted-foreground">
                Outflow now · Asset to receive
              </span>
            </button>

            <button
              type="button"
              onClick={() => setType("borrowed")}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-3 text-center transition-colors ${
                type === "borrowed"
                  ? "border-purple-500/50 bg-purple-500/10 text-purple-600 dark:text-purple-400 font-semibold"
                  : "border-border/60 hover:bg-muted text-muted-foreground"
              }`}
            >
              <div className="flex items-center gap-1.5 text-sm">
                <ArrowDownLeft className="size-4" />
                I Borrowed Money
              </div>
              <span className="text-[11px] font-normal text-muted-foreground">
                Inflow now · Debt to repay
              </span>
            </button>
          </div>

          {/* Contact Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Counterparty Contact</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-primary"
                onClick={() => setIsNewContact(!isNewContact)}
              >
                {isNewContact ? "Select Existing Contact" : "+ Add New Contact"}
              </Button>
            </div>

            {isNewContact ? (
              <div className="grid gap-2.5 rounded-lg border p-3 bg-muted/20">
                <div>
                  <Label htmlFor="contactName" className="text-xs">
                    Contact Name *
                  </Label>
                  <Input
                    id="contactName"
                    placeholder="e.g. Ramesh Kumar, Jane Doe"
                    value={newContactName}
                    onChange={(e) => setNewContactName(e.target.value)}
                    required={isNewContact}
                    className="mt-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label htmlFor="contactEmail" className="text-xs">
                      Email (optional)
                    </Label>
                    <Input
                      id="contactEmail"
                      type="email"
                      placeholder="name@example.com"
                      value={newContactEmail}
                      onChange={(e) => setNewContactEmail(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="contactPhone" className="text-xs">
                      Phone (optional)
                    </Label>
                    <Input
                      id="contactPhone"
                      placeholder="9876543210"
                      value={newContactPhone}
                      onChange={(e) => setNewContactPhone(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <Select value={contactId} onValueChange={(val) => setContactId(val ?? "")} required>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a contact" />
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="principal" className="text-sm font-medium">
                Principal Amount (₹) *
              </Label>
              <Input
                id="principal"
                placeholder="e.g. 50,000"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="startDate" className="text-sm font-medium">
                Start Date *
              </Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dueDate" className="text-sm font-medium">
                Due Date (optional)
              </Label>
              <Input
                id="dueDate"
                type="date"
                min={startDate}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          {/* Interest Configuration */}
          <div className="space-y-2 rounded-xl border p-3.5 bg-muted/20">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Interest Agreement</Label>
                <Select
                  value={interestType}
                  onValueChange={(val) =>
                    setInterestType((val as "none" | "fixed" | "simple") ?? "none")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Interest-Free (0%)</SelectItem>
                    <SelectItem value="fixed">Fixed Agreed Interest (₹)</SelectItem>
                    <SelectItem value="simple">Simple Interest (% p.a. / p.m.)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {interestType === "fixed" && (
                <div className="space-y-1.5">
                  <Label htmlFor="fixedInt" className="text-xs font-medium">
                    Fixed Interest (₹) *
                  </Label>
                  <Input
                    id="fixedInt"
                    placeholder="e.g. 2,000"
                    value={fixedInterestAmount}
                    onChange={(e) => setFixedInterestAmount(e.target.value)}
                    required
                  />
                </div>
              )}

              {interestType === "simple" && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="rate" className="text-xs font-medium">
                      Rate (% / period) *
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
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Period</Label>
                    <Select
                      value={interestPeriod}
                      onValueChange={(val) =>
                        setInterestPeriod((val as "annual" | "monthly") ?? "annual")
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="annual">Per Annum (Annual)</SelectItem>
                        <SelectItem value="monthly">Per Month (Monthly)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Disbursement Details */}
          <div className="space-y-3 rounded-xl border p-3.5 bg-muted/10">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-sm font-medium">
                  Disburse Immediately?
                </Label>
                <p className="text-xs text-muted-foreground">
                  {disburseNow
                    ? type === "lent"
                      ? "Money leaves selected account right now."
                      : "Money deposits into selected account right now."
                    : "Contractual record only. Account balance will NOT change until disbursed."}
                </p>
              </div>
              <input
                type="checkbox"
                id="disburseToggle"
                checked={disburseNow}
                onChange={(e) => setDisburseNow(e.target.checked)}
                className="size-4 accent-primary rounded cursor-pointer"
              />
            </div>

            {disburseNow && (
              <div className="pt-2">
                <Label className="text-xs font-medium">
                  {type === "lent"
                    ? "Deduct Funds From Account *"
                    : "Deposit Funds Into Account *"}
                </Label>
                <Select value={accountId} onValueChange={(val) => setAccountId(val ?? "")} required>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Choose an active account" />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts
                      .filter((a) => a.is_active)
                      .map((acc) => (
                        <SelectItem key={acc.account_id} value={acc.account_id}>
                          {acc.account_name} ({acc.account_type}) · Balance:{" "}
                          {formatPaiseToRupees(acc.current_balance)}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="notes" className="text-sm font-medium">
              Notes (optional)
            </Label>
            <Input
              id="notes"
              placeholder="e.g. Purpose, repayment agreement terms, collateral"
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
              Create Agreement
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
