"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPaiseToRupees, parsePaiseNumericToBigInt } from "@/lib/finance/money";
import type { CategoryCashFlowRow } from "@/lib/cash-flow/types";
import { cn } from "@/lib/utils";

interface CashFlowCategoriesProps {
  incomeCategories: CategoryCashFlowRow[];
  expenseCategories: CategoryCashFlowRow[];
  onDrillDownCategory: (
    categoryId: string,
    categoryName: string,
    type: "income" | "expense"
  ) => void;
}

export function CashFlowCategories({
  incomeCategories,
  expenseCategories,
  onDrillDownCategory,
}: CashFlowCategoriesProps) {
  const [activeType, setActiveType] = useState<"expense" | "income">("expense");

  const rows = activeType === "expense" ? expenseCategories : incomeCategories;
  const chartData = rows.slice(0, 8).map((r) => ({
    categoryId: r.categoryId,
    name: r.categoryName,
    amount: Number(parsePaiseNumericToBigInt(r.totalPaise) / BigInt(100)),
    color: r.color || (activeType === "expense" ? "#f43f5e" : "#10b981"),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border/70 bg-card/70 p-1">
          <button
            type="button"
            onClick={() => setActiveType("expense")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors",
              activeType === "expense"
                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Expense Categories ({expenseCategories.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveType("income")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors",
              activeType === "income"
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Income Categories ({incomeCategories.length})
          </button>
        </div>

        <p className="text-xs text-muted-foreground">
          Transfers and loan principal movements are excluded from category spend
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="glass-card rounded-2xl border border-dashed p-12 text-center text-xs text-muted-foreground">
          No {activeType} categories recorded in this period.
        </div>
      ) : (
        <>
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-foreground">
              Top {activeType === "expense" ? "Spending" : "Income"} Distribution
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [
                      `₹${Number(val).toLocaleString("en-IN")}`,
                      "Total",
                    ]}
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      color: "var(--popover-foreground)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      border: "1px solid var(--border)",
                    }}
                  />
                  <Bar dataKey="amount" radius={[0, 4, 4, 0]}>
                    {chartData.map((entry) => (
                      <Cell key={entry.categoryId} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-4 sm:p-5">
            <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="text-xs font-semibold">Category</TableHead>
                    <TableHead className="text-right text-xs font-semibold">
                      Total
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold">
                      Share %
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold">
                      Tx Count
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold">
                      Avg Tx
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold">
                      Prior Period
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold">
                      Change
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((cat) => (
                    <TableRow
                      key={cat.categoryId}
                      onClick={() =>
                        onDrillDownCategory(
                          cat.categoryId,
                          cat.categoryName,
                          activeType
                        )
                      }
                      className="cursor-pointer hover:bg-muted/25"
                    >
                      <TableCell className="text-xs font-semibold text-foreground">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="size-2.5 rounded-full"
                            style={{ backgroundColor: cat.color || "#94a3b8" }}
                          />
                          {cat.categoryName}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-bold text-foreground tabular-nums">
                        {formatPaiseToRupees(cat.totalPaise)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {cat.percentageOfTotal.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {cat.transactionCount}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {formatPaiseToRupees(cat.averageTransactionPaise)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {formatPaiseToRupees(cat.previousTotalPaise)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {cat.changePercent !== null ? (
                          <span
                            className={cn(
                              "font-semibold",
                              cat.changePercent > 0
                                ? activeType === "expense"
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-emerald-600 dark:text-emerald-400"
                                : cat.changePercent < 0
                                  ? activeType === "expense"
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                                  : "text-muted-foreground"
                            )}
                          >
                            {cat.changePercent > 0 ? "+" : ""}
                            {cat.changePercent.toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">New</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
