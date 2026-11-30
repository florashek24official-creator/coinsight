import type { SavingsGoalStatus } from "@/src/types/database.types";
import { cn } from "@/lib/utils";

interface SavingsGoalProgressBarProps {
  percentage: number; // Actual progress percentage (can exceed 100%)
  progressBarPercent: number; // Visually clamped 0..100
  status?: SavingsGoalStatus;
  color?: string | null;
  size?: "sm" | "md" | "lg";
  ariaLabel?: string;
  className?: string;
}

export function SavingsGoalProgressBar({
  percentage,
  progressBarPercent,
  status = "active",
  color,
  size = "md",
  ariaLabel = "Savings goal progress",
  className,
}: SavingsGoalProgressBarProps) {
  const clampedWidth = Math.min(100, Math.max(0, progressBarPercent));

  const heightClass =
    size === "sm" ? "h-1.5" : size === "lg" ? "h-3" : "h-2";

  const isMutedStatus = status === "paused" || status === "archived";

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(percentage)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        "relative w-full overflow-hidden rounded-full bg-muted/70 dark:bg-white/[0.07]",
        heightClass,
        className
      )}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-500 ease-out",
          status === "paused" && "bg-amber-500/75",
          status === "archived" && "bg-muted-foreground/50",
          !isMutedStatus && !color && "bg-teal-500"
        )}
        style={{
          width: `${clampedWidth}%`,
          ...(!isMutedStatus && color ? { backgroundColor: color } : {}),
        }}
      />
    </div>
  );
}
