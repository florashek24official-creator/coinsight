"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { shiftMonthKey } from "@/lib/validations/budgets";
import { BudgetOverviewCards } from "@/components/budgets/budget-overview-cards";
import { BudgetCategoryList } from "@/components/budgets/budget-category-list";
import { BudgetEmptyState } from "@/components/budgets/budget-empty-state";
import { BudgetHistoryChart } from "@/components/budgets/budget-history-chart";
import { BudgetFormDialog } from "@/components/budgets/budget-form-dialog";
import { BudgetDeleteDialog } from "@/components/budgets/budget-delete-dialog";
import {
  getBudgetsData,
  type BudgetsPageData,
  type BudgetWithSpending,
} from "@/lib/budgets/actions";
import { cn } from "@/lib/utils";

interface BudgetsViewProps {
  initialData: BudgetsPageData;
}

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function BudgetsView({ initialData }: BudgetsViewProps) {
  const router = useRouter();
  const [data, setData] = React.useState<BudgetsPageData>(initialData);
  const [selectedMonthKey, setSelectedMonthKey] = React.useState<string>(
    initialData.overview.monthKey
  );
  const [fetchError, setFetchError] = React.useState<string | null>(null);
  const [isRefreshing, startRefreshTransition] = React.useTransition();

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = React.useState(false);
  const [pickerYear, setPickerYear] = React.useState<number>(() =>
    Number(initialData.overview.monthKey.split("-")[0]) || new Date().getFullYear()
  );
  const [preselectedCategoryId, setPreselectedCategoryId] = React.useState<
    string | null
  >(null);
  const [editingBudget, setEditingBudget] =
    React.useState<BudgetWithSpending | null>(null);
  const [deletingBudget, setDeletingBudget] =
    React.useState<BudgetWithSpending | null>(null);

  const loadMonthData = React.useCallback((monthKey: string) => {
    setFetchError(null);
    startRefreshTransition(async () => {
      try {
        const fresh = await getBudgetsData(monthKey);
        setData(fresh);
        setSelectedMonthKey(fresh.overview.monthKey);
      } catch (err) {
        setFetchError(
          err instanceof Error
            ? err.message
            : "Failed to load budget data for the selected month."
        );
      }
    });
  }, []);

  const handleSelectMonth = (nextMonthKey: string) => {
    setSelectedMonthKey(nextMonthKey);
    loadMonthData(nextMonthKey);
  };

  const handleOpenCreate = (categoryId?: string) => {
    setPreselectedCategoryId(categoryId ?? null);
    setIsCreateOpen(true);
  };

  const handleMutationSuccess = () => {
    loadMonthData(selectedMonthKey);
    router.refresh();
  };

  const prevMonthKey = shiftMonthKey(data.overview.monthKey, -1);
  const nextMonthKey = shiftMonthKey(data.overview.monthKey, 1);

  return (
    <div className="space-y-5">
      {/* Clean Single SaaS Header with Inline Month Switcher */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Budgets
          </h1>

          <div className="inline-flex items-center gap-1 rounded-xl border border-border/70 bg-card px-1.5 py-1 shadow-2xs">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => handleSelectMonth(prevMonthKey)}
              disabled={isRefreshing}
              aria-label="Previous month"
              className="size-7"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Popover
              open={isMonthPickerOpen}
              onOpenChange={(open) => {
                setIsMonthPickerOpen(open);
                if (open) {
                  setPickerYear(
                    Number(data.overview.monthKey.split("-")[0]) ||
                      new Date().getFullYear()
                  );
                }
              }}
            >
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    disabled={isRefreshing}
                    aria-label="Jump to month"
                    className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  />
                }
              >
                <Calendar className="size-3.5 text-primary" />
                <span>{data.overview.monthLabel}</span>
                <ChevronDown className="size-3 text-muted-foreground" />
              </PopoverTrigger>

              <PopoverContent align="start" sideOffset={8} className="w-64 rounded-2xl p-3">
                {/* Year Stepper */}
                <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setPickerYear((y) => y - 1)}
                    aria-label="Previous year"
                    className="size-7"
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <span className="font-mono text-sm font-bold text-foreground">
                    {pickerYear}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setPickerYear((y) => y + 1)}
                    aria-label="Next year"
                    className="size-7"
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>

                {/* 12-Month Grid */}
                <div className="grid grid-cols-3 gap-1.5 pt-2">
                  {MONTHS_SHORT.map((label, idx) => {
                    const monthKey = `${pickerYear}-${String(idx + 1).padStart(2, "0")}`;
                    const isSelected = monthKey === data.overview.monthKey;
                    const isCurrent = monthKey === data.overview.currentMonthKey;

                    return (
                      <button
                        key={monthKey}
                        type="button"
                        onClick={() => {
                          setIsMonthPickerOpen(false);
                          handleSelectMonth(monthKey);
                        }}
                        className={cn(
                          "h-8 rounded-lg text-xs font-medium transition-colors",
                          isSelected
                            ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                            : isCurrent
                              ? "border border-primary/40 bg-primary/5 font-semibold text-primary hover:bg-primary/10"
                              : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {data.overview.monthKey !== data.overview.currentMonthKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMonthPickerOpen(false);
                      handleSelectMonth(data.overview.currentMonthKey);
                    }}
                    className="mt-2 w-full rounded-lg border border-border/70 bg-muted/40 py-1.5 text-[11px] font-medium text-foreground transition-colors hover:bg-accent"
                  >
                    Jump to Current Month
                  </button>
                )}
              </PopoverContent>
            </Popover>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => handleSelectMonth(nextMonthKey)}
              disabled={isRefreshing}
              aria-label="Next month"
              className="size-7"
            >
              <ChevronRight className="size-4" />
            </Button>
            {data.overview.monthKey !== data.overview.currentMonthKey && (
              <button
                type="button"
                onClick={() => handleSelectMonth(data.overview.currentMonthKey)}
                disabled={isRefreshing}
                className="ml-1 rounded-lg bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/15"
              >
                Today
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadMonthData(selectedMonthKey)}
            disabled={isRefreshing}
            className="h-9 w-9 p-0"
            title="Refresh"
            aria-label="Refresh budgets"
          >
            <RefreshCw
              className={cn("size-3.5", isRefreshing && "animate-spin")}
            />
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => handleOpenCreate()}
            className="h-9 gap-1.5 text-xs shadow-sm"
          >
            <Plus className="size-4" />
            <span>Create Budget</span>
          </Button>
        </div>
      </div>

      {/* Error State with Retry Action */}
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
            onClick={() => loadMonthData(selectedMonthKey)}
            className="h-7 text-xs"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Overview Metric Cards & Overspending Alerts */}
      <BudgetOverviewCards overview={data.overview} />

      {/* Budgeted Categories Grid or Empty State */}
      {data.budgets.length === 0 ? (
        <BudgetEmptyState
          monthLabel={data.overview.monthLabel}
          unbudgetedCategories={data.analytics.unbudgetedCategories}
          onCreateBudget={(catId) => handleOpenCreate(catId)}
        />
      ) : (
        <BudgetCategoryList
          budgets={data.budgets}
          unbudgetedCategories={data.analytics.unbudgetedCategories}
          periodRelation={data.overview.periodRelation}
          counts={{
            all: data.overview.totalBudgetsCount,
            over_budget: data.overview.overBudgetCount,
            approaching_limit: data.overview.approachingLimitCount,
            on_track: data.overview.onTrackCount,
          }}
          onEditBudget={(b) => setEditingBudget(b)}
          onDeleteBudget={(b) => setDeletingBudget(b)}
          onQuickCreateForCategory={(catId) => handleOpenCreate(catId)}
        />
      )}

      {/* Historical Trends & Month-over-Month Analytics */}
      <BudgetHistoryChart
        analytics={data.analytics}
        currentMonthLabel={data.overview.monthLabel}
        onSelectMonth={handleSelectMonth}
      />

      {/* Create Budget Dialog */}
      <BudgetFormDialog
        mode="create"
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open);
          if (!open) setPreselectedCategoryId(null);
        }}
        selectedMonthKey={data.overview.monthKey}
        availableCategories={data.availableCategories}
        preselectedCategoryId={preselectedCategoryId}
        onSuccess={handleMutationSuccess}
      />

      {/* Edit Budget Dialog */}
      <BudgetFormDialog
        mode="edit"
        open={Boolean(editingBudget)}
        onOpenChange={(open) => {
          if (!open) setEditingBudget(null);
        }}
        selectedMonthKey={data.overview.monthKey}
        availableCategories={data.availableCategories}
        budget={editingBudget}
        onSuccess={handleMutationSuccess}
      />

      {/* Delete Budget Confirmation Dialog */}
      <BudgetDeleteDialog
        budget={deletingBudget}
        open={Boolean(deletingBudget)}
        onOpenChange={(open) => {
          if (!open) setDeletingBudget(null);
        }}
        onSuccess={handleMutationSuccess}
      />
    </div>
  );
}

