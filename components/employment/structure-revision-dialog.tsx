"use client";

import { useRef, useState } from "react";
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
import { reviseSalaryStructureAction } from "@/lib/employment/actions";
import {
  calculateSalaryTotals,
  type ComponentAmountInput,
} from "@/lib/employment/calculations";
import { formatPaiseToRupees, parseRupeesToPaise } from "@/lib/finance/money";
import type {
  AccountBalance,
  SalaryComponentCategory,
  SalaryComponentType,
  SalaryStructure,
  SalaryStructureComponent,
} from "@/src/types/database.types";
import { History, Loader2, Plus, Trash2, TrendingUp } from "lucide-react";
import { toast } from "sonner";

interface StructureRevisionDialogProps {
  profileId: string;
  activeStructure:
    | (SalaryStructure & { components: SalaryStructureComponent[] })
    | null;
  accounts: AccountBalance[];
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

interface ComponentRow {
  id: string;
  type: "earning" | "deduction" | "employer_benefit";
  category: string;
  name: string;
  monthlyAmountRupees: string;
  isTaxable: boolean;
}

const PAYDAY_TYPE_LABELS: Record<"fixed_day" | "last_day", string> = {
  fixed_day: "Fixed Day of Month",
  last_day: "Last Day of Month",
};

const WEEKEND_LABELS: Record<"before" | "after" | "exact", string> = {
  before: "Friday Before Weekend",
  after: "Monday After Weekend",
  exact: "Exact Calendar Day",
};

export function StructureRevisionDialog({
  profileId,
  activeStructure,
  accounts,
  trigger,
  onSuccess,
}: StructureRevisionDialogProps) {
  const router = useRouter();
  const nextRowIdRef = useRef(100);
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const initialComponents: ComponentRow[] =
    activeStructure?.components.map((c) => ({
      id: c.id,
      type: c.component_type,
      category: c.component_category,
      name: c.name,
      monthlyAmountRupees: (c.monthly_amount_paise / 100).toFixed(2),
      isTaxable: c.is_taxable,
    })) || [];

  const [effectiveFrom, setEffectiveFrom] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [paydayType, setPaydayType] = useState<"fixed_day" | "last_day">(
    activeStructure?.payday_type || "last_day"
  );
  const [paydayDay, setPaydayDay] = useState(
    String(activeStructure?.payday_day || "1")
  );
  const [weekendHandling, setWeekendHandling] = useState<
    "before" | "after" | "exact"
  >(activeStructure?.weekend_handling || "before");
  const [receivingAccountId, setReceivingAccountId] = useState(
    activeStructure?.receiving_account_id || accounts[0]?.account_id || ""
  );
  const [notes, setNotes] = useState("");
  const [components, setComponents] =
    useState<ComponentRow[]>(initialComponents);

  const calculationInputs: ComponentAmountInput[] = components.map((c) => {
    const parsed = parseRupeesToPaise(c.monthlyAmountRupees);
    return {
      type: c.type,
      amountPaise: parsed.success ? parsed.paiseBigInt : BigInt(0),
    };
  });
  const totals = calculateSalaryTotals(calculationInputs);

  const previousNetPaise = BigInt(activeStructure?.net_monthly_paise || 0);
  const netDeltaPaise = totals.netPaise - previousNetPaise;

  const selectedAccount = accounts.find(
    (acc) => acc.account_id === receivingAccountId
  );

  const handleAddComponent = (
    type: "earning" | "deduction" | "employer_benefit"
  ) => {
    nextRowIdRef.current += 1;
    const newRow: ComponentRow = {
      id: `rev-${nextRowIdRef.current}`,
      type,
      category:
        type === "earning"
          ? "custom_earning"
          : type === "deduction"
            ? "custom_deduction"
            : "custom_benefit",
      name:
        type === "earning"
          ? "Special Allowance"
          : type === "deduction"
            ? "Other Deduction"
            : "Employer Benefit",
      monthlyAmountRupees: "0",
      isTaxable: type === "earning",
    };
    setComponents([...components, newRow]);
  };

  const handleRemoveComponent = (id: string) => {
    if (components.length <= 1) {
      toast.error("At least one component is required.");
      return;
    }
    setComponents(components.filter((c) => c.id !== id));
  };

  const handleComponentChange = (
    id: string,
    field: keyof ComponentRow,
    value: string | boolean | SalaryComponentType | SalaryComponentCategory
  ) => {
    setComponents(
      components.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setIsSubmitting(true);
    try {
      const res = await reviseSalaryStructureAction({
        profileId,
        effectiveFrom,
        paydayType,
        paydayDay: parseInt(paydayDay, 10) || 1,
        weekendHandling,
        receivingAccountId: receivingAccountId || undefined,
        ctcAnnualRupees: (Number(totals.ctcAnnualPaise) / 100).toFixed(2),
        notes: notes.trim() || undefined,
        components: components.map((c) => ({
          type: c.type,
          category: c.category as SalaryComponentCategory,
          name: c.name.trim(),
          monthlyAmountRupees: c.monthlyAmountRupees.trim() || "0",
          isTaxable: c.isTaxable,
        })),
      });

      if (!res.success) {
        toast.error(res.error || "Failed to revise salary structure.");
        setIsSubmitting(false);
        return;
      }

      toast.success("Salary structure revision saved!");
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
            <Button variant="outline" size="sm" className="gap-1.5 text-xs font-medium">
              <TrendingUp className="size-3.5 text-primary" />
              Revise Structure / Appraisal
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="size-5 text-primary" />
            Revise Salary Structure
          </DialogTitle>
          <DialogDescription>
            Record an appraisal, promotion, or tax slab change. Past generated payslips and confirmed payments remain untouched.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="effectiveFrom" className="text-xs">
                Effective From Date *
              </Label>
              <Input
                id="effectiveFrom"
                type="date"
                className="h-9 text-xs"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="revReceivingAccount" className="text-xs">
                Receiving Bank Account
              </Label>
              <Select
                value={receivingAccountId}
                onValueChange={(val) => setReceivingAccountId(val ?? "")}
              >
                <SelectTrigger
                  id="revReceivingAccount"
                  className="h-9 w-full text-xs"
                >
                  <SelectValue placeholder="Select account">
                    {selectedAccount
                      ? `${selectedAccount.account_name} (${selectedAccount.currency})`
                      : "Select account"}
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
          </div>

          {/* Payday Configuration */}
          <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5 space-y-3">
            <h4 className="text-xs font-semibold text-foreground">
              Payday Schedule
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="revPaydayType" className="text-[11px]">
                  Schedule
                </Label>
                <Select
                  value={paydayType}
                  onValueChange={(val) =>
                    setPaydayType(
                      (val ?? "last_day") as "fixed_day" | "last_day"
                    )
                  }
                >
                  <SelectTrigger
                    id="revPaydayType"
                    className="h-8 w-full text-xs"
                  >
                    <SelectValue>{PAYDAY_TYPE_LABELS[paydayType]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="last_day">Last Day of Month</SelectItem>
                    <SelectItem value="fixed_day">
                      Fixed Day of Month
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {paydayType === "fixed_day" && (
                <div className="space-y-1">
                  <Label htmlFor="revPaydayDay" className="text-[11px]">
                    Day (1–31)
                  </Label>
                  <Input
                    id="revPaydayDay"
                    type="number"
                    min="1"
                    max="31"
                    className="h-8 text-xs"
                    value={paydayDay}
                    onChange={(e) => setPaydayDay(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="revWeekendHandling" className="text-[11px]">
                  Weekend Rule
                </Label>
                <Select
                  value={weekendHandling}
                  onValueChange={(val) =>
                    setWeekendHandling(
                      (val ?? "before") as "before" | "after" | "exact"
                    )
                  }
                >
                  <SelectTrigger
                    id="revWeekendHandling"
                    className="h-8 w-full text-xs"
                  >
                    <SelectValue>{WEEKEND_LABELS[weekendHandling]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="before">
                      Friday Before Weekend
                    </SelectItem>
                    <SelectItem value="after">Monday After Weekend</SelectItem>
                    <SelectItem value="exact">Exact Calendar Day</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Components list */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-xs font-semibold text-foreground">
                Revised Monthly Components
              </Label>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddComponent("earning")}
                  className="h-7 gap-1 px-2 text-[11px]"
                >
                  <Plus className="size-3 text-emerald-500" />
                  Earning
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddComponent("deduction")}
                  className="h-7 gap-1 px-2 text-[11px]"
                >
                  <Plus className="size-3 text-rose-500" />
                  Deduction
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddComponent("employer_benefit")}
                  className="h-7 gap-1 px-2 text-[11px]"
                >
                  <Plus className="size-3 text-violet-500" />
                  Benefit
                </Button>
              </div>
            </div>

            <div className="max-h-64 divide-y divide-border/60 overflow-y-auto rounded-xl border border-border/70">
              {components.map((comp) => (
                <div
                  key={comp.id}
                  className="flex items-center gap-2 bg-card/60 p-2.5 transition-colors hover:bg-muted/15"
                >
                  <span
                    className={`w-20 shrink-0 rounded-md px-1.5 py-0.5 text-center text-[10px] font-semibold uppercase ${
                      comp.type === "earning"
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : comp.type === "deduction"
                          ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                          : "bg-violet-500/10 text-violet-600 dark:text-violet-400"
                    }`}
                  >
                    {comp.type === "employer_benefit" ? "Benefit" : comp.type}
                  </span>
                  <Input
                    className="h-8 flex-1 text-xs"
                    value={comp.name}
                    onChange={(e) =>
                      handleComponentChange(comp.id, "name", e.target.value)
                    }
                    required
                  />
                  <div className="relative w-32 shrink-0">
                    <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">
                      ₹
                    </span>
                    <Input
                      className="h-8 pl-6 text-right font-mono text-xs font-semibold tabular-nums"
                      value={comp.monthlyAmountRupees}
                      onChange={(e) =>
                        handleComponentChange(
                          comp.id,
                          "monthlyAmountRupees",
                          e.target.value
                        )
                      }
                      required
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveComponent(comp.id)}
                    className="size-8 shrink-0 p-0 text-muted-foreground hover:text-rose-600"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>

            {/* Revised Totals & Delta */}
            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs sm:grid-cols-3">
              <div>
                <span className="block text-[10px] text-muted-foreground">
                  Revised Gross
                </span>
                <span className="font-mono font-bold text-foreground tabular-nums">
                  {formatPaiseToRupees(totals.grossPaise)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-muted-foreground">
                  Deductions
                </span>
                <span className="font-mono font-bold text-rose-600 tabular-nums dark:text-rose-400">
                  -{formatPaiseToRupees(totals.deductionsPaise)}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <span className="block text-[10px] text-muted-foreground">
                  Revised Net Take-home
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {formatPaiseToRupees(totals.netPaise)}
                  </span>
                  {activeStructure && netDeltaPaise !== BigInt(0) && (
                    <span
                      className={`font-mono text-[10px] font-semibold ${
                        netDeltaPaise > BigInt(0)
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      ({netDeltaPaise > BigInt(0) ? "+" : ""}
                      {formatPaiseToRupees(netDeltaPaise)})
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="revNotes" className="text-xs">
              Revision Reason / Notes (optional)
            </Label>
            <Input
              id="revNotes"
              className="h-9 text-xs"
              placeholder="e.g. Annual compensation appraisal FY27 / Promotion"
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
            <Button type="submit" disabled={isSubmitting} className="gap-2">
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Save Revision
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
