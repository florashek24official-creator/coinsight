"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  PieChart,
  Search,
  Wallet,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { CategoryIcon } from "@/components/transactions/category-icon";
import type { CategorySpending } from "@/lib/dashboard/actions";
import type { TransactionItem } from "@/lib/transactions/actions";
import { cn } from "@/lib/utils";

interface RecentTransactionsProps {
  recentTransactions: TransactionItem[];
  categorySpending: CategorySpending[];
  currentMonthName: string;
}

type ActivityTab = "transactions" | "categories";
type TxTypeFilter = "all" | "expense" | "income";

export function RecentTransactions({
  recentTransactions,
  categorySpending,
  currentMonthName,
}: RecentTransactionsProps) {
  const [activeTab, setActiveTab] = useState<ActivityTab>("transactions");
  const [txFilter, setTxFilter] = useState<TxTypeFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredTransactions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return recentTransactions
      .filter((tx) => {
        if (txFilter !== "all" && tx.type !== txFilter) return false;
        if (!query) return true;
        const haystack = [
          tx.description,
          tx.merchant,
          tx.category?.name,
          tx.account.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(query);
      })
      .slice(0, 6);
  }, [recentTransactions, txFilter, searchQuery]);

  return (
    <section
      aria-label="Recent activity and spending breakdown"
      className="glass-card relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary/40 via-brand-secondary/35 to-transparent"
      />

      <div className="space-y-4">
        {/* Header & Interactive Mode Switcher */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="inline-flex rounded-xl border border-border/70 bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("transactions")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                activeTab === "transactions"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Wallet className="size-3.5" />
              <span>Recent Activity</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("categories")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                activeTab === "categories"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <PieChart className="size-3.5" />
              <span>Top Spending ({currentMonthName})</span>
            </button>
          </div>

          <Link
            href={activeTab === "transactions" ? "/transactions" : "/cash-flow"}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80"
          >
            <span>
              {activeTab === "transactions" ? "All Transactions" : "Cash Flow"}
            </span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        {activeTab === "transactions" ? (
          <div className="space-y-3">
            {/* Inline Search + Type Filter */}
            {recentTransactions.length > 0 && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter recent activity..."
                    className="h-8 pl-8 text-xs"
                    aria-label="Filter recent transactions"
                  />
                </div>
                <div className="inline-flex rounded-lg border border-border/60 bg-muted/40 p-0.5 text-[11px]">
                  {(
                    [
                      { key: "all", label: "All" },
                      { key: "expense", label: "Expenses" },
                      { key: "income", label: "Income" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTxFilter(item.key)}
                      className={cn(
                        "rounded-md px-2.5 py-1 font-medium transition-colors",
                        txFilter === item.key
                          ? "bg-background text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredTransactions.length > 0 ? (
              <div className="divide-y divide-border/40">
                {filteredTransactions.map((tx) => {
                  const isIncome = tx.type === "income";

                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-xl border",
                            isIncome
                              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                          )}
                        >
                          {isIncome ? (
                            <ArrowUpRight className="size-4" />
                          ) : (
                            <ArrowDownLeft className="size-4" />
                          )}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate font-medium text-foreground">
                            {tx.description ||
                              tx.merchant ||
                              (isIncome ? "Income Deposit" : "Expense")}
                          </p>
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span>{tx.category ? tx.category.name : "Uncategorized"}</span>
                            <span>•</span>
                            <span className="max-w-[110px] truncate">
                              {tx.account.name}
                            </span>
                            <span>•</span>
                            <span>
                              {new Date(tx.transaction_date).toLocaleDateString(
                                "en-IN",
                                {
                                  month: "short",
                                  day: "numeric",
                                }
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p
                          className={cn(
                            "font-mono text-sm font-bold tracking-tight tabular-nums",
                            isIncome
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-foreground"
                          )}
                        >
                          {isIncome ? "+" : "-"}
                          {formatPaiseToRupees(tx.amount)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border/70 p-8 text-center text-xs text-muted-foreground">
                <Wallet className="mx-auto mb-2 size-6 opacity-40" />
                <p className="font-medium text-foreground">
                  {recentTransactions.length === 0
                    ? "No transactions recorded yet"
                    : "No matching transactions"}
                </p>
                <p className="mt-1 text-[11px]">
                  {recentTransactions.length === 0
                    ? "Add your first expense or income to see live activity here."
                    : "Try clearing your search or switching the filter."}
                </p>
                <Link
                  href="/transactions?action=add-expense"
                  className="mt-3 inline-block text-xs font-medium text-primary hover:underline"
                >
                  Add Transaction →
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3.5 pt-1">
            {categorySpending.length > 0 ? (
              categorySpending.slice(0, 6).map((cat) => (
                <div key={cat.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-foreground">
                      <span
                        className="flex size-5 items-center justify-center rounded-md text-white text-[10px]"
                        style={{ backgroundColor: cat.color || "#6366F1" }}
                      >
                        <CategoryIcon iconName={cat.icon} className="size-3" />
                      </span>
                      <span>{cat.categoryName}</span>
                    </span>
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {formatPaiseToRupees(cat.amount)} ({cat.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(2, cat.percentage))}%`,
                        backgroundColor: cat.color || "#6366F1",
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-border/70 p-8 text-center text-xs text-muted-foreground">
                <p className="font-medium text-foreground">No expense data yet</p>
                <p className="mt-1 text-[11px]">
                  Expenses recorded in {currentMonthName} will appear here by category.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
        <span>
          {activeTab === "transactions"
            ? "Showing latest entries across your accounts."
            : "Internal transfers are excluded from spending totals."}
        </span>
        <Link
          href="/categories"
          className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
        >
          <span>Categories</span>
          <ArrowRight className="size-3" />
        </Link>
      </div>
    </section>
  );
}
