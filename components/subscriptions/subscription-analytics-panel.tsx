"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Flame,
  PieChart,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/categories/category-icon";
import { SubscriptionStatusBadge } from "@/components/subscriptions/subscription-status-badge";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type {
  SubscriptionsAnalyticsData,
  SubscriptionWithMetrics,
} from "@/lib/subscriptions/actions";

interface SubscriptionAnalyticsPanelProps {
  analytics: SubscriptionsAnalyticsData;
  onRecordPayment: (sub: SubscriptionWithMetrics) => void;
}

export function SubscriptionAnalyticsPanel({
  analytics,
  onRecordPayment,
}: SubscriptionAnalyticsPanelProps) {
  return (
    <div className="space-y-6">
      {/* 1. Active Reminder Alerts & Due/Overdue Payments Banner */}
      {analytics.activeReminderAlerts.length > 0 && (
        <section
          aria-label="Subscription reminders and due alerts"
          className="glass-card rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-500">
                <Bell className="size-4" />
              </span>
              <div>
                <h2 className="font-heading text-sm font-semibold text-foreground sm:text-base">
                  Upcoming Reminders & Due Payments (
                  {analytics.activeReminderAlerts.length})
                </h2>
                <p className="text-xs text-muted-foreground">
                  Subscriptions are never automatically marked paid when a billing date passes. Record or link the expense payment below.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {analytics.activeReminderAlerts.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/70 p-3.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/subscriptions/${sub.id}`}
                      className="truncate text-xs font-semibold text-foreground hover:text-primary"
                    >
                      {sub.name}
                    </Link>
                    <SubscriptionStatusBadge
                      status={sub.status}
                      reminderEval={sub.reminderEval}
                      size="sm"
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Scheduled:{" "}
                    <span className="font-mono font-medium text-foreground">
                      {sub.nextBillingDate}
                    </span>{" "}
                    •{" "}
                    <span className="font-mono font-semibold text-foreground">
                      {formatPaiseToRupees(sub.amountPaiseText)}
                    </span>
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => onRecordPayment(sub)}
                  className="h-7 shrink-0 gap-1 px-2.5 text-xs"
                >
                  <CheckCircle2 className="size-3" />
                  <span>Record Payment</span>
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Three-Column Analytics Grid: Upcoming 30-Day Schedule, Category Breakdown, Highest-Cost Subscriptions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Column 1: Upcoming Payments (Next 30 Days) */}
        <section className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <CalendarClock className="size-4" />
            </span>
            <div>
              <h3 className="font-heading text-sm font-semibold text-foreground">
                Upcoming Renewals (30 Days)
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Active and trial renewals due soon
              </p>
            </div>
          </div>

          {analytics.upcomingPayments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 bg-background/35 p-4 text-center text-xs text-muted-foreground">
              No active renewals scheduled within the next 30 days.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analytics.upcomingPayments.slice(0, 6).map((sub) => {
                const days = sub.reminderEval.daysUntilNextBilling;
                return (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/45 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/subscriptions/${sub.id}`}
                        className="block truncate font-medium text-foreground hover:text-primary"
                      >
                        {sub.name}
                      </Link>
                      <span className="text-[10px] text-muted-foreground">
                        {sub.nextBillingDate}{" "}
                        {days !== null
                          ? days < 0
                            ? `(${Math.abs(days)}d overdue)`
                            : days === 0
                              ? "(Due today)"
                              : `(in ${days}d)`
                          : ""}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono font-semibold text-foreground tabular-nums">
                      {formatPaiseToRupees(sub.amountPaiseText)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Column 2: Recurring Spend Grouped by Category */}
        <section className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-500">
              <PieChart className="size-4" />
            </span>
            <div>
              <h3 className="font-heading text-sm font-semibold text-foreground">
                Est. Recurring Spend by Category
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Normalized monthly commitment share
              </p>
            </div>
          </div>

          {analytics.spendingByCategory.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 bg-background/35 p-4 text-center text-xs text-muted-foreground">
              No active subscriptions to group by category.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.spendingByCategory.map((cat) => (
                <div key={cat.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="flex size-5 shrink-0 items-center justify-center rounded-md text-white"
                        style={{
                          backgroundColor: cat.categoryColor || "#8B5CF6",
                        }}
                      >
                        <CategoryIcon
                          iconName={cat.categoryIcon}
                          className="size-3"
                        />
                      </span>
                      <span className="truncate font-medium text-foreground">
                        {cat.categoryName}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        ({cat.activeCount})
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold text-foreground tabular-nums">
                      {formatPaiseToRupees(cat.monthlyEstimatePaiseText)}/mo (
                      {cat.sharePercentage.toFixed(0)}%)
                    </span>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/70">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(3, cat.sharePercentage))}%`,
                        backgroundColor: cat.categoryColor || "#8B5CF6",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Column 3: Highest-Cost Subscriptions */}
        <section className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-500">
              <Flame className="size-4" />
            </span>
            <div>
              <h3 className="font-heading text-sm font-semibold text-foreground">
                Highest-Cost Commitments
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Ranked by normalized monthly cost
              </p>
            </div>
          </div>

          {analytics.highestCostSubscriptions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 bg-background/35 p-4 text-center text-xs text-muted-foreground">
              No active subscriptions found.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analytics.highestCostSubscriptions.map((sub, idx) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/45 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-[10px] font-semibold text-muted-foreground">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <Link
                        href={`/subscriptions/${sub.id}`}
                        className="block truncate font-medium text-foreground hover:text-primary"
                      >
                        {sub.name}
                      </Link>
                      <span className="text-[10px] text-muted-foreground">
                        {formatPaiseToRupees(sub.amountPaiseText)}
                        {sub.frequencyShortLabel}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <p className="font-semibold text-foreground tabular-nums">
                      {formatPaiseToRupees(sub.monthlyEstimatePaiseText)}/mo
                    </p>
                    <p className="text-[10px] text-muted-foreground tabular-nums">
                      {formatPaiseToRupees(sub.annualEstimatePaiseText)}/yr
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 3. Secondary Row: Active Trials, Unused Subscription Candidates & Recently Cancelled */}
      {(analytics.trialsInProgress.length > 0 ||
        analytics.unusedCandidates.length > 0 ||
        analytics.recentlyCancelled.length > 0) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Active Trials */}
          {analytics.trialsInProgress.length > 0 && (
            <section className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Sparkles className="size-4 text-sky-500" />
                <span>
                  Subscriptions in Trial ({analytics.trialsInProgress.length})
                </span>
              </div>
              <div className="space-y-2">
                {analytics.trialsInProgress.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-xl border border-border/60 bg-background/45 px-3 py-2 text-xs"
                  >
                    <div>
                      <Link
                        href={`/subscriptions/${sub.id}`}
                        className="font-medium text-foreground hover:text-primary"
                      >
                        {sub.name}
                      </Link>
                      <p className="text-[10px] text-muted-foreground">
                        Trial ends: {sub.trialEndDate ?? sub.nextBillingDate}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-muted-foreground">
                      Then {formatPaiseToRupees(sub.amountPaiseText)}
                      {sub.frequencyShortLabel}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Unused Subscription Candidates */}
          {analytics.unusedCandidates.length > 0 && (
            <section className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <AlertTriangle className="size-4 text-amber-500" />
                <span>
                  Review for Unused Plans ({analytics.unusedCandidates.length})
                </span>
              </div>
              <div className="space-y-2">
                {analytics.unusedCandidates.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <Link
                        href={`/subscriptions/${sub.id}`}
                        className="font-medium text-foreground hover:text-primary"
                      >
                        {sub.name}
                      </Link>
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {formatPaiseToRupees(sub.monthlyEstimatePaiseText)}/mo
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {sub.unusedReason}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recently Cancelled */}
          {analytics.recentlyCancelled.length > 0 && (
            <section className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <XCircle className="size-4 text-rose-500" />
                <span>
                  Recently Cancelled ({analytics.recentlyCancelled.length})
                </span>
              </div>
              <div className="space-y-2">
                {analytics.recentlyCancelled.slice(0, 4).map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-xl border border-border/60 bg-background/45 px-3 py-2 text-xs"
                  >
                    <div>
                      <Link
                        href={`/subscriptions/${sub.id}`}
                        className="font-medium text-foreground hover:text-primary"
                      >
                        {sub.name}
                      </Link>
                      <p className="text-[10px] text-muted-foreground">
                        Total paid:{" "}
                        {formatPaiseToRupees(sub.totalPaidPaiseText)} (
                        {sub.paymentCount} payments)
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                      Saved {formatPaiseToRupees(sub.monthlyEstimatePaiseText)}
                      /mo
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
