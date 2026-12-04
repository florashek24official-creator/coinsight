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
import {
  ArrowUpDown,
  ChevronRight,
  ExternalLink,
  HandCoins,
  Search,
} from "lucide-react";

interface LoansTableProps {
  loans: LoanSummary[];
  accounts: AccountBalance[];
}

type TabFilter = "all" | "lent" | "borrowed" | "active" | "partially_paid" | "settled" | "overdue";

export function LoansTable({ loans, accounts }: LoansTableProps) {
  const [tab, setTab] = useState<TabFilter>("all");
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<"created_at" | "outstanding" | "principal">("created_at");
  const [sortAsc, setSortAsc] = useState(false);

  const filteredLoans = useMemo(() => {
    return loans
      .filter((l) => {
        // Tab Filtering
        if (tab === "lent" && l.type !== "lent") return false;
        if (tab === "borrowed" && l.type !== "borrowed") return false;
        if (tab === "active" && l.status !== "active") return false;
        if (tab === "partially_paid" && l.status !== "partially_paid") return false;
        if (tab === "settled" && l.status !== "settled") return false;
        if (tab === "overdue" && !l.is_overdue) return false;

        // Search Filtering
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
          diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        } else if (sortField === "outstanding") {
          diff = Number(a.outstanding_principal) - Number(b.outstanding_principal);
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
      {/* Search and Tabs Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(val) => setTab(val as TabFilter)}
          className="w-full sm:w-auto"
        >
          <TabsList className="bg-muted/40 p-1 flex-wrap h-auto">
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
              Partially Paid ({loans.filter((l) => l.status === "partially_paid").length})
            </TabsTrigger>
            <TabsTrigger value="settled" className="text-xs">
              Settled ({loans.filter((l) => l.status === "settled").length})
            </TabsTrigger>
            {loans.some((l) => l.is_overdue) && (
              <TabsTrigger
                value="overdue"
                className="text-xs text-rose-600 dark:text-rose-400 font-semibold"
              >
                Overdue ({loans.filter((l) => l.is_overdue).length})
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search by counterparty..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 text-xs"
          />
        </div>
      </div>

      {/* Main Table */}
      {filteredLoans.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed bg-muted/10">
          <HandCoins className="size-10 text-muted-foreground/60 mb-3" />
          <p className="text-base font-semibold text-foreground">No loan records found</p>
          <p className="text-xs text-muted-foreground max-w-sm mt-1">
            {search
              ? "No loans match your current search criteria."
              : "No loans exist under this filter category."}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border overflow-hidden shadow-2xs">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Counterparty</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => toggleSort("principal")}
                    className="flex items-center gap-1 hover:text-foreground text-xs"
                  >
                    Contractual
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => toggleSort("outstanding")}
                    className="flex items-center gap-1 hover:text-foreground text-xs"
                  >
                    Outstanding
                    <ArrowUpDown className="size-3" />
                  </button>
                </TableHead>
                <TableHead>Interest</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLoans.map((l) => (
                <TableRow key={l.loan_id} className="group hover:bg-muted/40">
                  <TableCell>
                    <Link
                      href={`/loans/${l.loan_id}`}
                      className="font-semibold text-sm hover:underline flex items-center gap-1 text-foreground"
                    >
                      {l.contact_name}
                      <ChevronRight className="size-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </Link>
                    {l.notes && (
                      <p className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                        {l.notes}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <LoanTypeBadge type={l.type} />
                  </TableCell>
                  <TableCell className="text-xs font-medium">
                    {formatPaiseToRupees(l.principal_amount)}
                  </TableCell>
                  <TableCell className="text-xs font-bold text-foreground">
                    {formatPaiseToRupees(l.outstanding_principal)}
                    {!l.is_disbursed && (
                      <span className="block text-[10px] text-amber-600 font-normal">
                        Undisbursed
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {l.interest_type === "none"
                      ? "None (0%)"
                      : l.interest_type === "fixed"
                      ? formatPaiseToRupees(l.fixed_interest_amount)
                      : `${l.interest_rate}% ${l.interest_period}`}
                  </TableCell>
                  <TableCell className="text-xs">
                    {l.due_date ? (
                      <span
                        className={
                          l.is_overdue ? "text-rose-600 font-semibold" : "text-muted-foreground"
                        }
                      >
                        {l.due_date}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/60">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <LoanStatusBadge status={l.status} isOverdue={l.is_overdue} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {l.is_disbursed && l.status !== "settled" && l.status !== "closed" && (
                        <LoanRepaymentDialog loan={l} accounts={accounts} />
                      )}

                      {!l.is_disbursed && (
                        <LoanDisburseDialog loan={l} accounts={accounts} />
                      )}

                      <Link
                        href={`/loans/${l.loan_id}`}
                        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                      >
                        <ExternalLink className="size-3.5" />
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
