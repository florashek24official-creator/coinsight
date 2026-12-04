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
import {
  createSalaryBonusAction,
  recordBonusPaymentAction,
} from "@/lib/employment/actions";
import { formatPaiseToRupees, parseRupeesToPaise } from "@/lib/finance/money";
import type {
  AccountBalance,
  BonusType,
  EmploymentProfile,
  SalaryBonus,
} from "@/src/types/database.types";
import { Award, CheckCircle2, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

export const BONUS_TYPE_LABELS: Record<BonusType, string> = {
  performance: "Performance Bonus",
  annual: "Annual Bonus",
  festival: "Festival / Diwali Bonus",
  joining: "Joining Bonus",
  retention: "Retention Bonus",
  commission: "Sales Commission",
  incentive: "Project Incentive",
  arrears: "Salary Arrears",
  custom: "Other Custom Bonus",
};

interface BonusDialogProps {
  profiles: EmploymentProfile[];
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

export function BonusFormDialog({
  profiles,
  trigger,
  onSuccess,
}: BonusDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [profileId, setProfileId] = useState(profiles[0]?.id || "");
  const [bonusType, setBonusType] = useState<BonusType>("performance");
  const [title, setTitle] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [expectedDate, setExpectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [notes, setNotes] = useState("");

  const parsedAmt = parseRupeesToPaise(amountRupees);
  const selectedProfile = profiles.find((p) => p.id === profileId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!profileId) {
      toast.error("Please select an employment profile.");
      return;
    }

    if (!title.trim()) {
      toast.error("Please enter a title for the bonus.");
      return;
    }

    if (!parsedAmt.success || parsedAmt.paiseBigInt <= BigInt(0)) {
      toast.error("Please enter a valid bonus amount greater than zero.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createSalaryBonusAction({
        profileId,
        bonusType,
        title: title.trim(),
        amountRupees: amountRupees.trim(),
        expectedDate,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to create bonus.");
        setIsSubmitting(false);
        return;
      }

      toast.success("Bonus record created!");
      setOpen(false);
      setTitle("");
      setAmountRupees("");
      setNotes("");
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
              <Plus className="size-4" />
              Add Bonus / Incentive
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Award className="size-5 text-amber-500" />
            Record Bonus or Variable Pay
          </DialogTitle>
          <DialogDescription>
            Track an expected or confirmed performance bonus, joining payout, commission, or arrears.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {profiles.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor="bonusProfile" className="text-xs">
                Employer *
              </Label>
              <Select
                value={profileId}
                onValueChange={(val) => setProfileId(val ?? "")}
              >
                <SelectTrigger id="bonusProfile" className="h-9 w-full text-xs">
                  <SelectValue placeholder="Choose employer">
                    {selectedProfile
                      ? `${selectedProfile.company_name} (${selectedProfile.designation})`
                      : "Choose employer"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {profiles.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.company_name} ({p.designation})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="bonusType" className="text-xs">
                Bonus Category
              </Label>
              <Select
                value={bonusType}
                onValueChange={(val) =>
                  setBonusType((val ?? "performance") as BonusType)
                }
              >
                <SelectTrigger id="bonusType" className="h-9 w-full text-xs">
                  <SelectValue>{BONUS_TYPE_LABELS[bonusType]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(BONUS_TYPE_LABELS) as Array<[BonusType, string]>).map(
                    ([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expectedDate" className="text-xs">
                Expected Date *
              </Label>
              <Input
                id="expectedDate"
                type="date"
                className="h-9 text-xs"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bonusTitle" className="text-xs">
              Title / Description *
            </Label>
            <Input
              id="bonusTitle"
              className="h-9 text-xs"
              placeholder="e.g. FY26 Annual Performance Bonus"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bonusAmount" className="text-xs">
              Net Bonus Amount *
            </Label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                ₹
              </span>
              <Input
                id="bonusAmount"
                className="pl-7 font-mono text-base font-bold tabular-nums"
                placeholder="0.00"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bonusNotes" className="text-xs">
              Notes (optional)
            </Label>
            <Input
              id="bonusNotes"
              className="h-9 text-xs"
              placeholder="e.g. Post-TDS net payout"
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
                !parsedAmt.success ||
                parsedAmt.paiseBigInt <= BigInt(0)
              }
              className="gap-2"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Save Bonus
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface BonusPaymentDialogProps {
  bonus: SalaryBonus;
  accounts: AccountBalance[];
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

export function BonusPaymentDialog({
  bonus,
  accounts,
  trigger,
  onSuccess,
}: BonusPaymentDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [accountId, setAccountId] = useState(accounts[0]?.account_id || "");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [notes, setNotes] = useState("");

  const selectedAccount = accounts.find((acc) => acc.account_id === accountId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!accountId) {
      toast.error("Please select a receiving bank account.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await recordBonusPaymentAction({
        bonusId: bonus.id,
        accountId,
        paymentDate,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to confirm bonus payment.");
        setIsSubmitting(false);
        return;
      }

      toast.success("Bonus deposit confirmed and credited to your account!");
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
            <Button size="sm" variant="outline" className="gap-1.5 text-xs">
              <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              Confirm Deposit
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
            Confirm Bonus Deposit
          </DialogTitle>
          <DialogDescription>
            Confirm receipt of{" "}
            <span className="font-mono font-semibold text-foreground">
              {formatPaiseToRupees(bonus.amount_paise)}
            </span>{" "}
            for &ldquo;{bonus.title}&rdquo;. Creates an income transaction in your chosen account.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <Label htmlFor="depositAccount" className="text-xs">
              Receiving Bank Account *
            </Label>
            <Select
              value={accountId}
              onValueChange={(val) => setAccountId(val ?? "")}
            >
              <SelectTrigger id="depositAccount" className="h-9 w-full text-xs">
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
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="actualDate" className="text-xs">
              Date Received *
            </Label>
            <Input
              id="actualDate"
              type="date"
              className="h-9 text-xs"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="depNotes" className="text-xs">
              Notes (optional)
            </Label>
            <Input
              id="depNotes"
              className="h-9 text-xs"
              placeholder="e.g. Credited via NEFT"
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
              disabled={isSubmitting || accounts.length === 0}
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
