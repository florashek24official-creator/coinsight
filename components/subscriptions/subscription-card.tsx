"use client";

import { useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Bell,
  Building2,
  Calendar,
  CalendarSync,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  PauseCircle,
  Pencil,
  PlayCircle,
  RotateCcw,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import type { AccountType } from "@/src/types/database.types";
import { cn } from "@/lib/utils";

interface SubscriptionCardProps {
  subscription: SubscriptionWithMetrics;
  onRecordPayment: (sub: SubscriptionWithMetrics) => void;
  onEdit: (sub: SubscriptionWithMetrics) => void;
  onStatusChanged?: () => void;
}

function AccountTypeIcon({ type }: { type: AccountType }) {
  switch (type) {
    case "bank":
      return <Building2 className="size-3 text-primary" />;
    case "credit_card":
      return <CreditCard className="size-3 text-amber-500" />;
    default:
      return <Wallet className="size-3 text-emerald-500" />;
  }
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

  const formattedTrialEnd = subscription.trialEndDate
    ? new Date(`${subscription.trialEndDate}T00:00:00Z`).toLocaleDateString(
        "en-IN",
        {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }
      )
    : null;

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

  return (
    <article
      className={cn(
        "glass-card group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 transition-all",
        subscription.isArchived && "opacity-75"
      )}
    >
      {/* Top Accent Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1 opacity-85"
        style={{ backgroundColor: accentColor }}
      />

      <div className="space-y-4">
        {/* Header: Icon + Name + Provider + Badges */}
        <div className="flex items-start justify-between gap-3 pt-1">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
              style={{ backgroundColor: accentColor }}
            >
              {subscription.category?.icon ? (
                <CategoryIcon
                  iconName={subscription.category.icon}
                  className="size-5"
                />
              ) : (
                <CalendarSync className="size-5" />
              )}
            </span>
            <div className="min-w-0">
              <Link
                href={`/subscriptions/${subscription.id}`}
                className="block truncate font-heading text-base font-semibold tracking-tight text-foreground transition-colors hover:text-primary"
              >
                {subscription.name}
              </Link>
              <p className="truncate text-xs text-muted-foreground">
                {subscription.provider
                  ? `${subscription.provider}${
                      subscription.category
                        ? ` • ${subscription.category.name}`
                        : ""
                    }`
                  : subscription.category?.name ?? "Recurring Subscription"}
              </p>
            </div>
          </div>

          <SubscriptionStatusBadge
            status={subscription.status}
            isArchived={subscription.isArchived}
            reminderEval={subscription.reminderEval}
            size="sm"
          />
        </div>

        {/* Billing Amount & Normalized Monthly/Annual Estimate Box */}
        <div className="rounded-xl border border-border/60 bg-background/45 p-3.5 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground">
                Billing Amount ({subscription.frequencyLabel})
              </p>
              <p className="font-mono text-xl font-bold tracking-tight text-foreground tabular-nums">
                {formatPaiseToRupees(subscription.amountPaiseText)}
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  {subscription.frequencyShortLabel}
                </span>
              </p>
            </div>

            <div className="text-right">
              <p className="text-[11px] text-muted-foreground">Total Paid</p>
              <p className="font-mono text-xs font-semibold text-foreground tabular-nums">
                {formatPaiseToRupees(subscription.totalPaidPaiseText)}{" "}
                <span className="text-[10px] font-normal text-muted-foreground">
                  ({subscription.paymentCount})
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-border/50 pt-2.5 text-xs">
            <div>
              <span className="text-[10px] text-muted-foreground">
                Est. Monthly Cost
              </span>
              <p className="font-mono font-medium text-foreground tabular-nums">
                {formatPaiseToRupees(subscription.monthlyEstimatePaiseText)}/mo
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-muted-foreground">
                Est. Annual Cost
              </span>
              <p className="font-mono font-medium text-foreground tabular-nums">
                {formatPaiseToRupees(subscription.annualEstimatePaiseText)}/yr
              </p>
            </div>
          </div>
        </div>

        {/* Schedule & Account Details */}
        <div className="space-y-1.5 text-[11px] text-muted-foreground">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="size-3.5 text-primary" />
              {subscription.reminderEval.generatesFutureBillingEvents ? (
                <>
                  Next billing:{" "}
                  <strong className="font-medium text-foreground">
                    {formattedNextDate}
                  </strong>
                </>
              ) : (
                <span>No future billing events ({subscription.status})</span>
              )}
            </span>

            {subscription.reminderDaysBefore !== null &&
              subscription.reminderEval.generatesFutureBillingEvents && (
                <span className="inline-flex items-center gap-1 text-[10px]">
                  <Bell className="size-3 text-primary" />
                  {subscription.reminderDaysBefore === 0
                    ? "Remind on due date"
                    : `Remind ${subscription.reminderDaysBefore}d before`}
                </span>
              )}
          </div>

          {subscription.status === "trial" && formattedTrialEnd && (
            <div className="flex items-center justify-between rounded-lg border border-sky-500/25 bg-sky-500/5 px-2.5 py-1 text-[11px]">
              <span className="text-sky-600 dark:text-sky-400 font-medium">
                Trial ends {formattedTrialEnd}
              </span>
              {subscription.reminderEval.daysUntilTrialEnd !== null && (
                <span className="font-mono text-[10px] text-muted-foreground">
                  {subscription.reminderEval.daysUntilTrialEnd < 0
                    ? `${Math.abs(
                        subscription.reminderEval.daysUntilTrialEnd
                      )}d past trial end`
                    : subscription.reminderEval.daysUntilTrialEnd === 0
                      ? "Ends today"
                      : `${subscription.reminderEval.daysUntilTrialEnd}d left`}
                </span>
              )}
            </div>
          )}

          {subscription.account && (
            <div className="flex items-center gap-1.5">
              <AccountTypeIcon type={subscription.account.accountType} />
              <span>Account: {subscription.account.name}</span>
            </div>
          )}

          {subscription.isPotentiallyUnused && subscription.unusedReason && (
            <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/5 px-2.5 py-1.5 text-[11px] text-amber-600 dark:text-amber-400">
              <AlertTriangle className="mt-0.5 size-3 shrink-0" />
              <span>{subscription.unusedReason}</span>
            </div>
          )}
        </div>
      </div>

      {/* Card Footer Actions */}
      <div className="mt-4 space-y-2.5 border-t border-border/60 pt-3.5">
        {canRecordPayment ? (
          <Button
            type="button"
            size="sm"
            onClick={() => onRecordPayment(subscription)}
            className="h-8 w-full gap-1.5 text-xs"
          >
            <CheckCircle2 className="size-3.5" />
            <span>Record / Link Payment</span>
          </Button>
        ) : (
          <div className="flex items-center justify-between rounded-lg border border-dashed border-border/70 bg-muted/20 px-3 py-1.5 text-[11px] text-muted-foreground">
            <span>
              {subscription.isArchived
                ? "Archived subscription"
                : `Subscription is ${subscription.status}`}
            </span>
            {!subscription.isArchived ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => runLifecycleAction(resumeSubscriptionAction)}
                disabled={isPending}
                className="h-6 px-2 text-[11px] text-primary"
              >
                {isPending ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <>
                    <PlayCircle className="mr-1 size-3" />
                    Resume
                  </>
                )}
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => runLifecycleAction(unarchiveSubscriptionAction)}
                disabled={isPending}
                className="h-6 px-2 text-[11px] text-primary"
              >
                <RotateCcw className="mr-1 size-3" />
                Restore
              </Button>
            )}
          </div>
        )}

        {/* Secondary Management Row */}
        <div className="flex items-center justify-between gap-1 pt-0.5">
          <Link
            href={`/subscriptions/${subscription.id}`}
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
              onClick={() => onEdit(subscription)}
              title="Edit Subscription"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <Pencil className="size-3.5" />
              <span className="sr-only">Edit {subscription.name}</span>
            </Button>

            {!subscription.isArchived &&
              (subscription.status === "active" ||
                subscription.status === "trial") && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => runLifecycleAction(pauseSubscriptionAction)}
                    disabled={isPending}
                    title="Pause Subscription"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-amber-500"
                  >
                    <PauseCircle className="size-3.5" />
                    <span className="sr-only">Pause {subscription.name}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => runLifecycleAction(cancelSubscriptionAction)}
                    disabled={isPending}
                    title="Cancel Subscription"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-rose-500"
                  >
                    <XCircle className="size-3.5" />
                    <span className="sr-only">Cancel {subscription.name}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      runLifecycleAction(markSubscriptionExpiredAction)
                    }
                    disabled={isPending}
                    title="Mark Expired"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Clock className="size-3.5" />
                    <span className="sr-only">
                      Mark {subscription.name} Expired
                    </span>
                  </Button>
                </>
              )}

            {!subscription.isArchived ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => runLifecycleAction(archiveSubscriptionAction)}
                disabled={isPending}
                title="Archive Subscription"
                className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
              >
                <Archive className="size-3.5" />
                <span className="sr-only">Archive {subscription.name}</span>
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
