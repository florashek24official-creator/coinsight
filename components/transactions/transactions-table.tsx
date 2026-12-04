"use client";

import { MoreHorizontal, Pencil, Trash2, Wallet } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { CategoryIcon } from "@/components/transactions/category-icon";
import type { TransactionItem } from "@/lib/transactions/actions";
import { cn } from "@/lib/utils";

interface TransactionsTableProps {
  transactions: TransactionItem[];
  onView: (transaction: TransactionItem) => void;
  onEdit: (transaction: TransactionItem) => void;
  onDelete: (transaction: TransactionItem) => void;
  hasFilters: boolean;
  onClearFilters?: () => void;
  onAddTransaction?: () => void;
}

export function TransactionsTable({
  transactions,
  onView,
  onEdit,
  onDelete,
  hasFilters,
  onClearFilters,
  onAddTransaction,
}: TransactionsTableProps) {
  if (transactions.length === 0) {
    return (
      <div className="glass-card rounded-2xl border-dashed p-12 text-center">
        <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Wallet className="size-5" />
        </div>
        <h3 className="text-sm font-semibold text-foreground">
          {hasFilters ? "No matching transactions" : "No transactions yet"}
        </h3>
        <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
          {hasFilters
            ? "Try adjusting your search or clearing active filters."
            : "Add your first expense or income to start tracking."}
        </p>
        <div className="mt-4 flex items-center justify-center gap-2">
          {hasFilters && onClearFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="text-xs font-medium text-primary hover:underline"
            >
              Reset filters
            </button>
          ) : (
            onAddTransaction && (
              <button
                type="button"
                onClick={onAddTransaction}
                className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
              >
                Add Entry
              </button>
            )
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden rounded-2xl">
      {/* Desktop Table Header */}
      <div className="hidden grid-cols-12 items-center gap-3 border-b border-border/70 bg-muted/35 px-4 py-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase md:grid">
        <div className="col-span-5">Entry</div>
        <div className="col-span-2">Category</div>
        <div className="col-span-2">Account</div>
        <div className="col-span-1">Date</div>
        <div className="col-span-2 text-right">Amount</div>
      </div>

      <div className="divide-y divide-border/50">
        {transactions.map((tx) => {
          const isIncome = tx.type === "income";
          const formattedDate = new Date(tx.transaction_date).toLocaleDateString(
            "en-IN",
            {
              month: "short",
              day: "numeric",
            }
          );

          return (
            <div
              key={tx.id}
              onClick={() => onView(tx)}
              className="group grid cursor-pointer grid-cols-12 items-center gap-3 px-4 py-3 text-xs transition-colors hover:bg-accent/50"
            >
              {/* Entry Title + Merchant */}
              <div className="col-span-8 flex min-w-0 items-center gap-3 md:col-span-5">
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg text-white shadow-2xs"
                  style={{
                    backgroundColor:
                      tx.category?.color || (isIncome ? "#10b981" : "#64748b"),
                  }}
                >
                  <CategoryIcon iconName={tx.category?.icon ?? null} className="size-4" />
                </span>

                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {tx.description ||
                      tx.merchant ||
                      (isIncome ? "Income" : "Expense")}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground md:hidden">
                    <span>{tx.category?.name ?? "Uncategorized"}</span>
                    <span>•</span>
                    <span className="truncate">{tx.account.name}</span>
                    <span>•</span>
                    <span>{formattedDate}</span>
                  </div>
                  {tx.merchant && tx.description && (
                    <p className="hidden truncate text-[11px] text-muted-foreground md:block">
                      {tx.merchant}
                    </p>
                  )}
                </div>
              </div>

              {/* Category */}
              <div className="hidden md:col-span-2 md:block">
                <span className="inline-flex max-w-full truncate rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground">
                  {tx.category?.name ?? "Uncategorized"}
                </span>
              </div>

              {/* Account */}
              <div className="hidden truncate text-xs text-muted-foreground md:col-span-2 md:block">
                {tx.account.name}
              </div>

              {/* Date */}
              <div className="hidden font-mono text-[11px] text-muted-foreground md:col-span-1 md:block">
                {formattedDate}
              </div>

              {/* Amount + Menu */}
              <div className="col-span-4 flex items-center justify-end gap-2 md:col-span-2">
                <span
                  className={cn(
                    "font-mono text-sm font-semibold tabular-nums",
                    isIncome
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-foreground"
                  )}
                >
                  {isIncome ? "+" : "-"}
                  {formatPaiseToRupees(tx.amount)}
                </span>

                <div onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <MoreHorizontal className="size-4" />
                      <span className="sr-only">Actions</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-36">
                      <DropdownMenuItem onClick={() => onEdit(tx)}>
                        <Pencil className="mr-2 size-3.5 text-muted-foreground" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => onDelete(tx)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="mr-2 size-3.5" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
