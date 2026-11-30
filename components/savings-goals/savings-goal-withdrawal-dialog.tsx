"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  Loader2,
  PiggyBank,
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
  addSavingsGoalWithdrawalAction,
  type SavingsGoalWithMetrics,
  type SelectableTransferItem,
} from "@/lib/savings-goals/actions";
import {
  formatPaiseToRupeeInput,
  formatPaiseToRupees,
  parsePaiseNumericToBigInt,
  parseRupeesToPaise,
} from "@/lib/finance/money";
import type { SavingsGoalActionState } from "@/lib/validations/savings-goals";

interface SavingsGoalWithdrawalDialogProps {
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

interface WithdrawalFormInnerProps {
  goal: SavingsGoalWithMetrics;
  availableTransfers: SelectableTransferItem[];
  todayDateStr: string;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

function WithdrawalFormInner({
  goal,
  availableTransfers,
  todayDateStr,
  onOpenChange,
  onSuccess,
}: WithdrawalFormInnerProps) {
  const [state, formAction, isPending] = useActionState(
    addSavingsGoalWithdrawalAction,
    initialActionState
  );

  const [amount, setAmount] = useState<string>("");
  const [entryDate, setEntryDate] = useState<string>(todayDateStr);
  const [transferId, setTransferId] = useState<string>("none");
  const [note, setNote] = useState<string>("");
  const [confirmed, setConfirmed] = useState<boolean>(false);

  const selectedTransfer = useMemo(
    () =>
      transferId !== "none"
        ? availableTransfers.find((t) => t.id === transferId) ?? null
        : null,
    [availableTransfers, transferId]
  );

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

  const goalSavedBig = useMemo(
    () =>
      parsePaiseNumericToBigInt(
        goal.savedAmountPaiseText ?? goal.savedAmountPaise
      ),
    [goal.savedAmountPaise, goal.savedAmountPaiseText]
  );

  const parsedAmount = useMemo(() => parseRupeesToPaise(amount), [amount]);
  const exceedsSavedBalance =
    parsedAmount.success && parsedAmount.paiseBigInt > goalSavedBig;
  const remainingSavedAfterWithdrawal =
    parsedAmount.success && parsedAmount.paiseBigInt > BigInt(0)
      ? goalSavedBig > parsedAmount.paiseBigInt
        ? goalSavedBig - parsedAmount.paiseBigInt
        : BigInt(0)
      : goalSavedBig;

  const setFractionOfSaved = (numerator: number, denominator: number) => {
    const fractionPaiseBig =
      (goalSavedBig * BigInt(numerator)) / BigInt(denominator);
    setAmount(formatPaiseToRupeeInput(fractionPaiseBig));
  };

  useEffect(() => {
    if (state.status === "success") {
      toast.success(state.message || "Withdrawal recorded.");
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
      <input
        type="hidden"
        name="confirmed"
        value={confirmed ? "true" : "false"}
      />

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
              Target: {formatPaiseToRupees(goal.targetAmountPaise)}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[10px] text-muted-foreground">
            Available Saved Balance
          </p>
          <p className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
            {formatPaiseToRupees(goal.savedAmountPaise)}
          </p>
        </div>
      </div>

      {/* Amount & Date */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="withdraw-amount-input"
              className="text-xs font-medium"
            >
              Withdrawal Amount (₹) <span className="text-destructive">*</span>
            </Label>
            <span className="font-mono text-[10px] text-muted-foreground">
              Max: {formatPaiseToRupees(goal.savedAmountPaise)}
            </span>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs text-muted-foreground">
              ₹
            </span>
            <Input
              id="withdraw-amount-input"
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
              placeholder="1,000.00"
              required
              className="h-9 pl-7 font-mono text-xs read-only:bg-muted/40"
            />
          </div>
          {exceedsSavedBalance && (
            <p className="text-xs text-destructive">
              Cannot exceed available saved amount (
              {formatPaiseToRupees(goal.savedAmountPaise)}).
            </p>
          )}
          {state.fieldErrors?.amount && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.amount[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="withdraw-date-input" className="text-xs font-medium">
            Withdrawal Date <span className="text-destructive">*</span>
          </Label>
          <Input
            id="withdraw-date-input"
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

      {/* Quick Fraction Buttons */}
      {goal.savedAmountPaise > 0 && !selectedTransfer && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground mr-1">
            Quick select:
          </span>
          <button
            type="button"
            onClick={() => setFractionOfSaved(1, 4)}
            className="rounded-md border border-border/60 bg-muted/30 px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            25%
          </button>
          <button
            type="button"
            onClick={() => setFractionOfSaved(1, 2)}
            className="rounded-md border border-border/60 bg-muted/30 px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            50%
          </button>
          <button
            type="button"
            onClick={() => setFractionOfSaved(1, 1)}
            className="rounded-md border border-border/60 bg-muted/30 px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            100% ({formatPaiseToRupees(goal.savedAmountPaise)})
          </button>
        </div>
      )}

      {/* Optional Transfer Association */}
      <div className="space-y-1.5">
        <Label htmlFor="withdraw-transfer-select" className="text-xs font-medium">
          Associated Account Transfer{" "}
          <span className="font-normal text-muted-foreground">(Optional 1:1 Reference)</span>
        </Label>
        <Select
          value={transferId}
          onValueChange={(val) => handleSelectTransfer(val ?? "none")}
        >
          <SelectTrigger id="withdraw-transfer-select" className="h-9 w-full">
            <SelectValue placeholder="Release earmarked funds (No linked transfer)">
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
                  <PiggyBank className="size-3.5 shrink-0 text-amber-500" />
                  <span>
                    Release earmarked allocation (No linked transfer)
                  </span>
                </div>
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">
              <div className="flex items-center gap-2 text-xs">
                <PiggyBank className="size-3.5 text-amber-500" />
                <span>Release earmarked allocation (No linked transfer)</span>
              </div>
            </SelectItem>

            {availableTransfers.map((tr) => {
              const exceedsGoalBalance = tr.amountPaise > goal.savedAmountPaise;
              const isDisabled = tr.isLinked || exceedsGoalBalance;

              return (
                <SelectItem key={tr.id} value={tr.id} disabled={isDisabled}>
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
                      {tr.isLinked ? (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          Linked ({tr.linkedGoalName})
                        </span>
                      ) : exceedsGoalBalance ? (
                        <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-500">
                          Exceeds saved
                        </span>
                      ) : null}
                    </div>
                  </div>
                </SelectItem>
              );
            })}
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
        <Label htmlFor="withdraw-note-input" className="text-xs font-medium">
          Reason / Note{" "}
          <span className="font-normal text-muted-foreground">(Optional)</span>
        </Label>
        <Input
          id="withdraw-note-input"
          name="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Paid goal milestone deposit, Reallocated to emergency repair"
          maxLength={500}
          className="h-9 text-xs"
        />
        {state.fieldErrors?.note && (
          <p className="text-xs text-destructive">
            {state.fieldErrors.note[0]}
          </p>
        )}
      </div>

      {/* Mandatory Withdrawal Confirmation Checkbox */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
        <div className="flex items-start gap-2.5 text-xs">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              Confirm Goal Withdrawal
            </p>
            <p className="text-[11px] text-muted-foreground">
              After this withdrawal, your saved balance in{" "}
              <strong className="font-medium text-foreground">
                {goal.name}
              </strong>{" "}
              will be{" "}
              <span className="font-mono font-semibold text-foreground">
                {formatPaiseToRupees(remainingSavedAfterWithdrawal)}
              </span>
              . No expense or income transaction will be created.
            </p>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-foreground select-none">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="size-3.5 rounded border-border accent-primary"
          />
          <span>
            I confirm recording this withdrawal from &ldquo;{goal.name}&rdquo;
          </span>
        </label>
        {state.fieldErrors?.confirmed && (
          <p className="text-xs text-destructive">
            {state.fieldErrors.confirmed[0]}
          </p>
        )}
      </div>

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
        <Button
          type="submit"
          size="sm"
          disabled={
            isPending ||
            !confirmed ||
            exceedsSavedBalance ||
            goal.savedAmountPaise <= 0
          }
          className="gap-1.5"
        >
          {isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>Recording...</span>
            </>
          ) : (
            <>
              <ArrowDownLeft className="size-3.5" />
              <span>Confirm Withdrawal</span>
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SavingsGoalWithdrawalDialog({
  goal,
  availableTransfers,
  todayDateStr,
  open,
  onOpenChange,
  onSuccess,
}: SavingsGoalWithdrawalDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            Record Goal Withdrawal
          </DialogTitle>
          <DialogDescription className="text-xs">
            Deduct funds from this savings goal&apos;s tracked balance or link an existing transfer.
          </DialogDescription>
        </DialogHeader>

        {open && goal && (
          <WithdrawalFormInner
            key={`withdraw-${goal.id}-${goal.savedAmountPaise}`}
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
