"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  History,
  PiggyBank,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/categories/category-icon";
import { TransferInspectDialog } from "@/components/savings-goals/transfer-inspect-dialog";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type {
  LinkedTransferInfo,
  SavingsGoalEntryItem,
} from "@/lib/savings-goals/actions";
import type { SavingsGoalEntryType } from "@/src/types/database.types";
import { cn } from "@/lib/utils";

interface SavingsGoalHistoryListProps {
  entries: SavingsGoalEntryItem[];
  showGoalBadge?: boolean;
  entryTypeFilter?: "all" | SavingsGoalEntryType;
  onFilterChange?: (filter: "all" | SavingsGoalEntryType) => void;
  page?: number;
  totalPages?: number;
  totalCount?: number;
  onPageChange?: (nextPage: number) => void;
  isLoading?: boolean;
  emptyMessage?: string;
}

export function SavingsGoalHistoryList({
  entries,
  showGoalBadge = false,
  entryTypeFilter = "all",
  onFilterChange,
  page = 1,
  totalPages = 1,
  totalCount,
  onPageChange,
  isLoading = false,
  emptyMessage = "No contributions or withdrawals recorded yet.",
}: SavingsGoalHistoryListProps) {
  const [inspectedTransfer, setInspectedTransfer] = useState<{
    transfer: LinkedTransferInfo;
    goalName: string;
    entryType: SavingsGoalEntryType;
  } | null>(null);

  return (
    <div className="space-y-4">
      {/* Filter Header & Auditable Ledger Notice */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        {onFilterChange ? (
          <div className="inline-flex items-center gap-1 rounded-xl border border-border/60 bg-background/50 p-1">
            {(
              [
                { key: "all", label: "All Activity" },
                { key: "contribution", label: "Contributions" },
                { key: "withdrawal", label: "Withdrawals" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => onFilterChange(tab.key)}
                disabled={isLoading}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  entryTypeFilter === tab.key
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <History className="size-4 text-primary" />
            <span>Recent Goal Activity</span>
          </div>
        )}

        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3.5 text-emerald-500" />
          <span>
            Auditable ledger: entries are immutable; use offsetting entries for adjustments
          </span>
        </div>
      </div>

      {/* Entries List */}
      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-background/35 p-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl border border-border/60 bg-muted/40 text-muted-foreground">
            <History className="size-5" />
          </span>
          <p className="mt-3 text-sm font-semibold text-foreground">
            No Activity Found
          </p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border/50 overflow-hidden rounded-2xl border border-border/60 bg-background/45">
          {entries.map((entry) => {
            const isContribution = entry.entryType === "contribution";
            const formattedDate = new Date(
              `${entry.entryDate}T00:00:00Z`
            ).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            });

            return (
              <div
                key={entry.id}
                className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={cn(
                      "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border",
                      isContribution
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                        : "border-amber-500/30 bg-amber-500/10 text-amber-500"
                    )}
                  >
                    {isContribution ? (
                      <ArrowUpRight className="size-4" />
                    ) : (
                      <ArrowDownLeft className="size-4" />
                    )}
                  </span>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {isContribution
                          ? "Goal Contribution"
                          : "Goal Withdrawal"}
                      </span>

                      {showGoalBadge && (
                        <Link
                          href={`/savings-goals/${entry.goalId}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-foreground transition-colors hover:border-primary/40"
                        >
                          <span
                            className="flex size-3.5 items-center justify-center rounded-full text-white"
                            style={{
                              backgroundColor: entry.goalColor || "#14B8A6",
                            }}
                          >
                            <CategoryIcon
                              iconName={entry.goalIcon}
                              className="size-2"
                            />
                          </span>
                          <span className="max-w-32 truncate">
                            {entry.goalName}
                          </span>
                        </Link>
                      )}

                      {/* Distinguish Earmarked vs Linked Transfer */}
                      {entry.transfer ? (
                        <Badge
                          variant="outline"
                          className="border-primary/30 bg-primary/10 text-primary text-[10px] gap-1"
                        >
                          <ArrowLeftRight className="size-2.5" />
                          <span>
                            Linked Transfer: {entry.transfer.fromAccountName} →{" "}
                            {entry.transfer.toAccountName}
                          </span>
                        </Badge>
                      ) : (
                        <Badge
                          variant="secondary"
                          className="text-[10px] gap-1 font-normal"
                        >
                          <PiggyBank className="size-2.5 text-teal-500" />
                          <span>Earmarked in Account</span>
                        </Badge>
                      )}
                    </div>

                    {entry.note && (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <FileText className="size-3 shrink-0 text-muted-foreground/70" />
                        <span className="break-words">{entry.note}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3" />
                        {formattedDate}
                      </span>

                      {entry.transfer && (
                        <button
                          type="button"
                          onClick={() =>
                            setInspectedTransfer({
                              transfer: entry.transfer!,
                              goalName: entry.goalName,
                              entryType: entry.entryType,
                            })
                          }
                          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                        >
                          <Eye className="size-3" />
                          <span>Inspect Associated Transfer</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Amount Column */}
                <div className="flex items-center justify-between sm:flex-col sm:items-end sm:justify-center shrink-0">
                  <span
                    className={cn(
                      "font-mono text-sm font-bold tabular-nums",
                      isContribution
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    )}
                  >
                    {isContribution ? "+" : "-"}
                    {formatPaiseToRupees(entry.amountPaise)}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {entry.transfer
                      ? "Transfer reference (no ledger impact)"
                      : "Earmarked (no ledger impact)"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {onPageChange && totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
          <span>
            Page <strong className="text-foreground">{page}</strong> of{" "}
            <strong className="text-foreground">{totalPages}</strong>
            {typeof totalCount === "number" ? ` (${totalCount} entries)` : ""}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => onPageChange(page - 1)}
              className="h-7 gap-1 px-2.5 text-xs"
            >
              <ChevronLeft className="size-3.5" />
              Prev
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => onPageChange(page + 1)}
              className="h-7 gap-1 px-2.5 text-xs"
            >
              Next
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Transfer Inspection Dialog */}
      <TransferInspectDialog
        transfer={inspectedTransfer?.transfer ?? null}
        goalName={inspectedTransfer?.goalName}
        entryType={inspectedTransfer?.entryType}
        open={Boolean(inspectedTransfer)}
        onOpenChange={(open) => {
          if (!open) setInspectedTransfer(null);
        }}
      />
    </div>
  );
}
