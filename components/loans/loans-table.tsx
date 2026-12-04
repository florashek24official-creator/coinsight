"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { AccountBalance, LoanSummary } from "@/src/types/database.types";
import { LoanStatusBadge, LoanTypeBadge } from "./loan-status-badge";
import { LoanRepaymentDialog } from "./loan-repayment-dialog";
import { LoanDisburseDialog } from "./loan-disburse-dialog";
import { ArrowUpDown, HandCoins, Search } from "lucide-react";

interface LoansTableProps {
  loans: LoanSummary[];
  accounts: AccountBalance[];
}

type TabFilter =
  | "all"
  | "lent"
  | "borrowed"
  | "active"
  | "partially_paid"
  | "settled"
  | "overdue";

export function LoansTable({ loans, accounts }: LoansTableProps) {
  const [tab, setTab] = useState<TabFilter>("all");
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<
    "created_at" | "outstanding" | "principal"
  >("created_at");
  const [sortAsc, setSortAsc] = useState(false);

  const filteredLoans = useMemo(() => {
    return loans
      .filter((l) => {
        if (tab === "lent" && l.type !== "lent") return false;
        if (tab === "borrowed" && l.type !== "borrowed") return false;
        if (tab === "active" && l.status !== "active") return false;
        if (tab === "partially_paid" && l.status !== "partially_paid")
          return false;
        if (tab === "settled" && l.status !== "settled") return false;
        if (tab === "overdue" && !l.is_overdue) return false;

        if (search.trim()) {
          const q = search.toLowerCase().trim();
          const matchesName = l.contact_name?.toLowerCase().includes(q);
          const matchesNotes = l.notes?.toLowerCase().includes(q);
          if (!matchesName && !matchesNotes) return false;
        }

        return true;
      })
      .sort((a, b) => {
        let diff = 0;
        if (sortField === "created_at") {
          diff =
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        } else if (sortField === "outstanding") {
          diff =
            Number(a.outstanding_principal) - Number(b.outstanding_principal);
        } else if (sortField === "principal") {
          diff = Number(a.principal_amount) - Number(b.principal_amount);
        }
        return sortAsc ? diff : -diff;
      });
  }, [loans, tab, search, sortField, sortAsc]);

  const toggleSort = (field: "created_at" | "outstanding" | "principal") => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(val) => setTab(val as TabFilter)}
          className="w-full sm:w-auto"
        >
          <TabsList className="h-auto flex-wrap p-1">
            <TabsTrigger value="all" className="text-xs">
              All ({loans.length})
            </TabsTrigger>
            <TabsTrigger value="lent" className="text-xs">
              Lent ({loans.filter((l) => l.type === "lent").length})
            </TabsTrigger>
            <TabsTrigger value="borrowed" className="text-xs">
              Borrowed ({loans.filter((l) => l.type === "borrowed").length})
            </TabsTrigger>
            <TabsTrigger value="active" className="text-xs">
              Active ({loans.filter((l) => l.status === "active").length})
            </TabsTrigger>
            <TabsTrigger value="partially_paid" className="text-xs">
              Partial ({loans.filter((l) => l.status === "partially_paid").length})
            </TabsTrigger>
            <TabsTrigger value="settled" className="text-xs">
              Settled ({loans.filter((l) => l.status === "settled").length})
            </TabsTrigger>
            {loans.some((l) => l.is_overdue) && (
              <TabsTrigger
                value="overdue"
                className="text-xs font-semibold text-rose-600 dark:text-rose-400"
              >
                Overdue ({loans.filter((l) => l.is_overdue).length})
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-60">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by person..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Main Table */}
      {filteredLoans.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl border-dashed p-12 text-center">
          <HandCoins className="mb-3 size-8 text-muted-foreground/60" />
          <p className="text-sm font-semibold text-foreground">
            No loan records found
          </p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {search
              ? "No loans match your search."
              : "No loans under this filter yet."}
          </p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden rounded-2xl">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/35 hover:bg-muted/35">
                <TableHead className="text-xs">Person</TableHead>
                <TableHead className="text-xs">Type</TableHead>
                <TableHead className="text-xs">
                  <button
                    type="button"
                    onClick={() => toggleSort("principal")}
                    className="inline-flex items-center gap-1 text-xs hover:text-foreground"
                  >
                    Principal
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                <TableHead className="text-xs">
                  <button
                    type="button"
                    onClick={() => toggleSort("outstanding")}
                    className="inline-flex items-center gap-1 text-xs hover:text-foreground"
                  >
                    Remaining
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                <TableHead className="text-xs">Interest</TableHead>
                <TableHead className="text-xs">Due Date</TableHead>
                <TableHead className="text-xs">Status</TableHead>
                <TableHead className="text-right text-xs">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLoans.map((l) => (
                <TableRow key={l.loan_id} className="group hover:bg-accent/40">
                  <TableCell>
                    <Link
                      href={`/loans/${l.loan_id}`}
                      className="text-sm font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {l.contact_name}
                    </Link>
                    {l.notes && (
                      <p className="max-w-[200px] truncate text-[11px] text-muted-foreground">
                        {l.notes}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <LoanTypeBadge type={l.type} />
                  </TableCell>
                  <TableCell className="font-mono text-xs font-medium tabular-nums">
                    {formatPaiseToRupees(l.principal_amount)}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-bold text-foreground tabular-nums">
                    {formatPaiseToRupees(l.outstanding_principal)}
                    {!l.is_disbursed && (
                      <span className="block font-sans text-[10px] font-normal text-amber-600">
                        Not disbursed
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {l.interest_type === "none"
                      ? "0% (None)"
                      : l.interest_type === "fixed"
                        ? formatPaiseToRupees(l.fixed_interest_amount)
                        : `${l.interest_rate}% ${l.interest_period === "annual" ? "/yr" : "/mo"}`}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {l.due_date ? (
                      <span
                        className={
                          l.is_overdue
                            ? "font-semibold text-rose-600 dark:text-rose-400"
                            : "text-muted-foreground"
                        }
                      >
                        {l.due_date}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/60">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <LoanStatusBadge
                      status={l.status}
                      isOverdue={l.is_overdue}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {l.is_disbursed &&
                        l.status !== "settled" &&
                        l.status !== "closed" && (
                          <LoanRepaymentDialog loan={l} accounts={accounts} />
                        )}

                      {!l.is_disbursed && (
                        <LoanDisburseDialog loan={l} accounts={accounts} />
                      )}

                      <Link
                        href={`/loans/${l.loan_id}`}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
                      >
                        View
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
