import {
  AlertTriangle,
  Archive,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  PauseCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { SubscriptionStatus } from "@/src/types/database.types";
import {
  type SubscriptionReminderEvaluation,
  getSubscriptionStatusLabel,
} from "@/lib/validations/subscriptions";
import { cn } from "@/lib/utils";

interface SubscriptionStatusBadgeProps {
  status: SubscriptionStatus;
  isArchived?: boolean;
  reminderEval?: SubscriptionReminderEvaluation;
  size?: "sm" | "md";
  className?: string;
}

export function SubscriptionStatusBadge({
  status,
  isArchived = false,
  reminderEval,
  size = "md",
  className,
}: SubscriptionStatusBadgeProps) {
  const label = getSubscriptionStatusLabel(status);

  const styles: Record<SubscriptionStatus, string> = {
    active:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    trial:
      "border-sky-500/35 bg-sky-500/10 text-sky-600 dark:text-sky-400",
    paused:
      "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    cancelled:
      "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
    expired:
      "border-border bg-muted/60 text-muted-foreground",
  };

  const Icon =
    status === "active"
      ? CheckCircle2
      : status === "trial"
        ? Sparkles
        : status === "paused"
          ? PauseCircle
          : status === "cancelled"
            ? XCircle
            : Clock;

  const badgeSizeClass =
    size === "sm"
      ? "px-2 py-0.5 text-[10px]"
      : "px-2.5 py-0.5 text-[11px]";
  const iconSizeClass = size === "sm" ? "size-2.5" : "size-3";

  return (
    <div className={cn("inline-flex flex-wrap items-center gap-1.5", className)}>
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border font-medium",
          badgeSizeClass,
          styles[status]
        )}
      >
        <Icon className={iconSizeClass} aria-hidden="true" />
        <span>{label}</span>
      </span>

      {isArchived && (
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border border-border bg-muted/70 font-medium text-muted-foreground",
            badgeSizeClass
          )}
        >
          <Archive className={iconSizeClass} aria-hidden="true" />
          <span>Archived</span>
        </span>
      )}

      {reminderEval?.isTrialExpiredActionRequired && (
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/10 font-medium text-rose-600 dark:text-rose-400",
            badgeSizeClass
          )}
        >
          <AlertTriangle className={iconSizeClass} aria-hidden="true" />
          <span>Trial Ended</span>
        </span>
      )}

      {!reminderEval?.isTrialExpiredActionRequired &&
        reminderEval?.isPaymentOverdue && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/10 font-medium text-rose-600 dark:text-rose-400",
              badgeSizeClass
            )}
          >
            <AlertTriangle className={iconSizeClass} aria-hidden="true" />
            <span>Payment Due</span>
          </span>
        )}

      {reminderEval?.isPaymentDueToday && (
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 font-medium text-amber-600 dark:text-amber-400",
            badgeSizeClass
          )}
        >
          <CalendarClock className={iconSizeClass} aria-hidden="true" />
          <span>Due Today</span>
        </span>
      )}

      {!reminderEval?.isPaymentDueToday &&
        !reminderEval?.isPaymentOverdue &&
        reminderEval?.isReminderWindowActive && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/10 font-medium text-primary",
              badgeSizeClass
            )}
          >
            <Bell className={iconSizeClass} aria-hidden="true" />
            <span>
              In {reminderEval.daysUntilNextBilling}d
            </span>
          </span>
        )}
    </div>
  );
}
