"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Info,
  Loader2,
  PiggyBank,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { CategoryIcon } from "@/components/categories/category-icon";
import {
  addSavingsGoalContributionAction,
  type SavingsGoalWithMetrics,
  type SelectableTransferItem,
} from "@/lib/savings-goals/actions";
import {
  formatPaiseToRupeeInput,
  formatPaiseToRupees,
  parsePaiseNumericToBigInt,
  parseRupeesToPaise,
} from "@/lib/finance/money";
import {
  computeSavingsGoalMetrics,
  type SavingsGoalActionState,
} from "@/lib/validations/savings-goals";

interface SavingsGoalContributionDialogProps {
  goal: SavingsGoalWithMetrics | null;
  availableTransfers: SelectableTransferItem[];
  todayDateStr: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const initialActionState: SavingsGoalActionState = {
  status: "idle",
};

const QUICK_CONTRIB_PRESETS = [1000, 2500, 5000, 10000, 25000];

interface ContributionFormInnerProps {
  goal: SavingsGoalWithMetrics;
  availableTransfers: SelectableTransferItem[];
  todayDateStr: string;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

function ContributionFormInner({
  goal,
  availableTransfers,
  todayDateStr,
  onOpenChange,
  onSuccess,
}: ContributionFormInnerProps) {
  const [state, formAction, isPending] = useActionState(
    addSavingsGoalContributionAction,
    initialActionState
  );

  const [amount, setAmount] = useState<string>("");
  const [entryDate, setEntryDate] = useState<string>(todayDateStr);
  const [transferId, setTransferId] = useState<string>("none");
  const [note, setNote] = useState<string>("");

  const selectedTransfer = useMemo(
    () =>
      transferId !== "none"
        ? availableTransfers.find((t) => t.id === transferId) ?? null
        : null,
    [availableTransfers, transferId]
  );

  // When a user selects a transfer, auto-fill amount and date using BigInt formatting
  const handleSelectTransfer = (nextTransferId: string) => {
    setTransferId(nextTransferId);
    if (nextTransferId !== "none") {
      const tr = availableTransfers.find((t) => t.id === nextTransferId);
      if (tr) {
        setAmount(formatPaiseToRupeeInput(tr.amountPaise));
        setEntryDate(tr.transferDate);
      }
    }
  };

  // Live preview of goal balance after this contribution using BigInt
  const parsedAmount = useMemo(() => parseRupeesToPaise(amount), [amount]);
  const previewMetrics = useMemo(() => {
    const addedBig =
      parsedAmount.success && parsedAmount.paiseBigInt > BigInt(0)
        ? parsedAmount.paiseBigInt
        : BigInt(0);
    const currentSavedBig = parsePaiseNumericToBigInt(
      goal.savedAmountPaiseText ?? goal.savedAmountPaise
    );
    return computeSavingsGoalMetrics(
      goal.targetAmountPaiseText ?? goal.targetAmountPaise,
      [
        {
          entry_type: "contribution",
          amount: currentSavedBig + addedBig,
        },
      ]
    );
  }, [
    goal.targetAmountPaise,
    goal.targetAmountPaiseText,
    goal.savedAmountPaise,
    goal.savedAmountPaiseText,
    parsedAmount,
  ]);

  useEffect(() => {
    if (state.status === "success") {
      toast.success(state.message || "Contribution recorded.");
      onOpenChange(false);
      onSuccess?.();
    } else if (state.status === "error" && state.message) {
      toast.error(state.message);
    }
  }, [state, onOpenChange, onSuccess]);

  return (
    <form action={formAction} className="space-y-4 py-1">
      <input type="hidden" name="goalId" value={goal.id} />
      <input type="hidden" name="transferId" value={transferId} />

      {state.status === "error" && state.message && (
        <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive">
          {state.message}
        </div>
      )}

      {/* Goal Context Header */}
      <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/30 p-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-xl text-white"
            style={{ backgroundColor: goal.color || "#14B8A6" }}
          >
            <CategoryIcon iconName={goal.icon} className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-foreground">
              {goal.name}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Saved:{" "}
              <span className="font-mono font-medium text-foreground">
                {formatPaiseToRupees(goal.savedAmountPaise)}
              </span>{" "}
              / {formatPaiseToRupees(goal.targetAmountPaise)}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[10px] text-muted-foreground">Remaining</p>
          <p className="font-mono text-xs font-semibold text-foreground">
            {formatPaiseToRupees(goal.remainingAmountPaise)}
          </p>
        </div>
      </div>

      {/* Accounting Explanation Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-teal-500/25 bg-teal-500/5 p-3 text-[11px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-teal-500" />
        <div>
          <strong className="font-medium text-foreground">
            How contributions work:
          </strong>{" "}
          A savings goal is not tied to a specific account. You can record an earmarked allocation within your existing balances or associate an existing asset-to-asset transfer (1:1 exact amount reference). No new transaction or transfer is created.
        </div>
      </div>

      {/* Amount & Date */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="contrib-amount-input" className="text-xs font-medium">
              Contribution Amount (₹) <span className="text-destructive">*</span>
            </Label>
            {selectedTransfer ? (
              <span className="text-[10px] font-medium text-primary">
                Locked to transfer amount
              </span>
            ) : goal.remainingAmountPaise > 0 ? (
              <button
                type="button"
                onClick={() =>
                  setAmount(
                    formatPaiseToRupeeInput(
                      goal.remainingAmountPaiseText ?? goal.remainingAmountPaise
                    )
                  )
                }
                className="text-[10px] font-medium text-primary hover:underline"
              >
                Fill remaining ({formatPaiseToRupees(goal.remainingAmountPaise)})
              </button>
            ) : null}
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs text-muted-foreground">
              ₹
            </span>
            <Input
              id="contrib-amount-input"
              name="amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                if (!selectedTransfer) {
                  setAmount(e.target.value);
                }
              }}
              readOnly={Boolean(selectedTransfer)}
              placeholder="5,000.00"
              required
              className="h-9 pl-7 font-mono text-xs read-only:bg-muted/40"
            />
          </div>
          {state.fieldErrors?.amount && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.amount[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contrib-date-input" className="text-xs font-medium">
            Contribution Date <span className="text-destructive">*</span>
          </Label>
          <Input
            id="contrib-date-input"
            name="entryDate"
            type="date"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            required
            className="h-9 font-mono text-xs"
          />
          {state.fieldErrors?.entryDate && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.entryDate[0]}
            </p>
          )}
        </div>
      </div>

      {/* Quick Contribution Pills */}
      {!selectedTransfer && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground mr-1">
            Quick add:
          </span>
          {QUICK_CONTRIB_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmount(String(preset))}
              className="rounded-md border border-border/60 bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              +₹{preset.toLocaleString("en-IN")}
            </button>
          ))}
        </div>
      )}

      {/* Optional Transfer Association */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="contrib-transfer-select" className="text-xs font-medium">
            Funding Source / Transfer Association{" "}
            <span className="font-normal text-muted-foreground">(Optional)</span>
          </Label>
        </div>

        <Select
          value={transferId}
          onValueChange={(val) => handleSelectTransfer(val ?? "none")}
        >
          <SelectTrigger id="contrib-transfer-select" className="h-9 w-full">
            <SelectValue placeholder="Earmarked within existing account (No transfer)">
              {selectedTransfer ? (
                <div className="flex items-center gap-2 min-w-0 text-xs">
                  <ArrowLeftRight className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate font-medium">
                    {selectedTransfer.fromAccountName} →{" "}
                    {selectedTransfer.toAccountName}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                    ({formatPaiseToRupees(selectedTransfer.amountPaise)} •{" "}
                    {selectedTransfer.transferDate})
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs">
                  <PiggyBank className="size-3.5 shrink-0 text-teal-500" />
                  <span>
                    Earmarked within existing account (No linked transfer)
                  </span>
                </div>
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">
              <div className="flex items-center gap-2 text-xs">
                <PiggyBank className="size-3.5 text-teal-500" />
                <span>
                  Earmarked within existing account (No linked transfer)
                </span>
              </div>
            </SelectItem>

            {availableTransfers.map((tr) => (
              <SelectItem
                key={tr.id}
                value={tr.id}
                disabled={tr.isLinked}
              >
                <div className="flex items-center justify-between w-full gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <ArrowLeftRight className="size-3.5 shrink-0 text-primary" />
                    <span className="truncate">
                      {tr.fromAccountName} → {tr.toAccountName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px]">
                      {formatPaiseToRupees(tr.amountPaise)}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {tr.transferDate}
                    </span>
                    {tr.isLinked && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        Linked ({tr.linkedGoalName})
                      </span>
                    )}
                  </div>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {state.fieldErrors?.transferId && (
          <p className="text-xs text-destructive">
            {state.fieldErrors.transferId[0]}
          </p>
        )}
      </div>

      {/* Optional Note */}
      <div className="space-y-1.5">
        <Label htmlFor="contrib-note-input" className="text-xs font-medium">
          Note{" "}
          <span className="font-normal text-muted-foreground">(Optional)</span>
        </Label>
        <Input
          id="contrib-note-input"
          name="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Monthly salary allocation, Bonus savings"
          maxLength={500}
          className="h-9 text-xs"
        />
        {state.fieldErrors?.note && (
          <p className="text-xs text-destructive">
            {state.fieldErrors.note[0]}
          </p>
        )}
      </div>

      {/* Live Updated Progress Preview */}
      {parsedAmount.success && parsedAmount.paise > 0 && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">New Saved Balance</span>
            <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              {formatPaiseToRupees(previewMetrics.savedAmountPaise)} (
              {previewMetrics.progressPercentage.toFixed(1)}%)
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Remaining after contribution</span>
            <span className="font-mono">
              {formatPaiseToRupees(previewMetrics.remainingAmountPaise)}
            </span>
          </div>
        </div>
      )}

      <DialogFooter className="pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onOpenChange(false)}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={isPending} className="gap-1.5">
          {isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>Recording...</span>
            </>
          ) : (
            <>
              <Plus className="size-3.5" />
              <span>Add Contribution</span>
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SavingsGoalContributionDialog({
  goal,
  availableTransfers,
  todayDateStr,
  open,
  onOpenChange,
  onSuccess,
}: SavingsGoalContributionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            Add Goal Contribution
          </DialogTitle>
          <DialogDescription className="text-xs">
            Record funds earmarked toward this savings goal or associate an existing inter-account transfer.
          </DialogDescription>
        </DialogHeader>

        {open && goal && (
          <ContributionFormInner
            key={`contrib-${goal.id}-${goal.savedAmountPaise}`}
            goal={goal}
            availableTransfers={availableTransfers}
            todayDateStr={todayDateStr}
            onOpenChange={onOpenChange}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
