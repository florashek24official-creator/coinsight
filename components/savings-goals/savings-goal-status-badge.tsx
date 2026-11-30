import {
  Archive,
  CheckCircle2,
  PauseCircle,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { SavingsGoalStatus } from "@/src/types/database.types";
import { getSavingsGoalStatusLabel } from "@/lib/validations/savings-goals";
import { cn } from "@/lib/utils";

interface SavingsGoalStatusBadgeProps {
  status: SavingsGoalStatus;
  isTargetReached?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function SavingsGoalStatusBadge({
  status,
  isTargetReached = false,
  size = "md",
  className,
}: SavingsGoalStatusBadgeProps) {
  const label = getSavingsGoalStatusLabel(status);

  const styles: Record<SavingsGoalStatus, string> = {
    active:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    paused:
      "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    completed:
      "border-primary/35 bg-primary/15 text-primary",
    archived:
      "border-border bg-muted/60 text-muted-foreground",
  };

  const Icon =
    status === "active"
      ? TrendingUp
      : status === "paused"
        ? PauseCircle
        : status === "completed"
          ? CheckCircle2
          : Archive;

  return (
    <div className={cn("inline-flex flex-wrap items-center gap-1.5", className)}>
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border font-medium",
          size === "sm"
            ? "px-2 py-0.5 text-[10px]"
            : "px-2.5 py-0.5 text-[11px]",
          styles[status]
        )}
      >
        <Icon className={size === "sm" ? "size-2.5" : "size-3"} aria-hidden="true" />
        <span>{label}</span>
      </span>

      {isTargetReached && status === "active" && (
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border border-teal-500/35 bg-teal-500/10 font-medium text-teal-600 dark:text-teal-400",
            size === "sm"
              ? "px-2 py-0.5 text-[10px]"
              : "px-2.5 py-0.5 text-[11px]"
          )}
        >
          <Sparkles className={size === "sm" ? "size-2.5" : "size-3"} aria-hidden="true" />
          <span>Target Reached</span>
        </span>
      )}
    </div>
  );
}
