"use client";

import { useTransition } from "react";
import { Archive, Loader2, ShieldCheck } from "lucide-react";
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
import {
  archiveSavingsGoalAction,
  type SavingsGoalWithMetrics,
} from "@/lib/savings-goals/actions";
import { formatPaiseToRupees } from "@/lib/finance/money";

interface SavingsGoalArchiveDialogProps {
  goal: SavingsGoalWithMetrics | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function SavingsGoalArchiveDialog({
  goal,
  open,
  onOpenChange,
  onSuccess,
}: SavingsGoalArchiveDialogProps) {
  const [isPending, startTransition] = useTransition();

  if (!goal) return null;

  const handleArchive = () => {
    startTransition(async () => {
      const result = await archiveSavingsGoalAction(goal.id);
      if (result.status === "success") {
        toast.success(result.message || "Savings goal archived.");
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error(result.message || "Failed to archive savings goal.");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <Archive className="size-4 text-muted-foreground" />
            <span>Archive &ldquo;{goal.name}&rdquo;?</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Archiving removes this goal from your active savings targets while preserving its complete audit history.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2 text-xs">
          <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Current Saved Amount</span>
              <span className="font-mono font-semibold text-foreground">
                {formatPaiseToRupees(goal.savedAmountPaise)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Target Amount</span>
              <span className="font-mono text-muted-foreground">
                {formatPaiseToRupees(goal.targetAmountPaise)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Historical Entries</span>
              <span className="font-mono text-muted-foreground">
                {goal.totalEntriesCount}{" "}
                {goal.totalEntriesCount === 1 ? "record" : "records"}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/5 p-3 text-[11px] text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
            <span>
              Your account balances, transactions, and linked transfers will not be affected. You can view or restore archived goals at any time from the Archived tab.
            </span>
          </div>
        </div>

        <DialogFooter>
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
            type="button"
            variant="default"
            size="sm"
            onClick={handleArchive}
            disabled={isPending}
            className="gap-1.5"
          >
            {isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Archiving...</span>
              </>
            ) : (
              <>
                <Archive className="size-3.5" />
                <span>Archive Goal</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
