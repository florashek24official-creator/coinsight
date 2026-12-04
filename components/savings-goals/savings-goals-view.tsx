"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  PiggyBank,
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
import { SavingsGoalsOverviewCards } from "@/components/savings-goals/savings-goals-overview-cards";
import { SavingsGoalCard } from "@/components/savings-goals/savings-goal-card";
import { SavingsGoalHistoryList } from "@/components/savings-goals/savings-goal-history-list";
import { SavingsGoalFormDialog } from "@/components/savings-goals/savings-goal-form-dialog";
import { SavingsGoalContributionDialog } from "@/components/savings-goals/savings-goal-contribution-dialog";
import { SavingsGoalWithdrawalDialog } from "@/components/savings-goals/savings-goal-withdrawal-dialog";
import { SavingsGoalArchiveDialog } from "@/components/savings-goals/savings-goal-archive-dialog";
import {
  getSavingsGoalsData,
  type SavingsGoalsPageData,
  type SavingsGoalWithMetrics,
} from "@/lib/savings-goals/actions";
import type {
  SavingsGoalFilterStatus,
  SavingsGoalSortOption,
} from "@/lib/validations/savings-goals";
import { cn } from "@/lib/utils";

interface SavingsGoalsViewProps {
  initialData: SavingsGoalsPageData;
}

const SORT_LABELS: Record<SavingsGoalSortOption, string> = {
  progress_desc: "Highest %",
  saved_desc: "Most Saved",
  target_desc: "Largest Target",
  target_date_asc: "Nearest Date",
  created_desc: "Newest",
  name_asc: "A to Z",
};

export function SavingsGoalsView({ initialData }: SavingsGoalsViewProps) {
  const router = useRouter();
  const [data, setData] = React.useState<SavingsGoalsPageData>(initialData);
  const [statusFilter, setStatusFilter] =
    React.useState<SavingsGoalFilterStatus>("active");
  const [sortBy, setSortBy] =
    React.useState<SavingsGoalSortOption>("progress_desc");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [fetchError, setFetchError] = React.useState<string | null>(null);
  const [isRefreshing, startRefreshTransition] = React.useTransition();

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingGoal, setEditingGoal] =
    React.useState<SavingsGoalWithMetrics | null>(null);
  const [contributingGoal, setContributingGoal] =
    React.useState<SavingsGoalWithMetrics | null>(null);
  const [withdrawingGoal, setWithdrawingGoal] =
    React.useState<SavingsGoalWithMetrics | null>(null);
  const [archivingGoal, setArchivingGoal] =
    React.useState<SavingsGoalWithMetrics | null>(null);

  const refreshData = React.useCallback(() => {
    setFetchError(null);
    startRefreshTransition(async () => {
      try {
        const fresh = await getSavingsGoalsData();
        setData(fresh);
      } catch (err) {
        setFetchError(
          err instanceof Error
            ? err.message
            : "Failed to refresh savings goals."
        );
      }
    });
  }, []);

  const handleMutationSuccess = () => {
    refreshData();
    router.refresh();
  };

  // Filter and sort goals
  const filteredGoals = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return data.goals
      .filter((g) => {
        if (statusFilter === "all_unarchived") {
          if (g.status === "archived") return false;
        } else if (g.status !== statusFilter) {
          return false;
        }

        if (query) {
          const matchesName = g.name.toLowerCase().includes(query);
          const matchesDesc =
            g.description?.toLowerCase().includes(query) ?? false;
          if (!matchesName && !matchesDesc) return false;
        }

        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case "progress_desc":
            return (
              b.progressPercentage - a.progressPercentage ||
              b.savedAmountPaise - a.savedAmountPaise
            );
          case "saved_desc":
            return b.savedAmountPaise - a.savedAmountPaise;
          case "target_desc":
            return b.targetAmountPaise - a.targetAmountPaise;
          case "target_date_asc": {
            if (!a.targetDate && !b.targetDate) return 0;
            if (!a.targetDate) return 1;
            if (!b.targetDate) return -1;
            return a.targetDate.localeCompare(b.targetDate);
          }
          case "name_asc":
            return a.name.localeCompare(b.name);
          case "created_desc":
          default:
            return b.createdAt.localeCompare(a.createdAt);
        }
      });
  }, [data.goals, statusFilter, searchQuery, sortBy]);

  const unarchivedCount =
    data.overview.activeGoalsCount +
    data.overview.pausedGoalsCount +
    data.overview.completedGoalsCount;

  return (
    <div className="space-y-5">
      {/* Clean Single SaaS Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Savings Goals
          </h1>
          <p className="text-xs text-muted-foreground">
            {data.overview.activeGoalsCount} active • {data.overview.completedGoalsCount} completed
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshData}
            disabled={isRefreshing}
            className="h-9 w-9 p-0"
            title="Refresh"
            aria-label="Refresh savings goals"
          >
            <RefreshCw
              className={cn("size-3.5", isRefreshing && "animate-spin")}
            />
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="h-9 gap-1.5 text-xs shadow-sm"
          >
            <Plus className="size-4" />
            <span>Create Goal</span>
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

      {/* Active Overview Cards */}
      <SavingsGoalsOverviewCards overview={data.overview} />

      {/* Filter Tabs, Search & Sort Controls */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  key: "active",
                  label: "Active",
                  count: data.overview.activeGoalsCount,
                },
                {
                  key: "all_unarchived",
                  label: "All Open",
                  count: unarchivedCount,
                },
                {
                  key: "paused",
                  label: "Paused",
                  count: data.overview.pausedGoalsCount,
                },
                {
                  key: "completed",
                  label: "Completed",
                  count: data.overview.completedGoalsCount,
                },
                {
                  key: "archived",
                  label: "Archived",
                  count: data.overview.archivedGoalsCount,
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

          {/* Search & Sort */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search savings goals..."
                className="h-8 pl-8 text-xs"
              />
            </div>

            <Select
              value={sortBy}
              onValueChange={(val) =>
                setSortBy((val as SavingsGoalSortOption) ?? "progress_desc")
              }
            >
              <SelectTrigger className="h-8 w-full sm:w-40 text-xs">
                <SelectValue placeholder="Sort">
                  <span className="truncate text-xs">{SORT_LABELS[sortBy]}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(
                  Object.entries(SORT_LABELS) as Array<
                    [SavingsGoalSortOption, string]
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

        {/* Goals Grid or Empty State */}
        {filteredGoals.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-background/40 p-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl border border-teal-500/30 bg-teal-500/10 text-teal-500">
              <PiggyBank className="size-6" />
            </span>
            <h3 className="mt-3 font-heading text-base font-semibold text-foreground">
              {data.goals.length === 0
                ? "Create your first savings goal"
                : "No savings goals match this filter"}
            </h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              {data.goals.length === 0
                ? "Set targets for your Emergency Fund, Travel, Vehicle, Wedding Expenses, or any custom milestone and track contributions with precision."
                : "Try switching status tabs or clearing your search query."}
            </p>
            {data.goals.length === 0 && (
              <Button
                type="button"
                size="sm"
                onClick={() => setIsCreateOpen(true)}
                className="mt-4 gap-1.5"
              >
                <Plus className="size-4" />
                Create Savings Goal
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredGoals.map((goal) => (
              <SavingsGoalCard
                key={goal.id}
                goal={goal}
                onContribute={(g) => setContributingGoal(g)}
                onWithdraw={(g) => setWithdrawingGoal(g)}
                onEdit={(g) => setEditingGoal(g)}
                onArchive={(g) => setArchivingGoal(g)}
                onStatusChanged={handleMutationSuccess}
              />
            ))}
          </div>
        )}
      </div>

      {/* Recent Contribution & Withdrawal Activity across all goals */}
      {data.recentEntries.length > 0 && (
        <section
          aria-label="Recent savings goal activity"
          className="glass-card rounded-2xl p-5 sm:p-6"
        >
          <SavingsGoalHistoryList
            entries={data.recentEntries}
            showGoalBadge={true}
          />
        </section>
      )}

      {/* Dialogs */}
      <SavingsGoalFormDialog
        mode="create"
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSuccess={handleMutationSuccess}
      />

      <SavingsGoalFormDialog
        mode="edit"
        open={Boolean(editingGoal)}
        onOpenChange={(open) => {
          if (!open) setEditingGoal(null);
        }}
        goal={editingGoal}
        onSuccess={handleMutationSuccess}
      />

      <SavingsGoalContributionDialog
        goal={contributingGoal}
        availableTransfers={data.availableTransfers}
        todayDateStr={data.overview.todayDateStr}
        open={Boolean(contributingGoal)}
        onOpenChange={(open) => {
          if (!open) setContributingGoal(null);
        }}
        onSuccess={handleMutationSuccess}
      />

      <SavingsGoalWithdrawalDialog
        goal={withdrawingGoal}
        availableTransfers={data.availableTransfers}
        todayDateStr={data.overview.todayDateStr}
        open={Boolean(withdrawingGoal)}
        onOpenChange={(open) => {
          if (!open) setWithdrawingGoal(null);
        }}
        onSuccess={handleMutationSuccess}
      />

      <SavingsGoalArchiveDialog
        goal={archivingGoal}
        open={Boolean(archivingGoal)}
        onOpenChange={(open) => {
          if (!open) setArchivingGoal(null);
        }}
        onSuccess={handleMutationSuccess}
      />
    </div>
  );
}
