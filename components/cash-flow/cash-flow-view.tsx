"use client";

import { useState, useTransition } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  FileSpreadsheet,
  GitCompare,
  Layers,
  LayoutDashboard,
  Loader2,
  PiggyBank,
  Search,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  getCashFlowAnalyticsData,
  type GetCashFlowOptions,
} from "@/lib/cash-flow/actions";
import type {
  CashFlowAnalyticsPayload,
  CashFlowFilters,
  CashFlowPeriodPreset,
  NormalizedCashFlowEvent,
} from "@/lib/cash-flow/types";
import { CashFlowOverview } from "./cash-flow-overview";
import { CashFlowIncome } from "./cash-flow-income";
import { CashFlowExpenses } from "./cash-flow-expenses";
import { CashFlowTrends } from "./cash-flow-trends";
import { CashFlowCategories } from "./cash-flow-categories";
import { CashFlowAccounts } from "./cash-flow-accounts";
import { CashFlowCommitments } from "./cash-flow-commitments";
import { CashFlowSavings } from "./cash-flow-savings";
import { CashFlowComparisons } from "./cash-flow-comparisons";
import { CashFlowStatement } from "./cash-flow-statement";
import { TransactionDrilldownSheet } from "./transaction-drilldown-sheet";
import type { AccountType } from "@/src/types/database.types";

type CashFlowSectionKey =
  | "overview"
  | "income"
  | "expenses"
  | "trends"
  | "categories"
  | "accounts"
  | "commitments"
  | "savings"
  | "comparisons"
  | "statement";

const PRESET_LABELS: Record<CashFlowPeriodPreset, string> = {
  this_month: "This Month",
  last_month: "Last Month",
  this_quarter: "This Quarter",
  last_quarter: "Last Quarter",
  this_year: "This Year",
  last_year: "Last Year",
  custom: "Custom Date Range",
};

const ACCOUNT_TYPE_LABELS: Record<AccountType | "all", string> = {
  all: "All Account Types",
  bank: "Bank Accounts",
  cash: "Cash",
  wallet: "Digital Wallets",
  credit_card: "Credit Cards",
};

const SECTIONS: Array<{
  key: CashFlowSectionKey;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "income", label: "Income Analysis", icon: ArrowDownLeft },
  { key: "expenses", label: "Expense Analysis", icon: ArrowUpRight },
  { key: "trends", label: "Cash Flow Trends", icon: BarChart3 },
  { key: "categories", label: "Category Analysis", icon: Layers },
  { key: "accounts", label: "Account Analysis", icon: Wallet },
  { key: "commitments", label: "Recurring Commitments", icon: CalendarClock },
  { key: "savings", label: "Savings Analysis", icon: PiggyBank },
  { key: "comparisons", label: "Historical Comparisons", icon: GitCompare },
  { key: "statement", label: "Cash Flow Statement", icon: FileSpreadsheet },
];

interface CashFlowViewProps {
  initialData: CashFlowAnalyticsPayload;
}

export function CashFlowView({ initialData }: CashFlowViewProps) {
  const [data, setData] = useState<CashFlowAnalyticsPayload>(initialData);
  const [activeSection, setActiveSection] =
    useState<CashFlowSectionKey>("overview");
  const [isLoading, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filter controls
  const [preset, setPreset] = useState<CashFlowPeriodPreset>(
    initialData.filters.preset
  );
  const [customStart, setCustomStart] = useState(initialData.filters.startDate);
  const [customEnd, setCustomEnd] = useState(initialData.filters.endDate);
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    initialData.filters.accountIds[0] ?? "all"
  );
  const [accountType, setAccountType] = useState<AccountType | "all">(
    initialData.filters.accountType
  );
  const [categoryId, setCategoryId] = useState<string>(
    initialData.filters.categoryId
  );
  const [classification, setClassification] = useState<
    CashFlowFilters["classification"]
  >(initialData.filters.classification);
  const [flowType, setFlowType] = useState<CashFlowFilters["flowType"]>(
    initialData.filters.flowType
  );
  const [searchQuery, setSearchQuery] = useState(
    initialData.filters.searchQuery ?? ""
  );
  const [minAmount, setMinAmount] = useState(
    initialData.filters.minAmountRupees ?? ""
  );
  const [maxAmount, setMaxAmount] = useState(
    initialData.filters.maxAmountRupees ?? ""
  );

  // Drill-down drawer state
  const [drilldown, setDrilldown] = useState<{
    open: boolean;
    title: string;
    subtitle: string;
    events: NormalizedCashFlowEvent[];
  }>({
    open: false,
    title: "",
    subtitle: "",
    events: [],
  });

  const applyFilters = (overrides: Partial<GetCashFlowOptions> = {}) => {
    setErrorMsg(null);
    const nextPreset = overrides.preset ?? preset;
    const nextAccountId =
      overrides.accountIds !== undefined
        ? overrides.accountIds
        : selectedAccountId === "all"
          ? []
          : [selectedAccountId];

    startTransition(async () => {
      try {
        const fresh = await getCashFlowAnalyticsData({
          preset: nextPreset,
          startDate: overrides.startDate ?? customStart,
          endDate: overrides.endDate ?? customEnd,
          accountIds: nextAccountId,
          accountType: overrides.accountType ?? accountType,
          categoryId: overrides.categoryId ?? categoryId,
          classification: overrides.classification ?? classification,
          flowType: overrides.flowType ?? flowType,
          minAmountRupees: overrides.minAmountRupees ?? minAmount,
          maxAmountRupees: overrides.maxAmountRupees ?? maxAmount,
          searchQuery: overrides.searchQuery ?? searchQuery,
        });
        setData(fresh);
        setCustomStart(fresh.filters.startDate);
        setCustomEnd(fresh.filters.endDate);
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Failed to refresh cash flow report."
        );
      }
    });
  };

  const openDrilldown = (
    title: string,
    subtitle: string,
    predicate: (ev: NormalizedCashFlowEvent) => boolean
  ) => {
    setDrilldown({
      open: true,
      title,
      subtitle,
      events: data.events.filter(predicate),
    });
  };

  const selectedAccountObj = data.accounts.find(
    (a) => a.account_id === selectedAccountId
  );
  const selectedCategoryObj = data.categories.find((c) => c.id === categoryId);

  return (
    <div className="space-y-6">
      {/* Shared Filter Bar */}
      <section
        aria-label="Cash flow filters"
        className="glass-card rounded-2xl p-4 space-y-3 print:hidden"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Preset */}
          <Select
            value={preset}
            onValueChange={(val) => {
              const p = (val ?? "this_month") as CashFlowPeriodPreset;
              setPreset(p);
              if (p !== "custom") {
                applyFilters({ preset: p });
              }
            }}
          >
            <SelectTrigger className="h-8 w-44 text-xs">
              <SelectValue>{PRESET_LABELS[preset]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {(
                Object.entries(PRESET_LABELS) as Array<
                  [CashFlowPeriodPreset, string]
                >
              ).map(([key, label]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Account Filter */}
          <Select
            value={selectedAccountId}
            onValueChange={(val) => {
              const next = val ?? "all";
              setSelectedAccountId(next);
              applyFilters({ accountIds: next === "all" ? [] : [next] });
            }}
          >
            <SelectTrigger className="h-8 w-48 text-xs">
              <SelectValue>
                {selectedAccountId === "all"
                  ? "All Accounts"
                  : selectedAccountObj?.account_name || "All Accounts"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Accounts</SelectItem>
              {data.accounts.map((acc) => (
                <SelectItem key={acc.account_id} value={acc.account_id}>
                  {acc.account_name} ({acc.currency})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Account Type */}
          <Select
            value={accountType}
            onValueChange={(val) => {
              const next = (val ?? "all") as AccountType | "all";
              setAccountType(next);
              applyFilters({ accountType: next });
            }}
          >
            <SelectTrigger className="h-8 w-40 text-xs">
              <SelectValue>{ACCOUNT_TYPE_LABELS[accountType]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {(
                Object.entries(ACCOUNT_TYPE_LABELS) as Array<
                  [AccountType | "all", string]
                >
              ).map(([key, label]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Classification */}
          <Select
            value={classification}
            onValueChange={(val) => {
              const next = (val ?? "all") as CashFlowFilters["classification"];
              setClassification(next);
              applyFilters({ classification: next });
            }}
          >
            <SelectTrigger className="h-8 w-40 text-xs">
              <SelectValue>
                {classification === "all"
                  ? "All Cash Flows"
                  : classification === "operating"
                    ? "Operating Only"
                    : classification === "financing"
                      ? "Financing Only"
                      : "Transfers Only"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Cash Flows</SelectItem>
              <SelectItem value="operating">Operating Only</SelectItem>
              <SelectItem value="financing">Financing Only</SelectItem>
              <SelectItem value="transfer">Transfers Only</SelectItem>
            </SelectContent>
          </Select>

          {/* Category */}
          <Select
            value={categoryId}
            onValueChange={(val) => {
              const next = val ?? "all";
              setCategoryId(next);
              applyFilters({ categoryId: next });
            }}
          >
            <SelectTrigger className="h-8 w-44 text-xs">
              <SelectValue>
                {categoryId === "all"
                  ? "All Categories"
                  : selectedCategoryObj?.name || "All Categories"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {data.categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name} ({cat.type})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Flow Direction */}
          <Select
            value={flowType}
            onValueChange={(val) => {
              const next = (val ?? "all") as CashFlowFilters["flowType"];
              setFlowType(next);
              applyFilters({ flowType: next });
            }}
          >
            <SelectTrigger className="h-8 w-36 text-xs">
              <SelectValue>
                {flowType === "all"
                  ? "Inflow & Outflow"
                  : flowType === "inflow"
                    ? "Inflows Only"
                    : "Outflows Only"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Inflow &amp; Outflow</SelectItem>
              <SelectItem value="inflow">Inflows Only</SelectItem>
              <SelectItem value="outflow">Outflows Only</SelectItem>
            </SelectContent>
          </Select>

          {isLoading && (
            <span className="inline-flex items-center gap-1.5 text-xs text-primary">
              <Loader2 className="size-3.5 animate-spin" />
              Updating...
            </span>
          )}
        </div>

        {/* Custom Dates + Search + Amount Range Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          {preset === "custom" && (
            <>
              <Input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-8 w-36 text-xs"
                aria-label="Start date"
              />
              <Input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-8 w-36 text-xs"
                aria-label="End date"
              />
            </>
          )}

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search description or merchant..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyFilters();
              }}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <Input
            placeholder="Min ₹"
            value={minAmount}
            onChange={(e) => setMinAmount(e.target.value)}
            className="h-8 w-24 text-xs"
          />
          <Input
            placeholder="Max ₹"
            value={maxAmount}
            onChange={(e) => setMaxAmount(e.target.value)}
            className="h-8 w-24 text-xs"
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => applyFilters()}
            className="h-8 text-xs"
          >
            Apply Filters
          </Button>

          <span className="ml-auto font-mono text-[11px] text-muted-foreground">
            {data.filters.startDate} → {data.filters.endDate}
          </span>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          {errorMsg}
        </div>
      )}

      {/* 10-Section Navigation Bar */}
      <nav
        aria-label="Cash Flow Analytics sections"
        className="glass-card flex flex-wrap items-center gap-1.5 rounded-2xl p-2 print:hidden"
      >
        {SECTIONS.map((sec) => {
          const Icon = sec.icon;
          const active = activeSection === sec.key;
          return (
            <button
              key={sec.key}
              type="button"
              onClick={() => setActiveSection(sec.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-primary/35 bg-primary/15 text-foreground shadow-2xs"
                  : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <Icon
                className={cn(
                  "size-3.5",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              />
              <span>{sec.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Section Content */}
      {activeSection === "overview" && (
        <CashFlowOverview
          metrics={data.metrics}
          comparisons={data.comparisons}
          onDrillDown={({ title, subtitle, cashFlowClass, direction }) =>
            openDrilldown(title, subtitle, (ev) => {
              if (ev.cashFlowClass === "transfer" && !ev.isBoundaryTransfer) {
                return false;
              }
              if (cashFlowClass && ev.cashFlowClass !== cashFlowClass) {
                return false;
              }
              if (direction && ev.direction !== direction) return false;
              return true;
            })
          }
        />
      )}

      {activeSection === "income" && (
        <CashFlowIncome
          income={data.incomeAnalysis}
          incomeCategories={data.incomeCategories}
          onDrillDownSource={(sourceKey, label) =>
            openDrilldown(
              `Income Source: ${label}`,
              `${data.filters.startDate} to ${data.filters.endDate}`,
              (ev) =>
                ev.cashFlowClass === "operating" &&
                ev.direction === "inflow" &&
                ev.eventSource === sourceKey
            )
          }
          onDrillDownCategory={(cid, cname) =>
            openDrilldown(
              `Income Category: ${cname}`,
              `${data.filters.startDate} to ${data.filters.endDate}`,
              (ev) =>
                ev.cashFlowClass === "operating" &&
                ev.direction === "inflow" &&
                (ev.categoryId ?? "uncategorized") === cid
            )
          }
        />
      )}

      {activeSection === "expenses" && (
        <CashFlowExpenses
          expenseAnalysis={data.expenseAnalysis}
          expenseCategories={data.expenseCategories}
          onDrillDownCategory={(cid, cname) =>
            openDrilldown(
              `Expense Category: ${cname}`,
              `${data.filters.startDate} to ${data.filters.endDate}`,
              (ev) =>
                ev.cashFlowClass === "operating" &&
                ev.direction === "outflow" &&
                (ev.categoryId ?? "uncategorized") === cid
            )
          }
        />
      )}

      {activeSection === "trends" && (
        <CashFlowTrends
          trends={data.monthlyTrends}
          onSelectMonth={(periodMonth, label) =>
            openDrilldown(
              `Cash Flows: ${label}`,
              `All operating and financing movements in ${label}`,
              (ev) => ev.periodMonth === periodMonth
            )
          }
        />
      )}

      {activeSection === "categories" && (
        <CashFlowCategories
          incomeCategories={data.incomeCategories}
          expenseCategories={data.expenseCategories}
          onDrillDownCategory={(cid, cname, type) =>
            openDrilldown(
              `${type === "income" ? "Income" : "Expense"} Category: ${cname}`,
              `${data.filters.startDate} to ${data.filters.endDate}`,
              (ev) =>
                ev.cashFlowClass === "operating" &&
                ev.direction === (type === "income" ? "inflow" : "outflow") &&
                (ev.categoryId ?? "uncategorized") === cid
            )
          }
        />
      )}

      {activeSection === "accounts" && (
        <CashFlowAccounts
          accountSummaries={data.accountSummaries}
          onDrillDownAccount={(accId, accName) =>
            openDrilldown(
              `Account Movements: ${accName}`,
              `Operating, financing, and transfer movements for ${accName}`,
              (ev) =>
                ev.accountId === accId || ev.counterpartyAccountId === accId
            )
          }
        />
      )}

      {activeSection === "commitments" && (
        <CashFlowCommitments commitments={data.recurringCommitments} />
      )}

      {activeSection === "savings" && (
        <CashFlowSavings savings={data.savingsAnalysis} />
      )}

      {activeSection === "comparisons" && (
        <CashFlowComparisons
          summary={data.historicalComparison}
          comparisons={data.comparisons}
        />
      )}

      {activeSection === "statement" && (
        <CashFlowStatement statement={data.statement} />
      )}

      {/* Transaction Drill-down Drawer */}
      <TransactionDrilldownSheet
        open={drilldown.open}
        onOpenChange={(open) => setDrilldown((prev) => ({ ...prev, open }))}
        title={drilldown.title}
        subtitle={drilldown.subtitle}
        events={drilldown.events}
      />
    </div>
  );
}
