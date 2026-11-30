"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Loader2, Pencil, Plus, Sparkles } from "lucide-react";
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
import { CategoryIcon } from "@/components/categories/category-icon";
import {
  createSavingsGoalAction,
  updateSavingsGoalAction,
  type SavingsGoalWithMetrics,
} from "@/lib/savings-goals/actions";
import { formatPaiseToRupeeInput } from "@/lib/finance/money";
import {
  SAVINGS_GOAL_COLOR_OPTIONS,
  SAVINGS_GOAL_ICON_OPTIONS,
  SAVINGS_GOAL_PRESET_TEMPLATES,
  type SavingsGoalActionState,
} from "@/lib/validations/savings-goals";
import { cn } from "@/lib/utils";

interface SavingsGoalFormDialogProps {
  mode: "create" | "edit";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal?: SavingsGoalWithMetrics | null;
  onSuccess?: () => void;
}

const initialActionState: SavingsGoalActionState = {
  status: "idle",
};

const QUICK_TARGET_PRESETS = [25000, 50000, 100000, 250000, 500000, 1000000];

interface SavingsGoalFormInnerProps {
  mode: "create" | "edit";
  goal?: SavingsGoalWithMetrics | null;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

function SavingsGoalFormInner({
  mode,
  goal,
  onOpenChange,
  onSuccess,
}: SavingsGoalFormInnerProps) {
  const serverAction =
    mode === "edit" ? updateSavingsGoalAction : createSavingsGoalAction;
  const [state, formAction, isPending] = useActionState(
    serverAction,
    initialActionState
  );

  const [name, setName] = useState<string>(
    mode === "edit" && goal ? goal.name : ""
  );
  const [description, setDescription] = useState<string>(
    mode === "edit" && goal && goal.description ? goal.description : ""
  );
  const [targetAmount, setTargetAmount] = useState<string>(
    mode === "edit" && goal
      ? formatPaiseToRupeeInput(
          goal.targetAmountPaiseText ?? goal.targetAmountPaise
        )
      : ""
  );
  const [targetDate, setTargetDate] = useState<string>(
    mode === "edit" && goal && goal.targetDate ? goal.targetDate : ""
  );
  const [selectedIcon, setSelectedIcon] = useState<string>(
    mode === "edit" && goal ? goal.icon : "PiggyBank"
  );
  const [selectedColor, setSelectedColor] = useState<string>(
    mode === "edit" && goal ? goal.color : "#14B8A6"
  );

  useEffect(() => {
    if (state.status === "success") {
      toast.success(
        state.message ||
          (mode === "edit" ? "Savings goal updated." : "Savings goal created.")
      );
      onOpenChange(false);
      onSuccess?.();
    } else if (state.status === "error" && state.message) {
      toast.error(state.message);
    }
  }, [state, mode, onOpenChange, onSuccess]);

  const applyTemplate = (
    template: (typeof SAVINGS_GOAL_PRESET_TEMPLATES)[number]
  ) => {
    setName(template.name);
    setDescription(template.description);
    setSelectedIcon(template.icon);
    setSelectedColor(template.color);
    if (!targetAmount) {
      setTargetAmount(template.suggestedAmount);
    }
  };

  return (
    <form action={formAction} className="space-y-4 py-1">
      {mode === "edit" && goal && (
        <input type="hidden" name="goalId" value={goal.id} />
      )}
      <input type="hidden" name="icon" value={selectedIcon} />
      <input type="hidden" name="color" value={selectedColor} />

      {state.status === "error" && state.message && (
        <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive">
          {state.message}
        </div>
      )}

      {/* Quick Preset Templates in Create Mode */}
      {mode === "create" && (
        <div className="space-y-1.5">
          <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <Sparkles className="size-3 text-primary" />
            Quick Goal Ideas (or type any custom goal below)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SAVINGS_GOAL_PRESET_TEMPLATES.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  name === tpl.name
                    ? "border-primary/40 bg-primary/15 text-foreground"
                    : "border-border/60 bg-background/60 text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <CategoryIcon iconName={tpl.icon} className="size-3" />
                <span>{tpl.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Goal Name + Live Preview Badge */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="goal-name-input" className="text-xs font-medium">
            Goal Name <span className="text-destructive">*</span>
          </Label>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px]">
            <span
              className="flex size-4 items-center justify-center rounded text-white"
              style={{ backgroundColor: selectedColor }}
            >
              <CategoryIcon iconName={selectedIcon} className="size-2.5" />
            </span>
            <span className="max-w-36 truncate font-medium text-foreground">
              {name.trim() || "Preview"}
            </span>
          </div>
        </div>
        <Input
          id="goal-name-input"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Emergency Fund, Wedding Expenses, Europe Trip"
          maxLength={80}
          required
          className="h-9 text-xs"
        />
        {state.fieldErrors?.name && (
          <p className="text-xs text-destructive">
            {state.fieldErrors.name[0]}
          </p>
        )}
      </div>

      {/* Target Amount & Target Date */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="goal-target-amount" className="text-xs font-medium">
              Target Amount (₹) <span className="text-destructive">*</span>
            </Label>
            <span className="text-[10px] text-muted-foreground">INR</span>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs text-muted-foreground">
              ₹
            </span>
            <Input
              id="goal-target-amount"
              name="targetAmount"
              type="text"
              inputMode="decimal"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="1,00,000.00"
              required
              className="h-9 pl-7 font-mono text-xs"
            />
          </div>
          {state.fieldErrors?.targetAmount && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.targetAmount[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="goal-target-date" className="text-xs font-medium">
              Target Date{" "}
              <span className="font-normal text-muted-foreground">
                (Optional)
              </span>
            </Label>
            {targetDate && (
              <button
                type="button"
                onClick={() => setTargetDate("")}
                className="text-[10px] text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            )}
          </div>
          <Input
            id="goal-target-date"
            name="targetDate"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="h-9 font-mono text-xs"
          />
          {state.fieldErrors?.targetDate && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.targetDate[0]}
            </p>
          )}
        </div>
      </div>

      {/* Quick Target Amount Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] text-muted-foreground mr-1">
          Quick targets:
        </span>
        {QUICK_TARGET_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setTargetAmount(String(preset))}
            className="rounded-md border border-border/60 bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            ₹{preset.toLocaleString("en-IN")}
          </button>
        ))}
      </div>

      {/* Description (Optional) */}
      <div className="space-y-1.5">
        <Label htmlFor="goal-description-input" className="text-xs font-medium">
          Description{" "}
          <span className="font-normal text-muted-foreground">(Optional)</span>
        </Label>
        <Input
          id="goal-description-input"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. 6 months of core household expenses kept in high-yield account"
          maxLength={500}
          className="h-9 text-xs"
        />
        {state.fieldErrors?.description && (
          <p className="text-xs text-destructive">
            {state.fieldErrors.description[0]}
          </p>
        )}
      </div>

      {/* Icon Picker */}
      <div className="space-y-1.5">
        <Label className="text-xs font-medium">Goal Icon</Label>
        <div className="grid grid-cols-10 gap-1.5 rounded-xl border border-border/60 bg-background/50 p-2.5">
          {SAVINGS_GOAL_ICON_OPTIONS.map((opt) => {
            const isSelected = selectedIcon === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                aria-label={opt.label}
                onClick={() => setSelectedIcon(opt.id)}
                className={cn(
                  "flex size-8 items-center justify-center rounded-lg border transition-all",
                  isSelected
                    ? "border-primary bg-primary/15 text-primary shadow-2xs"
                    : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <CategoryIcon iconName={opt.id} className="size-4" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Color Picker */}
      <div className="space-y-1.5">
        <Label className="text-xs font-medium">Accent Color</Label>
        <div className="flex flex-wrap gap-2 rounded-xl border border-border/60 bg-background/50 p-2.5">
          {SAVINGS_GOAL_COLOR_OPTIONS.map((c) => {
            const isSelected =
              selectedColor.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.hex}
                type="button"
                title={c.label}
                aria-label={c.label}
                onClick={() => setSelectedColor(c.hex)}
                className={cn(
                  "flex size-6 items-center justify-center rounded-full border-2 transition-transform",
                  isSelected
                    ? "scale-110 border-foreground shadow-sm"
                    : "border-transparent hover:scale-105"
                )}
                style={{ backgroundColor: c.hex }}
              >
                {isSelected && <Check className="size-3 text-white" />}
              </button>
            );
          })}
        </div>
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
        <Button type="submit" size="sm" disabled={isPending} className="gap-1.5">
          {isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>{mode === "edit" ? "Saving..." : "Creating..."}</span>
            </>
          ) : mode === "edit" ? (
            <>
              <Pencil className="size-3.5" />
              <span>Save Changes</span>
            </>
          ) : (
            <>
              <Plus className="size-3.5" />
              <span>Create Goal</span>
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SavingsGoalFormDialog({
  mode,
  open,
  onOpenChange,
  goal,
  onSuccess,
}: SavingsGoalFormDialogProps) {
  const formKey =
    mode === "edit" && goal ? `edit-${goal.id}-${goal.updatedAt}` : "create-new";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            {mode === "edit" ? "Edit Savings Goal" : "Create Savings Goal"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {mode === "edit"
              ? "Update your target amount, target date, or visual style. Historical contributions remain untouched."
              : "Set a target amount and optional target date to track your earmarked savings or linked account transfers."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <SavingsGoalFormInner
            key={formKey}
            mode={mode}
            goal={goal}
            onOpenChange={onOpenChange}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
