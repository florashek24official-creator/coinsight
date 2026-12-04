"use client";

import { useTransition } from "react";
import Link from "next/link";
import {
  Archive,
  Calendar,
  CalendarSync,
  CheckCircle2,
  Clock,
  Eye,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  RotateCcw,
  XCircle,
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
import { SubscriptionStatusBadge } from "@/components/subscriptions/subscription-status-badge";
import {
  archiveSubscriptionAction,
  cancelSubscriptionAction,
  markSubscriptionExpiredAction,
  pauseSubscriptionAction,
  resumeSubscriptionAction,
  unarchiveSubscriptionAction,
  type SubscriptionWithMetrics,
} from "@/lib/subscriptions/actions";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { cn } from "@/lib/utils";

interface SubscriptionCardProps {
  subscription: SubscriptionWithMetrics;
  onRecordPayment: (sub: SubscriptionWithMetrics) => void;
  onEdit: (sub: SubscriptionWithMetrics) => void;
  onStatusChanged?: () => void;
}

export function SubscriptionCard({
  subscription,
  onRecordPayment,
  onEdit,
  onStatusChanged,
}: SubscriptionCardProps) {
  const [isPending, startTransition] = useTransition();

  const canRecordPayment =
    !subscription.isArchived &&
    (subscription.status === "active" || subscription.status === "trial");

  const formattedNextDate = new Date(
    `${subscription.nextBillingDate}T00:00:00Z`
  ).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  const runLifecycleAction = (
    action: (id: string) => Promise<{ status: string; message?: string }>
  ) => {
    startTransition(async () => {
      const result = await action(subscription.id);
      if (result.status === "success") {
        toast.success(result.message);
        onStatusChanged?.();
      } else {
        toast.error(result.message || "Unable to update subscription.");
      }
    });
  };

  const accentColor = subscription.category?.color || "#8B5CF6";
  const days = subscription.reminderEval.daysUntilNextBilling;

  return (
    <article
      className={cn(
        "glass-card group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 transition-all hover:border-primary/35",
        subscription.isArchived && "opacity-75"
      )}
    >
      {/* Top Accent Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 opacity-85"
        style={{ backgroundColor: accentColor }}
      />

      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white shadow-2xs"
              style={{ backgroundColor: accentColor }}
            >
              {subscription.category?.icon ? (
                <CategoryIcon
                  iconName={subscription.category.icon}
                  className="size-4"
                />
              ) : (
                <CalendarSync className="size-4" />
              )}
            </span>
            <div className="min-w-0">
              <Link
                href={`/subscriptions/${subscription.id}`}
                className="block truncate font-heading text-sm font-semibold text-foreground transition-colors hover:text-primary"
              >
                {subscription.name}
              </Link>
              <p className="truncate text-[11px] text-muted-foreground">
                {subscription.provider ||
                  subscription.category?.name ||
                  subscription.frequencyLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <SubscriptionStatusBadge
              status={subscription.status}
              isArchived={subscription.isArchived}
              reminderEval={subscription.reminderEval}
              size="sm"
            />
            <DropdownMenu>
              <DropdownMenuTrigger
                disabled={isPending}
                className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <MoreHorizontal className="size-4" />
                <span className="sr-only">Subscription actions</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem
                  render={<Link href={`/subscriptions/${subscription.id}`} />}
                >
                  <Eye className="mr-2 size-3.5 text-muted-foreground" />
                  View Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onEdit(subscription)}>
                  <Pencil className="mr-2 size-3.5 text-muted-foreground" />
                  Edit
                </DropdownMenuItem>

                {!subscription.isArchived &&
                  (subscription.status === "active" ||
                    subscription.status === "trial") && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() =>
                          runLifecycleAction(pauseSubscriptionAction)
                        }
                      >
                        <PauseCircle className="mr-2 size-3.5 text-amber-500" />
                        Pause
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() =>
                          runLifecycleAction(markSubscriptionExpiredAction)
                        }
                      >
                        <Clock className="mr-2 size-3.5 text-muted-foreground" />
                        Mark Expired
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() =>
                          runLifecycleAction(cancelSubscriptionAction)
                        }
                        className="text-rose-600 focus:text-rose-600 dark:text-rose-400"
                      >
                        <XCircle className="mr-2 size-3.5" />
                        Cancel
                      </DropdownMenuItem>
                    </>
                  )}

                {(subscription.status === "paused" ||
                  subscription.status === "cancelled" ||
                  subscription.status === "expired") &&
                  !subscription.isArchived && (
                    <DropdownMenuItem
                      onClick={() =>
                        runLifecycleAction(resumeSubscriptionAction)
                      }
                    >
                      <PlayCircle className="mr-2 size-3.5 text-primary" />
                      Resume
                    </DropdownMenuItem>
                  )}

                {subscription.isArchived ? (
                  <DropdownMenuItem
                    onClick={() =>
                      runLifecycleAction(unarchiveSubscriptionAction)
                    }
                  >
                    <RotateCcw className="mr-2 size-3.5 text-primary" />
                    Restore
                  </DropdownMenuItem>
                ) : (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() =>
                        runLifecycleAction(archiveSubscriptionAction)
                      }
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

        {/* Amount & Next Billing */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-xl font-bold text-foreground tabular-nums">
              {formatPaiseToRupees(subscription.amountPaiseText)}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                {subscription.frequencyShortLabel}
              </span>
            </p>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              Paid: {formatPaiseToRupees(subscription.totalPaidPaiseText)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            {subscription.reminderEval.generatesFutureBillingEvents ? (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Calendar className="size-3.5 text-primary" />
                <span>Next: {formattedNextDate}</span>
              </span>
            ) : (
              <span className="text-muted-foreground">
                No upcoming billing
              </span>
            )}

            {subscription.reminderEval.generatesFutureBillingEvents &&
              days !== null && (
                <span
                  className={cn(
                    "font-mono text-[11px] font-medium",
                    days < 0
                      ? "text-rose-500"
                      : days <= 3
                        ? "text-amber-500"
                        : "text-muted-foreground"
                  )}
                >
                  {days < 0
                    ? `${Math.abs(days)}d overdue`
                    : days === 0
                      ? "Due today"
                      : `in ${days}d`}
                </span>
              )}
          </div>

          {subscription.account && (
            <p className="text-[11px] text-muted-foreground">
              Account: {subscription.account.name}
            </p>
          )}
        </div>
      </div>

      {/* Primary Action */}
      <div className="mt-4 border-t border-border/50 pt-3">
        {canRecordPayment ? (
          <Button
            type="button"
            size="sm"
            onClick={() => onRecordPayment(subscription)}
            className="h-8 w-full gap-1.5 text-xs"
          >
            <CheckCircle2 className="size-3.5" />
            <span>Record Payment</span>
          </Button>
        ) : (
          <div className="flex items-center justify-between rounded-lg border border-dashed border-border/70 bg-muted/30 px-3 py-1.5 text-[11px] text-muted-foreground">
            <span className="capitalize">
              {subscription.isArchived ? "Archived" : subscription.status}
            </span>
            <button
              type="button"
              onClick={() =>
                runLifecycleAction(
                  subscription.isArchived
                    ? unarchiveSubscriptionAction
                    : resumeSubscriptionAction
                )
              }
              disabled={isPending}
              className="font-medium text-primary hover:underline disabled:opacity-50"
            >
              {isPending
                ? "Updating..."
                : subscription.isArchived
                  ? "Restore"
                  : "Resume"}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
