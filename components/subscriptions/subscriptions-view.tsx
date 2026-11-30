"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpDown,
  CalendarSync,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SubscriptionsOverviewCards } from "@/components/subscriptions/subscriptions-overview-cards";
import { SubscriptionCard } from "@/components/subscriptions/subscription-card";
import { SubscriptionAnalyticsPanel } from "@/components/subscriptions/subscription-analytics-panel";
import { SubscriptionPaymentHistoryList } from "@/components/subscriptions/subscription-payment-history-list";
import { SubscriptionFormDialog } from "@/components/subscriptions/subscription-form-dialog";
import { SubscriptionPaymentDialog } from "@/components/subscriptions/subscription-payment-dialog";
import {
  getSubscriptionsData,
  type SubscriptionsPageData,
  type SubscriptionWithMetrics,
} from "@/lib/subscriptions/actions";
import type {
  SubscriptionFilterTab,
  SubscriptionSortOption,
} from "@/lib/validations/subscriptions";
import { cn } from "@/lib/utils";

interface SubscriptionsViewProps {
  initialData: SubscriptionsPageData;
}

const SORT_LABELS: Record<SubscriptionSortOption, string> = {
  next_billing_asc: "Nearest Billing Date",
  monthly_cost_desc: "Highest Monthly Cost",
  amount_desc: "Highest Billing Amount",
  name_asc: "Name (A–Z)",
  status_asc: "Status Order",
};

const STATUS_PRIORITY: Record<string, number> = {
  active: 1,
  trial: 2,
  paused: 3,
  cancelled: 4,
  expired: 5,
};

export function SubscriptionsView({ initialData }: SubscriptionsViewProps) {
  const router = useRouter();
  const [data, setData] = React.useState<SubscriptionsPageData>(initialData);
  const [statusFilter, setStatusFilter] =
    React.useState<SubscriptionFilterTab>("active_and_trial");
  const [sortBy, setSortBy] =
    React.useState<SubscriptionSortOption>("next_billing_asc");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [fetchError, setFetchError] = React.useState<string | null>(null);
  const [isRefreshing, startRefreshTransition] = React.useTransition();

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingSubscription, setEditingSubscription] =
    React.useState<SubscriptionWithMetrics | null>(null);
  const [payingSubscription, setPayingSubscription] =
    React.useState<SubscriptionWithMetrics | null>(null);

  const refreshData = React.useCallback(() => {
    setFetchError(null);
    startRefreshTransition(async () => {
      try {
        const fresh = await getSubscriptionsData();
        setData(fresh);
      } catch (err) {
        setFetchError(
          err instanceof Error
            ? err.message
            : "Failed to refresh subscriptions."
        );
      }
    });
  }, []);

  const handleMutationSuccess = () => {
    refreshData();
    router.refresh();
  };

  const filteredSubscriptions = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return data.subscriptions
      .filter((sub) => {
        if (statusFilter === "archived") {
          if (!sub.isArchived) return false;
        } else {
          if (sub.isArchived) return false;
          if (statusFilter === "active_and_trial") {
            if (sub.status !== "active" && sub.status !== "trial") return false;
          } else if (sub.status !== statusFilter) {
            return false;
          }
        }

        if (query) {
          const matchesName = sub.name.toLowerCase().includes(query);
          const matchesProvider =
            sub.provider?.toLowerCase().includes(query) ?? false;
          const matchesDesc =
            sub.description?.toLowerCase().includes(query) ?? false;
          const matchesCategory =
            sub.category?.name.toLowerCase().includes(query) ?? false;
          if (
            !matchesName &&
            !matchesProvider &&
            !matchesDesc &&
            !matchesCategory
          ) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case "next_billing_asc":
            return (
              a.nextBillingDate.localeCompare(b.nextBillingDate) ||
              b.monthlyEstimatePaise - a.monthlyEstimatePaise
            );
          case "monthly_cost_desc":
            return b.monthlyEstimatePaise - a.monthlyEstimatePaise;
          case "amount_desc":
            return b.amountPaise - a.amountPaise;
          case "name_asc":
            return a.name.localeCompare(b.name);
          case "status_asc":
            return (
              (STATUS_PRIORITY[a.status] ?? 9) -
                (STATUS_PRIORITY[b.status] ?? 9) ||
              a.nextBillingDate.localeCompare(b.nextBillingDate)
            );
          default:
            return a.nextBillingDate.localeCompare(b.nextBillingDate);
        }
      });
  }, [data.subscriptions, statusFilter, searchQuery, sortBy]);

  const activeAndTrialCount =
    data.overview.activeSubscriptionsCount +
    data.overview.trialSubscriptionsCount;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            Timezone:{" "}
            <strong className="font-mono text-foreground">
              {data.overview.timezone}
            </strong>
          </span>
          <span>•</span>
          <span>
            Today:{" "}
            <strong className="font-mono text-foreground">
              {data.overview.todayDateStr}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshData}
            disabled={isRefreshing}
            className="gap-1.5"
          >
            <RefreshCw
              className={cn("size-3.5", isRefreshing && "animate-spin")}
            />
            Refresh
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            Add Subscription
          </Button>
        </div>
      </div>

      {/* Error Banner */}
      {fetchError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshData}
            className="h-7 text-xs"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Overview KPI Cards */}
      <SubscriptionsOverviewCards overview={data.overview} />

      {/* Filter Tabs, Search, Sort & Subscriptions Grid */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  key: "active_and_trial",
                  label: "Active & Trials",
                  count: activeAndTrialCount,
                },
                {
                  key: "active",
                  label: "Active",
                  count: data.overview.activeSubscriptionsCount,
                },
                {
                  key: "trial",
                  label: "Free Trials",
                  count: data.overview.trialSubscriptionsCount,
                },
                {
                  key: "paused",
                  label: "Paused",
                  count: data.overview.pausedSubscriptionsCount,
                },
                {
                  key: "cancelled",
                  label: "Cancelled",
                  count: data.overview.cancelledSubscriptionsCount,
                },
                {
                  key: "expired",
                  label: "Expired",
                  count: data.overview.expiredSubscriptionsCount,
                },
                {
                  key: "archived",
                  label: "Archived",
                  count: data.overview.archivedSubscriptionsCount,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
                  statusFilter === tab.key
                    ? "border-primary/35 bg-primary/15 text-foreground shadow-2xs"
                    : "border-transparent bg-muted/40 text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <span>{tab.label}</span>
                <span className="rounded-full bg-background/80 px-1.5 py-0.2 font-mono text-[10px]">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subscriptions..."
                className="h-8 pl-8 text-xs"
              />
            </div>

            <Select
              value={sortBy}
              onValueChange={(val) =>
                setSortBy(
                  (val as SubscriptionSortOption) ?? "next_billing_asc"
                )
              }
            >
              <SelectTrigger className="h-8 w-full sm:w-52 text-xs">
                <SelectValue placeholder="Sort subscriptions">
                  <div className="flex items-center gap-1.5 text-xs">
                    <ArrowUpDown className="size-3 text-muted-foreground" />
                    <span className="truncate">{SORT_LABELS[sortBy]}</span>
                  </div>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(
                  Object.entries(SORT_LABELS) as Array<
                    [SubscriptionSortOption, string]
                  >
                ).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    <span className="text-xs">{label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Subscriptions Cards Grid or Empty State */}
        {filteredSubscriptions.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-background/40 p-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
              <CalendarSync className="size-6" />
            </span>
            <h3 className="mt-3 font-heading text-base font-semibold text-foreground">
              {data.subscriptions.length === 0
                ? "Track your first recurring subscription"
                : "No subscriptions match this filter"}
            </h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              {data.subscriptions.length === 0
                ? "Add streaming memberships, broadband bills, cloud hosting, mobile recharges, or annual insurance plans to monitor upcoming renewal dates and normalized monthly commitments."
                : "Try switching status tabs or clearing your search query."}
            </p>
            {data.subscriptions.length === 0 && (
              <Button
                type="button"
                size="sm"
                onClick={() => setIsCreateOpen(true)}
                className="mt-4 gap-1.5"
              >
                <Plus className="size-4" />
                Add Subscription
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredSubscriptions.map((sub) => (
              <SubscriptionCard
                key={sub.id}
                subscription={sub}
                onRecordPayment={(s) => setPayingSubscription(s)}
                onEdit={(s) => setEditingSubscription(s)}
                onStatusChanged={handleMutationSuccess}
              />
            ))}
          </div>
        )}
      </div>

      {/* Analytics Panel: Reminders, 30-Day Schedule, Category Spend, Unused Detection */}
      {data.subscriptions.length > 0 && (
        <SubscriptionAnalyticsPanel
          analytics={data.analytics}
          onRecordPayment={(sub) => setPayingSubscription(sub)}
        />
      )}

      {/* Recent Verified Payment History Feed */}
      {data.recentPayments.length > 0 && (
        <section
          aria-label="Recent subscription payments"
          className="glass-card rounded-2xl p-5 sm:p-6"
        >
          <SubscriptionPaymentHistoryList
            payments={data.recentPayments}
            showSubscriptionBadge={true}
          />
        </section>
      )}

      {/* Dialogs */}
      <SubscriptionFormDialog
        mode="create"
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        availableCategories={data.availableCategories}
        availableAccounts={data.availableAccounts}
        todayDateStr={data.overview.todayDateStr}
        onSuccess={handleMutationSuccess}
      />

      <SubscriptionFormDialog
        mode="edit"
        open={Boolean(editingSubscription)}
        onOpenChange={(open) => {
          if (!open) setEditingSubscription(null);
        }}
        subscription={editingSubscription}
        availableCategories={data.availableCategories}
        availableAccounts={data.availableAccounts}
        todayDateStr={data.overview.todayDateStr}
        onSuccess={handleMutationSuccess}
      />

      <SubscriptionPaymentDialog
        subscription={payingSubscription}
        linkableTransactions={data.linkableTransactions}
        availableAccounts={data.availableAccounts}
        availableCategories={data.availableCategories}
        todayDateStr={data.overview.todayDateStr}
        open={Boolean(payingSubscription)}
        onOpenChange={(open) => {
          if (!open) setPayingSubscription(null);
        }}
        onSuccess={handleMutationSuccess}
      />
    </div>
  );
}
