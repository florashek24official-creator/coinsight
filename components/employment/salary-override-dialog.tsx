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
import { overrideSalaryPeriodAction } from "@/lib/employment/actions";
import { formatPaiseToRupees, parseRupeesToPaise } from "@/lib/finance/money";
import type {
  SalaryPeriodComponent,
  SalaryPeriodSummary,
} from "@/src/types/database.types";
import { Edit3, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface SalaryOverrideDialogProps {
  period: SalaryPeriodSummary;
  components: SalaryPeriodComponent[];
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

export function SalaryOverrideDialog({
  period,
  components: initialComponents,
  trigger,
  onSuccess,
}: SalaryOverrideDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [components, setComponents] = useState(
    initialComponents.map((c) => ({
      id: c.id,
      name: c.name,
      type: c.component_type,
      originalPaise: BigInt(c.original_amount_paise),
      effectiveAmountRupees: (c.effective_amount_paise / 100).toFixed(2),
    }))
  );
  const [reason, setReason] = useState("");

  const handleAmountChange = (id: string, val: string) => {
    setComponents(
      components.map((c) =>
        c.id === id ? { ...c, effectiveAmountRupees: val } : c
      )
    );
  };

  // Calculate live preview totals
  let newGrossPaise = BigInt(0);
  let newDeductionsPaise = BigInt(0);

  for (const c of components) {
    const parsed = parseRupeesToPaise(c.effectiveAmountRupees);
    if (!parsed.success) continue;
    if (c.type === "earning") {
      newGrossPaise += parsed.paiseBigInt;
    } else if (c.type === "deduction") {
      newDeductionsPaise += parsed.paiseBigInt;
    }
  }

  const newNetPaise =
    newGrossPaise >= newDeductionsPaise
      ? newGrossPaise - newDeductionsPaise
      : BigInt(0);

  const alreadyPaidPaise = BigInt(period.total_paid_paise);
  const isNetLessThanPaid = newNetPaise < alreadyPaidPaise;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!reason.trim() || reason.trim().length < 3) {
      toast.error("An adjustment reason of at least 3 characters is mandatory.");
      return;
    }

    if (isNetLessThanPaid) {
      toast.error(
        `Overridden net salary (${formatPaiseToRupees(newNetPaise)}) cannot be less than already confirmed payments (${formatPaiseToRupees(alreadyPaidPaise)}).`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await overrideSalaryPeriodAction({
        periodId: period.salary_period_id,
        reason: reason.trim(),
        components: components.map((c) => ({
          id: c.id,
          effectiveAmountRupees: c.effectiveAmountRupees.trim() || "0",
        })),
      });

      if (!res.success) {
        toast.error(res.error || "Failed to save monthly overrides.");
        setIsSubmitting(false);
        return;
      }

      toast.success("Monthly salary components updated successfully!");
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
            <Button variant="outline" size="sm" className="gap-1 text-xs">
              <Edit3 className="size-3" />
              Override Month
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit3 className="size-5 text-primary" />
            Override Salary: {period.period_month}
          </DialogTitle>
          <DialogDescription>
            Adjust individual earnings and deductions for {period.company_name} ({period.period_month}).
            This only affects this single month and preserves the recurring structure.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="rounded-xl border divide-y overflow-hidden max-h-64 overflow-y-auto">
            {components.map((comp) => {
              const parsed = parseRupeesToPaise(comp.effectiveAmountRupees);
              const currentPaise = parsed.success ? parsed.paiseBigInt : BigInt(0);
              const diffPaise = currentPaise - comp.originalPaise;

              return (
                <div
                  key={comp.id}
                  className="p-3 flex items-center justify-between gap-3 text-xs bg-card hover:bg-muted/10 transition-colors"
                >
                  <div className="flex-1 min-w-[140px]">
                    <span className="font-semibold text-foreground block">{comp.name}</span>
                    <span className="text-[11px] text-muted-foreground">
                      Base: {formatPaiseToRupees(comp.originalPaise)}
                    </span>
                  </div>

                  <div className="w-28 text-right">
                    {diffPaise !== BigInt(0) && (
                      <span
                        className={`text-[10px] font-semibold block ${
                          diffPaise > BigInt(0)
                            ? "text-emerald-600"
                            : "text-rose-600"
                        }`}
                      >
                        {diffPaise > BigInt(0) ? "+" : ""}
                        {formatPaiseToRupees(diffPaise)}
                      </span>
                    )}
                  </div>

                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                      ₹
                    </span>
                    <Input
                      className="h-8 text-xs pl-6 font-semibold text-right"
                      value={comp.effectiveAmountRupees}
                      onChange={(e) => handleAmountChange(comp.id, e.target.value)}
                      required
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Totals Preview Card */}
          <div className="rounded-xl border p-3 bg-muted/20 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">New Gross Salary:</span>
              <span className="font-semibold text-foreground">
                {formatPaiseToRupees(newGrossPaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Deductions:</span>
              <span className="font-semibold text-rose-600">
                - {formatPaiseToRupees(newDeductionsPaise)}
              </span>
            </div>
            <div className="flex justify-between border-t pt-1 font-bold">
              <span>New Net Take-home:</span>
              <span className="text-emerald-600 text-sm">
                {formatPaiseToRupees(newNetPaise)}
              </span>
            </div>
            {isNetLessThanPaid && (
              <p className="text-[11px] text-rose-600 font-semibold pt-1">
                Error: Net salary cannot be reduced below the already confirmed paid amount ({formatPaiseToRupees(alreadyPaidPaise)}).
              </p>
            )}
          </div>

          {/* Mandatory Reason */}
          <div className="space-y-1.5">
            <Label htmlFor="overrideReason">
              Adjustment Reason <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="overrideReason"
              placeholder="e.g. Arrears included / Unpaid leave deduction (LWP) / Tax slab adjustment"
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
              disabled={isSubmitting || isNetLessThanPaid || !reason.trim()}
              className="gap-2"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Save Month Overrides
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
