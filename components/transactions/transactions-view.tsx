"use client";

import { useMemo, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeftRight, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { TransactionsFilterBar } from "@/components/transactions/transactions-filter-bar";
import { TransactionsTable } from "@/components/transactions/transactions-table";
import { TransactionsPagination } from "@/components/transactions/transactions-pagination";
import {
  AddTransactionDialog,
  type QuickEntryType,
} from "@/components/transactions/add-transaction-dialog";
import { AiTransactionDialog } from "@/components/transactions/ai-transaction-dialog";
import { EditTransactionDialog } from "@/components/transactions/edit-transaction-dialog";
import { DeleteTransactionDialog } from "@/components/transactions/delete-transaction-dialog";
import { TransactionDrawer } from "@/components/transactions/transaction-drawer";
import {
  getTransactionsData,
  type TransactionItem,
  type TransactionsPageData,
} from "@/lib/transactions/actions";
import type { TransactionFilterParams } from "@/lib/validations/transactions";

interface TransactionsViewProps {
  initialData: TransactionsPageData;
  initialFilters?: Partial<TransactionFilterParams>;
}

export function TransactionsView({ initialData, initialFilters }: TransactionsViewProps) {
  const [data, setData] = useState<TransactionsPageData>(initialData);
  const [filters, setFilters] = useState<TransactionFilterParams>({
    search: initialFilters?.search ?? "",
    type: initialFilters?.type ?? "all",
    accountId: initialFilters?.accountId ?? "all",
    categoryId: initialFilters?.categoryId ?? "all",
    startDate: initialFilters?.startDate,
    endDate: initialFilters?.endDate,
    sortBy: initialFilters?.sortBy ?? "date_desc",
    page: initialFilters?.page ?? 1,
    pageSize: initialFilters?.pageSize ?? 20,
  });

  const [isPending, startTransition] = useTransition();
  const searchParams = useSearchParams();
  const actionParam = searchParams.get("action");

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(
    actionParam === "add-expense" || actionParam === "add-income" || actionParam === "transfer"
  );
  const [addInitialType, setAddInitialType] = useState<QuickEntryType>(
    actionParam === "add-income"
      ? "income"
      : actionParam === "transfer"
        ? "transfer"
        : "expense"
  );
  const [isAiOpen, setIsAiOpen] = useState(actionParam === "ai");
  const [lastActionParam, setLastActionParam] = useState<string | null>(actionParam);

  if (actionParam !== lastActionParam) {
    setLastActionParam(actionParam);
    if (
      actionParam === "add-expense" ||
      actionParam === "add-income" ||
      actionParam === "transfer"
    ) {
      setAddInitialType(
        actionParam === "add-income"
          ? "income"
          : actionParam === "transfer"
            ? "transfer"
            : "expense"
      );
      setIsAddOpen(true);
    } else if (actionParam === "ai") {
      setIsAiOpen(true);
    }
  }
  const [quickAiText, setQuickAiText] = useState("");
  const [aiDialogInitialText, setAiDialogInitialText] = useState<string | undefined>(undefined);
  const [viewingTx, setViewingTx] = useState<TransactionItem | null>(null);
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [deletingTx, setDeletingTx] = useState<TransactionItem | null>(null);

  const fetchWithFilters = (newFilters: TransactionFilterParams) => {
    startTransition(async () => {
      const updated = await getTransactionsData(newFilters);
      setData(updated);
    });
  };

  const handleFilterChange = (partial: Partial<TransactionFilterParams>) => {
    const updated = { ...filters, ...partial };
    setFilters(updated);
    fetchWithFilters(updated);
  };

  const handleRefresh = () => {
    fetchWithFilters(filters);
  };

  const hasFilters = useMemo(() => {
    return Boolean(
      (filters.search && filters.search.trim() !== "") ||
      (filters.type && filters.type !== "all") ||
      (filters.accountId && filters.accountId !== "all") ||
      (filters.categoryId && filters.categoryId !== "all") ||
      filters.startDate ||
      filters.endDate
    );
  }, [filters]);

  const handleClearFilters = () => {
    const resetFilters: TransactionFilterParams = {
      search: "",
      type: "all",
      accountId: "all",
      categoryId: "all",
      sortBy: "date_desc",
      page: 1,
      pageSize: 20,
    };
    setFilters(resetFilters);
    fetchWithFilters(resetFilters);
  };

  const pageSummary = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const tx of data.transactions) {
      if (tx.type === "income") inflow += Number(tx.amount) || 0;
      else if (tx.type === "expense") outflow += Number(tx.amount) || 0;
    }
    return { inflow, outflow };
  }, [data.transactions]);

  return (
    <div className="space-y-5">
      {/* Clean Single SaaS Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Transactions
          </h1>
          <p className="text-xs text-muted-foreground">
            {data.totalCount} {data.totalCount === 1 ? "entry" : "entries"} across your accounts
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isPending}
            className="h-9 w-9 p-0"
            title="Refresh"
            aria-label="Refresh transactions"
          >
            <RefreshCw className={`size-3.5 ${isPending ? "animate-spin" : ""}`} />
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setAddInitialType("transfer");
              setIsAddOpen(true);
            }}
            className="h-9 gap-1.5 text-xs"
          >
            <ArrowLeftRight className="size-3.5 text-sky-500" />
            <span>Transfer</span>
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setAddInitialType("expense");
              setIsAddOpen(true);
            }}
            className="h-9 gap-1.5 text-xs shadow-sm"
          >
            <Plus className="size-4" />
            <span>Add Entry</span>
          </Button>
        </div>
      </div>

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="glass-card rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-muted-foreground">Matching Entries</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-foreground tabular-nums">
            {data.totalCount}
          </p>
        </div>
        <div className="glass-card rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-muted-foreground">Page Inflow</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            +{formatPaiseToRupees(pageSummary.inflow)}
          </p>
        </div>
        <div className="glass-card rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-muted-foreground">Page Outflow</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-foreground tabular-nums">
            -{formatPaiseToRupees(pageSummary.outflow)}
          </p>
        </div>
      </div>

      {/* Animated AI Command Card */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (quickAiText.trim().length < 2) {
            setAiDialogInitialText(undefined);
            setIsAiOpen(true);
            return;
          }
          setAiDialogInitialText(quickAiText.trim());
          setIsAiOpen(true);
        }}
        className="group relative overflow-hidden rounded-2xl border border-indigo-200/90 bg-gradient-to-br from-indigo-50 via-violet-50/90 to-teal-50/80 p-3.5 shadow-[0_2px_12px_rgba(99,84,230,0.08)] transition-all focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20 dark:border-primary/40 dark:from-indigo-950/55 dark:via-slate-900/90 dark:to-teal-950/35"
      >
        <div
          aria-hidden="true"
          className="ai-shimmer-line pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        />

        <div className="flex flex-col gap-2.5">
          {/* AI Identity Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="relative flex size-2 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 animate-ping rounded-lg bg-primary/65 [animation-duration:3s]"
                />
              </span>
              <span className="text-xs font-semibold text-foreground">
                AI Quick Entry
              </span>
            
            </div>
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              Supports expenses, income, transfers &amp; multiple items
            </span>
          </div>

          {/* Prompt Input Row */}
          <div className="flex flex-col gap-2 rounded-xl border border-border/70 bg-background/80 p-1.5 shadow-2xs sm:flex-row sm:items-center">
            <Input
              value={quickAiText}
              onChange={(e) => setQuickAiText(e.target.value)}
              placeholder='Describe what happened: "Spent ₹450 on dinner yesterday" or "Paid 1200 electricity bill"'
              className="h-8 flex-1 border-0 bg-transparent px-2.5 text-xs shadow-none focus-visible:ring-0"
              aria-label="Natural language transaction input"
            />
            <Button
              type="submit"
              size="sm"
              className="h-8 shrink-0 gap-1.5 rounded-lg px-4 text-xs font-medium shadow-xs transition-all hover:shadow-md hover:shadow-primary/25"
            >
              <span>Enter</span>
            </Button>
          </div>

          {/* 1-Click Example Prompts */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground">Try:</span>
            {[
              "Spent ₹450 on dinner yesterday",
              "Got ₹5000 freelance payout",
              "Transferred 3000 from SBI to HDFC",
            ].map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setQuickAiText(example)}
                className="rounded-md border border-border/60 bg-background/60 px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* Filter Bar */}
      <TransactionsFilterBar
        filters={filters}
        onFilterChange={handleFilterChange}
        onClearFilters={handleClearFilters}
        hasFilters={hasFilters}
        accounts={data.accounts}
        categories={data.categories}
      />

      {/* Transactions Table / List */}
      <div className={`transition-opacity duration-200 ${isPending ? "opacity-60" : "opacity-100"}`}>
        <TransactionsTable
          transactions={data.transactions}
          onView={(tx) => setViewingTx(tx)}
          onEdit={(tx) => setEditingTx(tx)}
          onDelete={(tx) => setDeletingTx(tx)}
          hasFilters={hasFilters}
          onClearFilters={handleClearFilters}
          onAddTransaction={() => setIsAddOpen(true)}
        />
      </div>

      {/* Pagination */}
      <TransactionsPagination
        page={data.page}
        pageSize={data.pageSize}
        totalCount={data.totalCount}
        totalPages={data.totalPages}
        onPageChange={(p) => handleFilterChange({ page: p })}
      />

      {/* Dialogs & Drawers */}
      <AddTransactionDialog
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        accounts={data.accounts}
        categories={data.categories}
        initialType={addInitialType}
        onSuccess={handleRefresh}
      />

      <AiTransactionDialog
        key={`${isAiOpen}-${aiDialogInitialText ?? "blank"}`}
        open={isAiOpen}
        onOpenChange={(next) => {
          setIsAiOpen(next);
          if (!next) setAiDialogInitialText(undefined);
        }}
        accounts={data.accounts}
        categories={data.categories}
        initialText={aiDialogInitialText}
        onFallbackToManual={() => setIsAddOpen(true)}
        onSuccess={() => {
          setQuickAiText("");
          handleRefresh();
        }}
      />

      <EditTransactionDialog
        transaction={editingTx}
        open={Boolean(editingTx)}
        onOpenChange={(open) => !open && setEditingTx(null)}
        accounts={data.accounts}
        categories={data.categories}
        onSuccess={handleRefresh}
      />

      <DeleteTransactionDialog
        transaction={deletingTx}
        open={Boolean(deletingTx)}
        onOpenChange={(open) => !open && setDeletingTx(null)}
        onSuccess={handleRefresh}
      />

      <TransactionDrawer
        transaction={viewingTx}
        open={Boolean(viewingTx)}
        onOpenChange={(open) => !open && setViewingTx(null)}
        onEdit={(tx) => {
          setViewingTx(null);
          setEditingTx(tx);
        }}
        onDelete={(tx) => {
          setViewingTx(null);
          setDeletingTx(tx);
        }}
      />
    </div>
  );
}

