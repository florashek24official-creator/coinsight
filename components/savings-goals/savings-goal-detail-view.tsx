"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/categories/category-icon";
import { SavingsGoalProgressBar } from "@/components/savings-goals/savings-goal-progress-bar";
import { SavingsGoalStatusBadge } from "@/components/savings-goals/savings-goal-status-badge";
import { SavingsGoalHistoryList } from "@/components/savings-goals/savings-goal-history-list";
import { SavingsGoalFormDialog } from "@/components/savings-goals/savings-goal-form-dialog";
import { SavingsGoalContributionDialog } from "@/components/savings-goals/savings-goal-contribution-dialog";
import { SavingsGoalWithdrawalDialog } from "@/components/savings-goals/savings-goal-withdrawal-dialog";
import { SavingsGoalArchiveDialog } from "@/components/savings-goals/savings-goal-archive-dialog";
import {
  completeSavingsGoalAction,
  getSavingsGoalById,
  getSavingsGoalHistory,
  pauseSavingsGoalAction,
  resumeSavingsGoalAction,
  type SavingsGoalDetailData,
} from "@/lib/savings-goals/actions";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { SavingsGoalEntryType } from "@/src/types/database.types";
import { cn } from "@/lib/utils";

interface SavingsGoalDetailViewProps {
  initialData: SavingsGoalDetailData;
}

export function SavingsGoalDetailView({
  initialData,
}: SavingsGoalDetailViewProps) {
  const router = useRouter();
  const [data, setData] = React.useState<SavingsGoalDetailData>(initialData);
  const [isLoading, startTransition] = React.useTransition();
  const [isStatusPending, startStatusTransition] = React.useTransition();

  // Dialog states
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [isContributeOpen, setIsContributeOpen] = React.useState(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = React.useState(false);
  const [isArchiveOpen, setIsArchiveOpen] = React.useState(false);

  const { goal, history } = data;
  const canRecordEntry = goal.status === "active";

  const loadDetailData = React.useCallback(
    (
      page = history.page,
      entryType: "all" | SavingsGoalEntryType = history.entryTypeFilter
    ) => {
      startTransition(async () => {
        try {
          const fresh = await getSavingsGoalById(goal.id, {
            page,
            pageSize: history.pageSize,
            entryType,
          });
          if (fresh) {
            setData(fresh);
          }
        } catch (err) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Unable to reload savings goal details."
          );
        }
      });
    },
    [goal.id, history.page, history.pageSize, history.entryTypeFilter]
  );

  const loadHistoryPage = React.useCallback(
    (
      page: number,
      entryType: "all" | SavingsGoalEntryType = history.entryTypeFilter
    ) => {
      startTransition(async () => {
        try {
          const freshHistory = await getSavingsGoalHistory({
            goalId: goal.id,
            page,
            pageSize: history.pageSize,
            entryType,
          });
          if (freshHistory) {
            setData((prev) => ({
              ...prev,
              history: freshHistory,
            }));
          }
        } catch (err) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Unable to load contribution history page."
          );
        }
      });
    },
    [goal.id, history.pageSize, history.entryTypeFilter]
  );

  const handleMutationSuccess = () => {
    loadDetailData(1, history.entryTypeFilter);
    router.refresh();
  };

  const handlePauseOrResume = () => {
    startStatusTransition(async () => {
      const action =
        goal.status === "active"
          ? pauseSavingsGoalAction
          : resumeSavingsGoalAction;
      const result = await action(goal.id);
      if (result.status === "success") {
        toast.success(result.message);
        handleMutationSuccess();
      } else {
        toast.error(result.message || "Failed to update goal status.");
      }
    });
  };

  const handleMarkCompleted = () => {
    startStatusTransition(async () => {
      const result = await completeSavingsGoalAction(goal.id);
      if (result.status === "success") {
        toast.success(result.message);
        handleMutationSuccess();
      } else {
        toast.error(result.message || "Failed to mark goal as completed.");
      }
    });
  };

  const formattedTargetDate = goal.targetDate
    ? new Date(`${goal.targetDate}T00:00:00Z`).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : null;

  const chartData = React.useMemo(
    () =>
      goal.monthlySummary.map((pt) => ({
        month: pt.shortLabel,
        contributionsRupees: pt.contributionsPaise / 100,
        withdrawalsRupees: pt.withdrawalsPaise / 100,
        contributionsPaise: pt.contributionsPaise,
        withdrawalsPaise: pt.withdrawalsPaise,
        netSavedPaise: pt.netSavedPaise,
      })),
    [goal.monthlySummary]
  );

  return (
    <div className="space-y-6">
      {/* Back Link & Header Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <Link
          href="/savings-goals"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to All Savings Goals</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {canRecordEntry && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => setIsContributeOpen(true)}
                className="gap-1.5"
              >
                <Plus className="size-3.5" />
                Add Contribution
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsWithdrawOpen(true)}
                disabled={goal.savedAmountPaise <= 0}
                className="gap-1.5"
              >
                <ArrowDownLeft className="size-3.5" />
                Record Withdrawal
              </Button>
            </>
          )}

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

          {goal.status === "active" ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePauseOrResume}
                disabled={isStatusPending}
                className="gap-1.5"
              >
                {isStatusPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <PauseCircle className="size-3.5 text-amber-500" />
                )}
                Pause
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleMarkCompleted}
                disabled={isStatusPending}
                className="gap-1.5"
              >
                <CheckCircle2 className="size-3.5 text-emerald-500" />
                Mark Completed
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePauseOrResume}
              disabled={isStatusPending}
              className="gap-1.5"
            >
              {isStatusPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <PlayCircle className="size-3.5 text-primary" />
              )}
              Resume to Active
            </Button>
          )}

          {goal.status !== "archived" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsArchiveOpen(true)}
              className="gap-1.5 text-muted-foreground hover:text-destructive"
            >
              <Archive className="size-3.5" />
              Archive
            </Button>
          )}
        </div>
      </div>

      {/* Main Goal Banner */}
      <section className="glass-card relative overflow-hidden rounded-2xl p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
          style={{ backgroundColor: goal.color || "#14B8A6" }}
        />

        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <span
              className="flex size-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: goal.color || "#14B8A6" }}
            >
              <CategoryIcon iconName={goal.icon} className="size-7" />
            </span>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {goal.name}
                </h1>
                <SavingsGoalStatusBadge
                  status={goal.status}
                  isTargetReached={goal.isTargetReached}
                />
              </div>

              {goal.description && (
                <p className="max-w-2xl text-xs text-muted-foreground sm:text-sm">
                  {goal.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted-foreground">
                {formattedTargetDate ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="size-3.5 text-primary" />
                    Target Date:{" "}
                    <strong className="font-medium text-foreground">
                      {formattedTargetDate}
                    </strong>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="size-3.5 text-muted-foreground/60" />
                    No target deadline set
                  </span>
                )}

                {goal.daysRemaining !== null &&
                  goal.status !== "completed" &&
                  goal.status !== "archived" && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium",
                        goal.daysRemaining < 0
                          ? "border-rose-500/30 bg-rose-500/10 text-rose-500"
                          : goal.daysRemaining <= 30
                            ? "border-amber-500/30 bg-amber-500/10 text-amber-500"
                            : "border-border bg-muted/40 text-muted-foreground"
                      )}
                    >
                      <Clock className="size-3" />
                      {goal.daysRemaining < 0
                        ? `${Math.abs(goal.daysRemaining)} days past target date`
                        : goal.daysRemaining === 0
                          ? "Target date is today"
                          : `${goal.daysRemaining} days remaining`}
                    </span>
                  )}
              </div>
            </div>
          </div>

          {/* Right Progress Summary */}
          <div className="w-full rounded-2xl border border-border/60 bg-background/50 p-4 lg:w-96 space-y-3">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-[11px] text-muted-foreground">
                  Current Saved Amount
                </p>
                <p className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatPaiseToRupees(goal.savedAmountPaise)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-muted-foreground">Progress</p>
                <p className="font-mono text-lg font-bold text-foreground tabular-nums">
                  {goal.progressPercentage.toFixed(1)}%
                </p>
              </div>
            </div>

            <SavingsGoalProgressBar
              percentage={goal.progressPercentage}
              progressBarPercent={goal.progressBarPercent}
              status={goal.status}
              color={goal.color}
              size="lg"
              ariaLabel={`${goal.name} progress`}
            />

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Target:{" "}
                <strong className="font-mono text-foreground">
                  {formatPaiseToRupees(goal.targetAmountPaise)}
                </strong>
              </span>
              <span>
                {goal.excessAmountPaise > 0 ? (
                  <>
                    Exceeded by{" "}
                    <strong className="font-mono text-emerald-500">
                      +{formatPaiseToRupees(goal.excessAmountPaise)}
                    </strong>
                  </>
                ) : (
                  <>
                    Remaining:{" "}
                    <strong className="font-mono text-foreground">
                      {formatPaiseToRupees(goal.remainingAmountPaise)}
                    </strong>
                  </>
                )}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Financial Breakdown KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Contributions</span>
            <ArrowUpRight className="size-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            +{formatPaiseToRupees(goal.totalContributionsPaise)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Across {goal.contributionCount}{" "}
            {goal.contributionCount === 1 ? "contribution" : "contributions"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Withdrawals</span>
            <ArrowDownLeft className="size-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            -{formatPaiseToRupees(goal.totalWithdrawalsPaise)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Across {goal.withdrawalCount}{" "}
            {goal.withdrawalCount === 1 ? "withdrawal" : "withdrawals"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>This Month&apos;s Net Change</span>
            <Target className="size-4 text-primary" />
          </div>
          <p
            className={cn(
              "mt-2 font-mono text-xl font-bold tabular-nums",
              goal.currentMonthNetPaise >= 0
                ? "text-foreground"
                : "text-amber-500"
            )}
          >
            {goal.currentMonthNetPaise >= 0 ? "+" : ""}
            {formatPaiseToRupees(goal.currentMonthNetPaise)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            +{formatPaiseToRupees(goal.currentMonthContributionsPaise)} in / -
            {formatPaiseToRupees(goal.currentMonthWithdrawalsPaise)} out
          </p>
        </div>

        {/* Target Completion Projection Card */}
        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Completion Projection</span>
            <Sparkles className="size-4 text-teal-500" />
          </div>
          {goal.projection.isTargetReached ? (
            <>
              <p className="mt-2 font-heading text-lg font-bold text-emerald-500">
                Target Reached
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                100% of target amount achieved.
              </p>
            </>
          ) : goal.projection.hasEnoughData &&
            goal.projection.projectedCompletionLabel ? (
            <>
              <p className="mt-2 font-heading text-lg font-bold text-foreground">
                {goal.projection.projectedCompletionLabel}{" "}
                <span className="text-[11px] font-normal text-muted-foreground">
                  (Est.)
                </span>
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Avg pace:{" "}
                <span className="font-mono font-medium text-foreground">
                  {formatPaiseToRupees(goal.projection.averageMonthlyNetPaise)}
                  /mo
                </span>{" "}
                • Projection, not a guarantee
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-xs font-semibold text-foreground">
                More History Needed
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground leading-snug">
                {goal.projection.guidanceMessage}
              </p>
            </>
          )}
        </div>
      </div>

      {/* 6-Month Monthly Contribution Chart */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <BarChart3 className="size-4" />
            </span>
            <div>
              <h2 className="font-heading text-base font-semibold text-foreground">
                6-Month Contribution & Withdrawal Trend
              </h2>
              <p className="text-xs text-muted-foreground">
                Monthly additions versus withdrawals recorded for {goal.name}.
              </p>
            </div>
          </div>
        </div>

        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="currentColor"
                className="text-border/50"
              />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
                tickFormatter={(val: number) =>
                  `₹${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`
                }
              />
              <Tooltip
                formatter={(value, name) => [
                  `₹${Number(value ?? 0).toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`,
                  name === "contributionsRupees"
                    ? "Contributions"
                    : "Withdrawals",
                ]}
                contentStyle={{
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="contributionsRupees"
                name="contributionsRupees"
                fill={goal.color || "#14B8A6"}
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="withdrawalsRupees"
                name="withdrawalsRupees"
                fill="#F59E0B"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Chronological Contribution & Withdrawal History */}
      <section
        aria-label="Contribution and withdrawal history"
        className="glass-card rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground">
            Contribution & Withdrawal History
          </h2>
          <p className="text-xs text-muted-foreground">
            Complete chronological audit trail of earmarked allocations and linked transfers for this goal.
          </p>
        </div>

        <SavingsGoalHistoryList
          entries={history.entries}
          entryTypeFilter={history.entryTypeFilter}
          onFilterChange={(filter) => loadHistoryPage(1, filter)}
          page={history.page}
          totalPages={history.totalPages}
          totalCount={history.totalCount}
          onPageChange={(nextPage) =>
            loadHistoryPage(nextPage, history.entryTypeFilter)
          }
          isLoading={isLoading}
        />
      </section>

      {/* Dialogs */}
      <SavingsGoalFormDialog
        mode="edit"
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        goal={goal}
        onSuccess={handleMutationSuccess}
      />

      <SavingsGoalContributionDialog
        goal={goal}
        availableTransfers={data.availableTransfers}
        todayDateStr={data.todayDateStr}
        open={isContributeOpen}
        onOpenChange={setIsContributeOpen}
        onSuccess={handleMutationSuccess}
      />

      <SavingsGoalWithdrawalDialog
        goal={goal}
        availableTransfers={data.availableTransfers}
        todayDateStr={data.todayDateStr}
        open={isWithdrawOpen}
        onOpenChange={setIsWithdrawOpen}
        onSuccess={handleMutationSuccess}
      />

      <SavingsGoalArchiveDialog
        goal={goal}
        open={isArchiveOpen}
        onOpenChange={setIsArchiveOpen}
        onSuccess={handleMutationSuccess}
      />
    </div>
  );
}
