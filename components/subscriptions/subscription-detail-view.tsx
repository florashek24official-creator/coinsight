"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Bell,
  Building2,
  Calendar,
  CalendarClock,
  CalendarSync,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  Loader2,
  PauseCircle,
  Pencil,
  PlayCircle,
  RotateCcw,
  ShieldCheck,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/categories/category-icon";
import { SubscriptionStatusBadge } from "@/components/subscriptions/subscription-status-badge";
import { SubscriptionPaymentHistoryList } from "@/components/subscriptions/subscription-payment-history-list";
import { SubscriptionFormDialog } from "@/components/subscriptions/subscription-form-dialog";
import { SubscriptionPaymentDialog } from "@/components/subscriptions/subscription-payment-dialog";
import {
  archiveSubscriptionAction,
  cancelSubscriptionAction,
  getSubscriptionById,
  getSubscriptionPaymentHistory,
  markSubscriptionExpiredAction,
  pauseSubscriptionAction,
  resumeSubscriptionAction,
  unarchiveSubscriptionAction,
  type SubscriptionDetailData,
} from "@/lib/subscriptions/actions";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { advanceBillingDate } from "@/lib/validations/subscriptions";
import type { AccountType } from "@/src/types/database.types";
import { cn } from "@/lib/utils";

interface SubscriptionDetailViewProps {
  initialData: SubscriptionDetailData;
}

function AccountTypeIcon({ type }: { type: AccountType }) {
  switch (type) {
    case "bank":
      return <Building2 className="size-3.5 text-primary" />;
    case "credit_card":
      return <CreditCard className="size-3.5 text-amber-500" />;
    default:
      return <Wallet className="size-3.5 text-emerald-500" />;
  }
}

export function SubscriptionDetailView({
  initialData,
}: SubscriptionDetailViewProps) {
  const router = useRouter();
  const [data, setData] = React.useState<SubscriptionDetailData>(initialData);
  const [isLoading, startTransition] = React.useTransition();
  const [isLifecyclePending, startLifecycleTransition] = React.useTransition();

  // Dialog states
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = React.useState(false);

  const { subscription, paymentHistory } = data;
  const canRecordPayment =
    !subscription.isArchived &&
    (subscription.status === "active" || subscription.status === "trial");

  const loadDetailData = React.useCallback(
    (page = paymentHistory.page) => {
      startTransition(async () => {
        try {
          const fresh = await getSubscriptionById(subscription.id, {
            page,
            pageSize: paymentHistory.pageSize,
          });
          if (fresh) {
            setData(fresh);
          }
        } catch (err) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Unable to reload subscription details."
          );
        }
      });
    },
    [subscription.id, paymentHistory.page, paymentHistory.pageSize]
  );

  const loadHistoryPage = React.useCallback(
    (page: number) => {
      startTransition(async () => {
        try {
          const freshHistory = await getSubscriptionPaymentHistory({
            subscriptionId: subscription.id,
            page,
            pageSize: paymentHistory.pageSize,
          });
          if (freshHistory) {
            setData((prev) => ({
              ...prev,
              paymentHistory: freshHistory,
            }));
          }
        } catch (err) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Unable to load payment history page."
          );
        }
      });
    },
    [subscription.id, paymentHistory.pageSize]
  );

  const handleMutationSuccess = () => {
    loadDetailData(1);
    router.refresh();
  };

  const runLifecycleAction = (
    action: (id: string) => Promise<{ status: string; message?: string }>
  ) => {
    startLifecycleTransition(async () => {
      const result = await action(subscription.id);
      if (result.status === "success") {
        toast.success(result.message);
        handleMutationSuccess();
      } else {
        toast.error(result.message || "Failed to update subscription status.");
      }
    });
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return null;
    return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  };

  // Compute upcoming 4 billing cycles preview when subscription generates future events
  const upcomingCycleDates = React.useMemo(() => {
    if (!subscription.reminderEval.generatesFutureBillingEvents) {
      return [];
    }
    const dates: string[] = [subscription.nextBillingDate];
    let current = subscription.nextBillingDate;
    for (let i = 0; i < 3; i += 1) {
      const next = advanceBillingDate({
        currentBillingDate: current,
        billingFrequency: subscription.billingFrequency,
        billingInterval: subscription.billingInterval,
        customIntervalUnit: subscription.customIntervalUnit,
        anchorDay: subscription.anchorDay,
      });
      if (!next || next === current) break;
      dates.push(next);
      current = next;
    }
    return dates;
  }, [
    subscription.reminderEval.generatesFutureBillingEvents,
    subscription.nextBillingDate,
    subscription.billingFrequency,
    subscription.billingInterval,
    subscription.customIntervalUnit,
    subscription.anchorDay,
  ]);

  return (
    <div className="space-y-6">
      {/* Back Link & Top Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <Link
          href="/subscriptions"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to All Subscriptions</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {canRecordPayment && (
            <Button
              type="button"
              size="sm"
              onClick={() => setIsPaymentOpen(true)}
              className="gap-1.5"
            >
              <CheckCircle2 className="size-3.5" />
              Record Payment
            </Button>
          )}

          {!subscription.isArchived && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditOpen(true)}
              className="gap-1.5"
            >
              <Pencil className="size-3.5" />
              Edit
            </Button>
          )}

          {!subscription.isArchived &&
            (subscription.status === "active" ||
              subscription.status === "trial") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => runLifecycleAction(pauseSubscriptionAction)}
                disabled={isLifecyclePending}
                className="gap-1.5"
              >
                {isLifecyclePending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <PauseCircle className="size-3.5 text-amber-500" />
                )}
                Pause
              </Button>
            )}

          {!subscription.isArchived &&
            (subscription.status === "paused" ||
              subscription.status === "cancelled" ||
              subscription.status === "expired") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => runLifecycleAction(resumeSubscriptionAction)}
                disabled={isLifecyclePending}
                className="gap-1.5"
              >
                {isLifecyclePending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <PlayCircle className="size-3.5 text-emerald-500" />
                )}
                Resume to Active
              </Button>
            )}

          {!subscription.isArchived &&
            subscription.status !== "cancelled" &&
            subscription.status !== "expired" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => runLifecycleAction(cancelSubscriptionAction)}
                disabled={isLifecyclePending}
                className="gap-1.5 hover:border-rose-500/40 hover:text-rose-500"
              >
                <XCircle className="size-3.5" />
                Cancel Subscription
              </Button>
            )}

          {!subscription.isArchived && subscription.status !== "expired" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                runLifecycleAction(markSubscriptionExpiredAction)
              }
              disabled={isLifecyclePending}
              className="gap-1.5"
            >
              <Clock className="size-3.5" />
              Mark Expired
            </Button>
          )}

          {!subscription.isArchived ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => runLifecycleAction(archiveSubscriptionAction)}
              disabled={isLifecyclePending}
              className="gap-1.5 text-muted-foreground hover:text-destructive"
            >
              <Archive className="size-3.5" />
              Archive
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => runLifecycleAction(unarchiveSubscriptionAction)}
              disabled={isLifecyclePending}
              className="gap-1.5"
            >
              <RotateCcw className="size-3.5" />
              Restore from Archive
            </Button>
          )}
        </div>
      </div>

      {/* Main Subscription Header Banner */}
      <section className="glass-card relative overflow-hidden rounded-2xl p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
          style={{
            backgroundColor: subscription.category?.color || "#8B5CF6",
          }}
        />

        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <span
              className="flex size-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{
                backgroundColor: subscription.category?.color || "#8B5CF6",
              }}
            >
              {subscription.category?.icon ? (
                <CategoryIcon
                  iconName={subscription.category.icon}
                  className="size-7"
                />
              ) : (
                <CalendarSync className="size-7" />
              )}
            </span>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {subscription.name}
                </h1>
                <SubscriptionStatusBadge
                  status={subscription.status}
                  isArchived={subscription.isArchived}
                  reminderEval={subscription.reminderEval}
                />
              </div>

              {subscription.provider && (
                <p className="text-xs font-medium text-muted-foreground">
                  Provider / Merchant:{" "}
                  <strong className="text-foreground">
                    {subscription.provider}
                  </strong>
                </p>
              )}

              {subscription.description && (
                <p className="max-w-2xl text-xs text-muted-foreground sm:text-sm">
                  {subscription.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                {subscription.category && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-muted/40 px-2.5 py-1">
                    <CategoryIcon
                      iconName={subscription.category.icon}
                      className="size-3.5 text-primary"
                    />
                    <span>{subscription.category.name}</span>
                  </span>
                )}

                {subscription.account && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-muted/40 px-2.5 py-1">
                    <AccountTypeIcon type={subscription.account.accountType} />
                    <span>{subscription.account.name}</span>
                  </span>
                )}

                <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-muted/40 px-2.5 py-1">
                  <Bell className="size-3.5 text-amber-500" />
                  <span>
                    {subscription.reminderDaysBefore !== null
                      ? subscription.reminderDaysBefore === 0
                        ? "Reminder on billing day"
                        : `Reminder ${subscription.reminderDaysBefore}d before`
                      : "Reminders off"}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Right Billing Summary Box */}
          <div className="w-full rounded-2xl border border-border/60 bg-background/50 p-4 lg:w-96 space-y-3">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-[11px] text-muted-foreground">
                  Billing Amount ({subscription.frequencyLabel})
                </p>
                <p className="font-mono text-2xl font-bold text-foreground tabular-nums">
                  {formatPaiseToRupees(subscription.amountPaiseText)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-muted-foreground">
                  Anchor Day
                </p>
                <p className="font-mono text-sm font-semibold text-foreground">
                  Day {subscription.anchorDay}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-border/50 bg-muted/25 p-2.5 text-xs">
              <div>
                <p className="text-[10px] text-muted-foreground">
                  Normalized Monthly (Est.)
                </p>
                <p className="font-mono font-semibold text-foreground tabular-nums">
                  {formatPaiseToRupees(subscription.monthlyEstimatePaiseText)}
                  /mo
                </p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">
                  Normalized Annual (Est.)
                </p>
                <p className="font-mono font-semibold text-foreground tabular-nums">
                  {formatPaiseToRupees(subscription.annualEstimatePaiseText)}
                  /yr
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Next Billing Date:</span>
              <strong
                className={cn(
                  "font-mono",
                  subscription.reminderEval.isPaymentOverdue
                    ? "text-rose-500"
                    : "text-foreground"
                )}
              >
                {subscription.reminderEval.generatesFutureBillingEvents
                  ? formatDate(subscription.nextBillingDate)
                  : `${formatDate(subscription.nextBillingDate)} (Stopped)`}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Alert Banners for Overdue / Reminder / Trial / Unused */}
      {(subscription.reminderEval.isPaymentOverdue ||
        subscription.reminderEval.isReminderWindowActive ||
        subscription.reminderEval.isTrialEndingSoon ||
        subscription.reminderEval.isTrialExpiredActionRequired ||
        subscription.isPotentiallyUnused) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(subscription.reminderEval.isPaymentOverdue ||
            subscription.reminderEval.isReminderWindowActive ||
            subscription.reminderEval.isTrialEndingSoon ||
            subscription.reminderEval.isTrialExpiredActionRequired) && (
            <div
              className={cn(
                "flex items-start justify-between gap-3 rounded-2xl border p-4",
                subscription.reminderEval.isPaymentOverdue ||
                  subscription.reminderEval.isTrialExpiredActionRequired
                  ? "border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400"
              )}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold">
                    {subscription.reminderEval.isPaymentOverdue
                      ? `Payment overdue by ${Math.abs(
                          subscription.reminderEval.daysUntilNextBilling ?? 0
                        )} days`
                      : subscription.reminderEval.isTrialExpiredActionRequired
                        ? "Free trial period ended — convert to active or cancel"
                        : subscription.reminderEval.isTrialEndingSoon
                          ? `Free trial ends in ${
                              subscription.reminderEval.daysUntilTrialEnd ?? 0
                            } days`
                          : subscription.reminderEval.isPaymentDueToday
                            ? "Payment due today"
                            : `Reminder active: due in ${
                                subscription.reminderEval
                                  .daysUntilNextBilling ?? 0
                              } days`}
                  </p>
                  <p className="text-[11px] opacity-90">
                    Coinsight never automatically marks past billing dates as paid or deducts account balances automatically. Record or link the expense transaction when paid.
                  </p>
                </div>
              </div>
              {canRecordPayment && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsPaymentOpen(true)}
                  className="h-7 shrink-0 text-xs"
                >
                  Record Payment
                </Button>
              )}
            </div>
          )}

          {subscription.isPotentiallyUnused && subscription.unusedReason && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs">
              <Info className="mt-0.5 size-4 shrink-0 text-amber-500" />
              <div className="space-y-1">
                <p className="font-semibold text-foreground">
                  Unused Subscription Review
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {subscription.unusedReason}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4 Schedule & Verified Spend KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Verified Total Paid</span>
            <ShieldCheck className="size-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatPaiseToRupees(subscription.totalPaidPaiseText)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Across {subscription.paymentCount} linked{" "}
            {subscription.paymentCount === 1 ? "payment" : "payments"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Last Recorded Payment</span>
            <Calendar className="size-4 text-primary" />
          </div>
          <p className="mt-2 font-heading text-base font-bold text-foreground">
            {subscription.lastPaidDate
              ? formatDate(subscription.lastPaidDate)
              : "No payments yet"}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {subscription.lastBillingPeriodDate
              ? `Covered billing cycle: ${subscription.lastBillingPeriodDate}`
              : "Link an expense transaction when billed"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Billing Start Date</span>
            <CalendarClock className="size-4 text-teal-500" />
          </div>
          <p className="mt-2 font-heading text-base font-bold text-foreground">
            {formatDate(subscription.billingStartDate)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {subscription.trialStartDate && subscription.trialEndDate
              ? `Trial: ${subscription.trialStartDate} → ${subscription.trialEndDate}`
              : `Anchored to day ${subscription.anchorDay} of cycle`}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Lifecycle State</span>
            <Clock className="size-4 text-amber-500" />
          </div>
          <p className="mt-2 font-heading text-base font-bold capitalize text-foreground">
            {subscription.isArchived
              ? `${subscription.status} (Archived)`
              : subscription.status}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {subscription.reminderEval.generatesFutureBillingEvents
              ? "Active billing schedule & reminders"
              : "No future billing events or reminders generated"}
          </p>
        </div>
      </div>

      {/* Upcoming Billing Schedule Preview */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <CalendarSync className="size-4" />
            </span>
            <div>
              <h2 className="font-heading text-base font-semibold text-foreground">
                Projected Billing Schedule
              </h2>
              <p className="text-xs text-muted-foreground">
                Zero-drift calendar schedule anchored to day{" "}
                {subscription.anchorDay} ({subscription.frequencyLabel}).
              </p>
            </div>
          </div>
        </div>

        {upcomingCycleDates.length === 0 ? (
          <div className="rounded-xl border border-border/60 bg-muted/25 p-4 text-xs text-muted-foreground">
            This subscription is currently{" "}
            <strong className="text-foreground">
              {subscription.isArchived ? "archived" : subscription.status}
            </strong>{" "}
            and does not generate future billing cycles or reminder alerts. Resume the subscription to reactivate its schedule.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {upcomingCycleDates.map((cycleDate, index) => (
              <div
                key={cycleDate}
                className={cn(
                  "rounded-xl border p-3.5 space-y-1",
                  index === 0
                    ? "border-primary/40 bg-primary/10"
                    : "border-border/60 bg-background/45"
                )}
              >
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {index === 0 ? "Next Scheduled Cycle" : `Cycle +${index}`}
                  </span>
                  <span className="font-mono">{cycleDate}</span>
                </div>
                <p className="font-heading text-sm font-semibold text-foreground">
                  {formatDate(cycleDate)}
                </p>
                <p className="font-mono text-xs font-semibold text-primary">
                  {formatPaiseToRupees(subscription.amountPaiseText)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Verified Payment History */}
      <section
        aria-label="Subscription payment history"
        className="glass-card rounded-2xl p-5 sm:p-6"
      >
        <SubscriptionPaymentHistoryList
          payments={paymentHistory.payments}
          page={paymentHistory.page}
          totalPages={paymentHistory.totalPages}
          totalCount={paymentHistory.totalCount}
          onPageChange={(nextPage) => loadHistoryPage(nextPage)}
          isLoading={isLoading}
          emptyMessage="No payments have been linked to this subscription yet. Click 'Record Payment' to create or link an expense transaction."
        />
      </section>

      {/* Dialogs */}
      <SubscriptionFormDialog
        mode="edit"
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        subscription={subscription}
        availableCategories={data.availableCategories}
        availableAccounts={data.availableAccounts}
        todayDateStr={data.todayDateStr}
        onSuccess={handleMutationSuccess}
      />

      <SubscriptionPaymentDialog
        subscription={subscription}
        linkableTransactions={data.linkableTransactions}
        availableAccounts={data.availableAccounts}
        availableCategories={data.availableCategories}
        todayDateStr={data.todayDateStr}
        open={isPaymentOpen}
        onOpenChange={setIsPaymentOpen}
        onSuccess={handleMutationSuccess}
      />
    </div>
  );
}
