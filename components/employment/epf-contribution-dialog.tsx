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
import { recordEpfContributionAction } from "@/lib/employment/actions";
import { formatPaiseToRupees, parseRupeesToPaise } from "@/lib/finance/money";
import type { EpfAccountSummary } from "@/src/types/database.types";
import { Loader2, PiggyBank, Plus } from "lucide-react";
import { toast } from "sonner";

interface EpfContributionDialogProps {
  accounts: EpfAccountSummary[];
  defaultEmployeeRupees?: string;
  defaultEmployerRupees?: string;
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

const EPF_STATUS_LABELS: Record<
  "expected" | "verified" | "deposited",
  string
> = {
  verified: "Verified (EPFO Passbook)",
  deposited: "Deposited (Employer Receipt)",
  expected: "Expected (Payslip)",
};

export function EpfContributionDialog({
  accounts,
  defaultEmployeeRupees = "1800",
  defaultEmployerRupees = "1800",
  trigger,
  onSuccess,
}: EpfContributionDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [epfAccountId, setEpfAccountId] = useState(
    accounts[0]?.epf_account_id || ""
  );
  const [month, setMonth] = useState(new Date().toISOString().substring(0, 7));
  const [employeeShare, setEmployeeShare] = useState(defaultEmployeeRupees);
  const [employerShare, setEmployerShare] = useState(defaultEmployerRupees);
  const [vpfShare, setVpfShare] = useState("0");
  const [depositDate, setDepositDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [status, setStatus] = useState<"expected" | "verified" | "deposited">(
    "verified"
  );
  const [notes, setNotes] = useState("");

  const parsedEmp = parseRupeesToPaise(employeeShare);
  const parsedEmpr = parseRupeesToPaise(employerShare);
  const parsedVpf = parseRupeesToPaise(vpfShare || "0");

  const totalPaise =
    (parsedEmp.success ? parsedEmp.paiseBigInt : BigInt(0)) +
    (parsedEmpr.success ? parsedEmpr.paiseBigInt : BigInt(0)) +
    (parsedVpf.success ? parsedVpf.paiseBigInt : BigInt(0));

  const selectedEpfAccount = accounts.find(
    (a) => a.epf_account_id === epfAccountId
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!epfAccountId) {
      toast.error("Please select an EPF account.");
      return;
    }

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      toast.error("Please choose a valid contribution month.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await recordEpfContributionAction({
        epfAccountId,
        month,
        employeeShareRupees: employeeShare,
        employerShareRupees: employerShare,
        vpfShareRupees: vpfShare || undefined,
        depositDate: depositDate || undefined,
        status,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to record EPF contribution.");
        setIsSubmitting(false);
        return;
      }

      toast.success("EPF contribution recorded!");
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
              <Plus className="size-3.5" />
              Record Contribution
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PiggyBank className="size-5 text-violet-500" />
            Record EPF Contribution
          </DialogTitle>
          <DialogDescription>
            Record or verify monthly Employee + Employer Provident Fund deposits.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {accounts.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor="epfAccount" className="text-xs">
                EPF Establishment *
              </Label>
              <Select
                value={epfAccountId}
                onValueChange={(val) => setEpfAccountId(val ?? "")}
              >
                <SelectTrigger id="epfAccount" className="h-9 w-full text-xs">
                  <SelectValue placeholder="Choose EPF account">
                    {selectedEpfAccount
                      ? selectedEpfAccount.establishment_name
                      : "Choose EPF account"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((acc) => (
                    <SelectItem
                      key={acc.epf_account_id}
                      value={acc.epf_account_id}
                    >
                      {acc.establishment_name}
                      {acc.uan ? ` (UAN: ${acc.uan})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="contribMonth" className="text-xs">
                Wage Month *
              </Label>
              <Input
                id="contribMonth"
                type="month"
                className="h-9 text-xs"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contribStatus" className="text-xs">
                Passbook Status
              </Label>
              <Select
                value={status}
                onValueChange={(val) =>
                  setStatus(
                    (val ?? "verified") as "expected" | "deposited" | "verified"
                  )
                }
              >
                <SelectTrigger id="contribStatus" className="h-9 w-full text-xs">
                  <SelectValue>{EPF_STATUS_LABELS[status]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="verified">
                    Verified (EPFO Passbook)
                  </SelectItem>
                  <SelectItem value="deposited">
                    Deposited (Employer Receipt)
                  </SelectItem>
                  <SelectItem value="expected">Expected (Payslip)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Share amounts */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="empShare" className="text-[11px]">
                Employee Share
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-xs text-muted-foreground">
                  ₹
                </span>
                <Input
                  id="empShare"
                  className="h-9 pl-5 font-mono text-xs font-medium tabular-nums"
                  value={employeeShare}
                  onChange={(e) => setEmployeeShare(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="emprShare" className="text-[11px]">
                Employer Share
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-xs text-muted-foreground">
                  ₹
                </span>
                <Input
                  id="emprShare"
                  className="h-9 pl-5 font-mono text-xs font-medium tabular-nums"
                  value={employerShare}
                  onChange={(e) => setEmployerShare(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="vpfShare" className="text-[11px]">
                VPF (Optional)
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-xs text-muted-foreground">
                  ₹
                </span>
                <Input
                  id="vpfShare"
                  className="h-9 pl-5 font-mono text-xs font-medium tabular-nums"
                  value={vpfShare}
                  onChange={(e) => setVpfShare(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-violet-500/20 bg-violet-500/8 p-3 text-xs">
            <span className="text-muted-foreground">Total Added to Corpus</span>
            <span className="font-mono text-sm font-bold text-violet-600 tabular-nums dark:text-violet-400">
              {formatPaiseToRupees(totalPaise)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="depositDate" className="text-xs">
                Credit Date (optional)
              </Label>
              <Input
                id="depositDate"
                type="date"
                className="h-9 text-xs"
                value={depositDate}
                onChange={(e) => setDepositDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="epfContribNotes" className="text-xs">
                Notes (optional)
              </Label>
              <Input
                id="epfContribNotes"
                className="h-9 text-xs"
                placeholder="Passbook ref"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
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
            <Button type="submit" disabled={isSubmitting} className="gap-2">
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Save Contribution
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
