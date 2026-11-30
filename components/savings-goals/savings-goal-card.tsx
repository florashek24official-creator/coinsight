"use client";

import { useTransition } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowDownLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/categories/category-icon";
import { SavingsGoalProgressBar } from "@/components/savings-goals/savings-goal-progress-bar";
import { SavingsGoalStatusBadge } from "@/components/savings-goals/savings-goal-status-badge";
import {
  completeSavingsGoalAction,
  pauseSavingsGoalAction,
  resumeSavingsGoalAction,
  type SavingsGoalWithMetrics,
} from "@/lib/savings-goals/actions";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { cn } from "@/lib/utils";

interface SavingsGoalCardProps {
  goal: SavingsGoalWithMetrics;
  onContribute: (goal: SavingsGoalWithMetrics) => void;
  onWithdraw: (goal: SavingsGoalWithMetrics) => void;
  onEdit: (goal: SavingsGoalWithMetrics) => void;
  onArchive: (goal: SavingsGoalWithMetrics) => void;
  onStatusChanged?: () => void;
}

export function SavingsGoalCard({
  goal,
  onContribute,
  onWithdraw,
  onEdit,
  onArchive,
  onStatusChanged,
}: SavingsGoalCardProps) {
  const [isStatusPending, startStatusTransition] = useTransition();

  const isArchived = goal.status === "archived";
  const isPaused = goal.status === "paused";
  const isCompleted = goal.status === "completed";
  const canRecordEntry = goal.status === "active";

  const formattedTargetDate = goal.targetDate
    ? new Date(`${goal.targetDate}T00:00:00Z`).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : null;

  const handleTogglePauseResume = () => {
    startStatusTransition(async () => {
      const action =
        goal.status === "active"
          ? pauseSavingsGoalAction
          : resumeSavingsGoalAction;
      const result = await action(goal.id);
      if (result.status === "success") {
        toast.success(result.message);
        onStatusChanged?.();
      } else {
        toast.error(result.message || "Failed to update goal status.");
      }
    });
  };

  const handleMarkCompleted = () => {
    startStatusTransition(async () => {
      const result = await completeSavingsGoalAction(goal.id);
      if (result.status === "success") {
        toast.success(result.message);
        onStatusChanged?.();
      } else {
        toast.error(result.message || "Failed to mark goal as completed.");
      }
    });
  };

  return (
    <article
      className={cn(
        "glass-card group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 transition-all",
        isArchived && "opacity-75"
      )}
    >
      {/* Top Color Accent Strip */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1 opacity-85"
        style={{ backgroundColor: goal.color || "#14B8A6" }}
      />

      <div className="space-y-4">
        {/* Header: Icon + Name + Status Badge */}
        <div className="flex items-start justify-between gap-3 pt-1">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
              style={{ backgroundColor: goal.color || "#14B8A6" }}
            >
              <CategoryIcon iconName={goal.icon} className="size-5" />
            </span>
            <div className="min-w-0">
              <Link
                href={`/savings-goals/${goal.id}`}
                className="block truncate font-heading text-base font-semibold tracking-tight text-foreground transition-colors hover:text-primary"
              >
                {goal.name}
              </Link>
              {goal.description ? (
                <p className="truncate text-xs text-muted-foreground">
                  {goal.description}
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  {goal.totalEntriesCount}{" "}
                  {goal.totalEntriesCount === 1 ? "entry" : "entries"} recorded
                </p>
              )}
            </div>
          </div>

          <SavingsGoalStatusBadge
            status={goal.status}
            isTargetReached={goal.isTargetReached}
            size="sm"
          />
        </div>

        {/* Saved vs Target Breakdown */}
        <div className="rounded-xl border border-border/60 bg-background/45 p-3.5 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground">Saved Amount</p>
              <p className="font-mono text-xl font-bold tracking-tight text-foreground tabular-nums">
                {formatPaiseToRupees(goal.savedAmountPaise)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted-foreground">Progress</p>
              <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                {goal.progressPercentage.toFixed(1)}%
              </p>
            </div>
          </div>

          <SavingsGoalProgressBar
            percentage={goal.progressPercentage}
            progressBarPercent={goal.progressBarPercent}
            status={goal.status}
            color={goal.color}
            size="md"
            ariaLabel={`${goal.name} savings progress`}
          />

          <div className="grid grid-cols-2 gap-2 border-t border-border/50 pt-2.5 text-xs">
            <div>
              <span className="text-[10px] text-muted-foreground">Target</span>
              <p className="font-mono font-medium text-foreground tabular-nums">
                {formatPaiseToRupees(goal.targetAmountPaise)}
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-muted-foreground">
                {goal.excessAmountPaise > 0 ? "Above Target" : "Remaining"}
              </span>
              <p
                className={cn(
                  "font-mono font-medium tabular-nums",
                  goal.excessAmountPaise > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-foreground"
                )}
              >
                {goal.excessAmountPaise > 0
                  ? `+${formatPaiseToRupees(goal.excessAmountPaise)}`
                  : formatPaiseToRupees(goal.remainingAmountPaise)}
              </p>
            </div>
          </div>
        </div>

        {/* Target Date, Days Remaining & Projection Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          {formattedTargetDate ? (
            <div className="inline-flex items-center gap-1.5">
              <Calendar className="size-3.5 text-primary" />
              <span>Target: {formattedTargetDate}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <Calendar className="size-3.5 text-muted-foreground/60" />
              <span>Flexible target date</span>
            </div>
          )}

          {goal.daysRemaining !== null && !isCompleted && !isArchived && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium",
                goal.daysRemaining < 0
                  ? "border-rose-500/30 bg-rose-500/10 text-rose-500"
                  : goal.daysRemaining <= 30
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-500"
                    : "border-border bg-muted/40 text-muted-foreground"
              )}
            >
              <Clock className="size-2.5" />
              {goal.daysRemaining < 0
                ? `${Math.abs(goal.daysRemaining)}d past target date`
                : goal.daysRemaining === 0
                  ? "Target date is today"
                  : `${goal.daysRemaining}d remaining`}
            </span>
          )}
        </div>

        {/* Historical Projection Line (only when enough data exists) */}
        {goal.projection.hasEnoughData &&
          !goal.projection.isTargetReached &&
          goal.projection.projectedCompletionLabel &&
          goal.status === "active" && (
            <div className="flex items-center justify-between rounded-lg border border-teal-500/20 bg-teal-500/5 px-2.5 py-1.5 text-[11px]">
              <span className="flex items-center gap-1 text-muted-foreground">
                <Sparkles className="size-3 text-teal-500" />
                Projected completion:
              </span>
              <span className="font-medium text-foreground">
                {goal.projection.projectedCompletionLabel}
              </span>
            </div>
          )}
      </div>

      {/* Card Footer Actions */}
      <div className="mt-4 space-y-2.5 border-t border-border/60 pt-3.5">
        {/* Primary Contribution & Withdrawal Buttons */}
        {canRecordEntry ? (
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => onContribute(goal)}
              className="h-8 gap-1.5 text-xs"
            >
              <Plus className="size-3.5" />
              <span>Contribute</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onWithdraw(goal)}
              disabled={goal.savedAmountPaise <= 0}
              className="h-8 gap-1.5 text-xs"
            >
              <ArrowDownLeft className="size-3.5" />
              <span>Withdraw</span>
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-lg border border-dashed border-border/70 bg-muted/20 px-3 py-1.5 text-[11px] text-muted-foreground">
            <span>
              {isPaused
                ? "Goal is paused. Resume to record entries."
                : isCompleted
                  ? "Goal is completed. Resume to record entries."
                  : "Goal is archived. Resume to record entries."}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleTogglePauseResume}
              disabled={isStatusPending}
              className="h-6 px-2 text-[11px] text-primary"
            >
              {isStatusPending ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <>
                  <PlayCircle className="mr-1 size-3" />
                  Resume
                </>
              )}
            </Button>
          </div>
        )}

        {/* Secondary Management Row: View Details, Edit, Pause/Complete, Archive */}
        <div className="flex items-center justify-between gap-1 pt-0.5">
          <Link
            href={`/savings-goals/${goal.id}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80"
          >
            <span>View Details</span>
            <ArrowRight className="size-3" />
          </Link>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onEdit(goal)}
              title="Edit Goal"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <Pencil className="size-3.5" />
              <span className="sr-only">Edit {goal.name}</span>
            </Button>

            {goal.status === "active" && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleTogglePauseResume}
                  disabled={isStatusPending}
                  title="Pause Goal"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-amber-500"
                >
                  <PauseCircle className="size-3.5" />
                  <span className="sr-only">Pause {goal.name}</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleMarkCompleted}
                  disabled={isStatusPending}
                  title="Mark Completed"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-emerald-500"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span className="sr-only">Complete {goal.name}</span>
                </Button>
              </>
            )}

            {(isPaused || isCompleted) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleTogglePauseResume}
                disabled={isStatusPending}
                title="Resume to Active"
                className="h-7 px-2 text-xs text-muted-foreground hover:text-primary"
              >
                <PlayCircle className="size-3.5" />
                <span className="sr-only">Resume {goal.name}</span>
              </Button>
            )}

            {!isArchived && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onArchive(goal)}
                title="Archive Goal"
                className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
              >
                <Archive className="size-3.5" />
                <span className="sr-only">Archive {goal.name}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
