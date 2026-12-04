"use client";

import { useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AccountBalance, Category } from "@/src/types/database.types";
import type { TransactionFilterParams } from "@/lib/validations/transactions";
import { cn } from "@/lib/utils";

interface TransactionsFilterBarProps {
  filters: TransactionFilterParams;
  onFilterChange: (newFilters: Partial<TransactionFilterParams>) => void;
  onClearFilters?: () => void;
  hasFilters?: boolean;
  accounts: AccountBalance[];
  categories: Category[];
}

function getDateOffsetIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function getMonthStartIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

export function TransactionsFilterBar({
  filters,
  onFilterChange,
  onClearFilters,
  hasFilters = false,
  accounts,
  categories,
}: TransactionsFilterBarProps) {
  const filteredCategories =
    filters.type && filters.type !== "all"
      ? categories.filter((c) => c.type === filters.type)
      : categories;

  const selectedFilterAccount =
    filters.accountId && filters.accountId !== "all"
      ? accounts.find((a) => a.account_id === filters.accountId)
      : null;

  const selectedFilterCategory =
    filters.categoryId && filters.categoryId !== "all"
      ? categories.find((c) => c.id === filters.categoryId)
      : null;

  const sortLabels: Record<string, string> = {
    date_desc: "Newest First",
    date_asc: "Oldest First",
    amount_desc: "Highest Amount",
    amount_asc: "Lowest Amount",
  };

  const hasSecondaryFilters = Boolean(
    (filters.accountId && filters.accountId !== "all") ||
      (filters.categoryId && filters.categoryId !== "all") ||
      (filters.sortBy && filters.sortBy !== "date_desc") ||
      filters.startDate ||
      filters.endDate
  );
  const [showFilters, setShowFilters] = useState(hasSecondaryFilters);
  const [dateMode, setDateMode] = useState<"single" | "range">(
    filters.startDate && filters.startDate === filters.endDate ? "single" : "range"
  );

  const todayIso = getDateOffsetIso(0);
  const sevenDaysIso = getDateOffsetIso(7);
  const monthStartIso = getMonthStartIso();

  const activeDatePreset = !filters.startDate
    ? "all"
    : filters.startDate === sevenDaysIso
      ? "7d"
      : filters.startDate === monthStartIso
        ? "month"
        : "custom";

  return (
    <div className="space-y-3">
      {/* Primary Search + Type + Filters */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search description, merchant, or notes..."
            value={filters.search ?? ""}
            onChange={(e) => onFilterChange({ search: e.target.value, page: 1 })}
            className="h-9 pl-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={filters.type ?? "all"}
            onValueChange={(val) =>
              onFilterChange({
                type: val as "all" | "income" | "expense",
                categoryId: "all",
                page: 1,
              })
            }
            className="flex-1 sm:flex-initial"
          >
            <TabsList className="grid h-9 w-full grid-cols-3 p-1 sm:w-auto">
              <TabsTrigger value="all" className="px-3 text-xs">
                All
              </TabsTrigger>
              <TabsTrigger value="expense" className="px-3 text-xs">
                Expenses
              </TabsTrigger>
              <TabsTrigger value="income" className="px-3 text-xs">
                Income
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Button
            type="button"
            variant={showFilters || hasSecondaryFilters ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowFilters((prev) => !prev)}
            className="h-9 gap-1.5 text-xs"
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Filters</span>
          </Button>

          {hasFilters && onClearFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearFilters}
              className="h-9 gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* Expandable Secondary Filters */}
      {showFilters && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-muted/30 p-2.5">
          {/* Quick Date Presets */}
          <div className="inline-flex rounded-lg border border-border/70 bg-background/70 p-0.5 text-[11px]">
            {(
              [
                { key: "all", label: "All time", start: undefined, end: undefined },
                { key: "7d", label: "Last 7d", start: sevenDaysIso, end: todayIso },
                { key: "month", label: "This month", start: monthStartIso, end: todayIso },
              ] as const
            ).map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() =>
                  onFilterChange({
                    startDate: preset.start,
                    endDate: preset.end,
                    page: 1,
                  })
                }
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  activeDatePreset === preset.key
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Date Mode + Inputs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-border/70 bg-background/70 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setDateMode("single")}
                className={cn(
                  "rounded-md px-2 py-1 font-medium transition-colors",
                  dateMode === "single"
                    ? "bg-muted text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Single Date
              </button>
              <button
                type="button"
                onClick={() => setDateMode("range")}
                className={cn(
                  "rounded-md px-2 py-1 font-medium transition-colors",
                  dateMode === "range"
                    ? "bg-muted text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Range
              </button>
            </div>

            {dateMode === "single" ? (
              <Input
                type="date"
                aria-label="Single date filter"
                title="Filter by exact date"
                value={
                  filters.startDate && filters.startDate === filters.endDate
                    ? filters.startDate
                    : ""
                }
                onChange={(e) => {
                  const val = e.target.value || undefined;
                  onFilterChange({
                    startDate: val,
                    endDate: val,
                    page: 1,
                  });
                }}
                className="h-8 w-[138px] text-xs"
              />
            ) : (
              <>
                <Input
                  type="date"
                  aria-label="From date"
                  title="From date"
                  value={filters.startDate ?? ""}
                  max={filters.endDate ?? undefined}
                  onChange={(e) =>
                    onFilterChange({
                      startDate: e.target.value || undefined,
                      page: 1,
                    })
                  }
                  className="h-8 w-[132px] text-xs"
                />
                <span className="text-[11px] text-muted-foreground">to</span>
                <Input
                  type="date"
                  aria-label="To date"
                  title="To date"
                  value={filters.endDate ?? ""}
                  min={filters.startDate ?? undefined}
                  onChange={(e) =>
                    onFilterChange({
                      endDate: e.target.value || undefined,
                      page: 1,
                    })
                  }
                  className="h-8 w-[132px] text-xs"
                />
              </>
            )}
          </div>

          {/* Account Selector */}
          <Select
            value={filters.accountId ?? "all"}
            onValueChange={(val) => onFilterChange({ accountId: val ?? "all", page: 1 })}
          >
            <SelectTrigger className="h-8 w-auto min-w-[135px] text-xs">
              <SelectValue placeholder="All Accounts">
                {selectedFilterAccount
                  ? `${selectedFilterAccount.account_name}${!selectedFilterAccount.is_active ? " (Archived)" : ""}`
                  : "All Accounts"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Accounts</SelectItem>
              {accounts.map((acc) => (
                <SelectItem key={acc.account_id} value={acc.account_id}>
                  {acc.account_name} {!acc.is_active && "(Archived)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Category Selector */}
          <Select
            value={filters.categoryId ?? "all"}
            onValueChange={(val) => onFilterChange({ categoryId: val ?? "all", page: 1 })}
          >
            <SelectTrigger className="h-8 w-auto min-w-[135px] text-xs">
              <SelectValue placeholder="All Categories">
                {selectedFilterCategory
                  ? selectedFilterCategory.name
                  : "All Categories"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {filteredCategories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Sort Selector */}
          <Select
            value={filters.sortBy ?? "date_desc"}
            onValueChange={(val) =>
              onFilterChange({
                sortBy:
                  (val as "date_desc" | "date_asc" | "amount_desc" | "amount_asc") ??
                  "date_desc",
                page: 1,
              })
            }
          >
            <SelectTrigger className="ml-auto h-8 w-auto min-w-[135px] text-xs">
              <SelectValue placeholder="Sort">
                {sortLabels[filters.sortBy ?? "date_desc"] ?? "Newest First"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date_desc">Newest First</SelectItem>
              <SelectItem value="date_asc">Oldest First</SelectItem>
              <SelectItem value="amount_desc">Highest Amount</SelectItem>
              <SelectItem value="amount_asc">Lowest Amount</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}
