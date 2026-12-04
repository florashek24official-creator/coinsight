"use client";

import { useTransition } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowDownLeft,
  Calendar,
  CheckCircle2,
  Eye,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
        "glass-card group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 transition-all hover:border-primary/35",
        isArchived && "opacity-75"
      )}
    >
      {/* Top Color Accent Strip */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 opacity-85"
        style={{ backgroundColor: goal.color || "#14B8A6" }}
      />

      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white shadow-2xs"
              style={{ backgroundColor: goal.color || "#14B8A6" }}
            >
              <CategoryIcon iconName={goal.icon} className="size-4" />
            </span>
            <div className="min-w-0">
              <Link
                href={`/savings-goals/${goal.id}`}
                className="block truncate font-heading text-sm font-semibold text-foreground transition-colors hover:text-primary"
              >
                {goal.name}
              </Link>
              <p className="text-[11px] text-muted-foreground">
                {goal.totalEntriesCount}{" "}
                {goal.totalEntriesCount === 1 ? "entry" : "entries"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <SavingsGoalStatusBadge
              status={goal.status}
              isTargetReached={goal.isTargetReached}
              size="sm"
            />
            <DropdownMenu>
              <DropdownMenuTrigger
                disabled={isStatusPending}
                className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <MoreHorizontal className="size-4" />
                <span className="sr-only">Goal actions</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem
                  render={<Link href={`/savings-goals/${goal.id}`} />}
                >
                  <Eye className="mr-2 size-3.5 text-muted-foreground" />
                  View Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onEdit(goal)}>
                  <Pencil className="mr-2 size-3.5 text-muted-foreground" />
                  Edit Goal
                </DropdownMenuItem>
                {goal.status === "active" && (
                  <>
                    <DropdownMenuItem onClick={handleTogglePauseResume}>
                      <PauseCircle className="mr-2 size-3.5 text-amber-500" />
                      Pause
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleMarkCompleted}>
                      <CheckCircle2 className="mr-2 size-3.5 text-emerald-500" />
                      Mark Complete
                    </DropdownMenuItem>
                  </>
                )}
                {(isPaused || isCompleted) && (
                  <DropdownMenuItem onClick={handleTogglePauseResume}>
                    <PlayCircle className="mr-2 size-3.5 text-primary" />
                    Resume
                  </DropdownMenuItem>
                )}
                {!isArchived && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => onArchive(goal)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Archive className="mr-2 size-3.5" />
                      Archive
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Saved vs Target + Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-lg font-bold text-foreground tabular-nums">
              {formatPaiseToRupees(goal.savedAmountPaise)}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                / {formatPaiseToRupees(goal.targetAmountPaise)}
              </span>
            </p>
            <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
              {goal.progressPercentage.toFixed(0)}%
            </span>
          </div>

          <SavingsGoalProgressBar
            percentage={goal.progressPercentage}
            progressBarPercent={goal.progressBarPercent}
            status={goal.status}
            color={goal.color}
            size="md"
            ariaLabel={`${goal.name} savings progress`}
          />

          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className={cn(
                "font-medium",
                goal.excessAmountPaise > 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-muted-foreground"
              )}
            >
              {goal.excessAmountPaise > 0
                ? `+${formatPaiseToRupees(goal.excessAmountPaise)} above target`
                : `${formatPaiseToRupees(goal.remainingAmountPaise)} left`}
            </span>

            {formattedTargetDate && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Calendar className="size-3" />
                {formattedTargetDate}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Primary Action Row */}
      <div className="mt-4 border-t border-border/50 pt-3">
        {canRecordEntry ? (
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => onContribute(goal)}
              className="h-8 gap-1.5 text-xs"
            >
              <Plus className="size-3.5" />
              <span>Add Money</span>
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
          <div className="flex items-center justify-between rounded-lg border border-dashed border-border/70 bg-muted/30 px-3 py-1.5 text-[11px] text-muted-foreground">
            <span>
              {isPaused ? "Paused" : isCompleted ? "Completed" : "Archived"}
            </span>
            <button
              type="button"
              onClick={handleTogglePauseResume}
              disabled={isStatusPending}
              className="font-medium text-primary hover:underline disabled:opacity-50"
            >
              {isStatusPending ? "Updating..." : "Resume"}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
