"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Briefcase,
  CalendarSync,
  CreditCard,
  Landmark,
  PieChart,
  PiggyBank,
  Plus,
  Search,
  Settings,
  Sparkles,
  Tags,
  User,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface QuickLauncherAction {
  id: string;
  group: "Create & Record" | "Navigate";
  label: string;
  description: string;
  keywords: string;
  href: string;
  icon: typeof Plus;
}

const LAUNCHER_ACTIONS: QuickLauncherAction[] = [
  {
    id: "add-expense",
    group: "Create & Record",
    label: "Add Expense",
    description: "Record money you spent from a bank, card, or cash",
    keywords: "spend spent purchase bill payment expense",
    href: "/transactions?action=add-expense",
    icon: ArrowUpRight,
  },
  {
    id: "add-income",
    group: "Create & Record",
    label: "Add Income",
    description: "Record salary, freelance, refund, or other money received",
    keywords: "earn earned salary deposit income received",
    href: "/transactions?action=add-income",
    icon: ArrowDownLeft,
  },
  {
    id: "transfer-money",
    group: "Create & Record",
    label: "Transfer Money",
    description: "Move funds between your own accounts or pay a credit card",
    keywords: "transfer move between accounts credit card bill",
    href: "/transactions?action=transfer",
    icon: ArrowLeftRight,
  },
  {
    id: "ai-entry",
    group: "Create & Record",
    label: "AI Quick Entry",
    description: "Type a sentence to extract one or more transactions",
    keywords: "ai natural language quick parse smart",
    href: "/transactions?action=ai",
    icon: Sparkles,
  },
  {
    id: "add-account",
    group: "Create & Record",
    label: "Add Account",
    description: "Connect a new bank account, cash wallet, or credit card",
    keywords: "bank wallet cash credit card account",
    href: "/accounts?action=add",
    icon: CreditCard,
  },
  {
    id: "create-budget",
    group: "Create & Record",
    label: "Create Budget",
    description: "Set a monthly spending limit for a category",
    keywords: "budget limit spending cap",
    href: "/budgets",
    icon: PieChart,
  },
  {
    id: "create-goal",
    group: "Create & Record",
    label: "Create Savings Goal",
    description: "Start saving toward a specific target",
    keywords: "savings goal target fund",
    href: "/savings-goals",
    icon: PiggyBank,
  },
  {
    id: "record-salary",
    group: "Create & Record",
    label: "Record Salary Payment",
    description: "Confirm monthly salary deposit or manage benefits",
    keywords: "salary paycheck employment epf bonus",
    href: "/employment",
    icon: Briefcase,
  },
  {
    id: "view-transactions",
    group: "Navigate",
    label: "View Transactions",
    description: "Search and filter all recorded income and expenses",
    keywords: "transactions history ledger list",
    href: "/transactions",
    icon: ArrowLeftRight,
  },
  {
    id: "view-cash-flow",
    group: "Navigate",
    label: "View Monthly Reports & Cash Flow",
    description: "See where money comes from, goes, and monthly statements",
    keywords: "reports analytics cash flow statement trends",
    href: "/cash-flow",
    icon: BarChart3,
  },
  {
    id: "view-upcoming",
    group: "Navigate",
    label: "View Upcoming Payments",
    description: "Check recurring subscriptions and renewal dates",
    keywords: "subscriptions recurring bills upcoming",
    href: "/subscriptions",
    icon: CalendarSync,
  },
  {
    id: "view-loans",
    group: "Navigate",
    label: "View Loans & Debts",
    description: "Track money you borrowed or lent",
    keywords: "loans debts borrowed lent",
    href: "/loans",
    icon: Landmark,
  },
  {
    id: "manage-categories",
    group: "Navigate",
    label: "Manage Categories",
    description: "Organize income and expense categories",
    keywords: "categories tags labels",
    href: "/categories",
    icon: Tags,
  },
  {
    id: "profile-settings",
    group: "Navigate",
    label: "Profile & Preferences",
    description: "Update your name, timezone, and account preferences",
    keywords: "profile settings preferences account",
    href: "/settings/profile",
    icon: User,
  },
];

interface GlobalCommandLauncherProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalCommandLauncher({
  open,
  onOpenChange,
}: GlobalCommandLauncherProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LAUNCHER_ACTIONS;
    return LAUNCHER_ACTIONS.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.keywords.toLowerCase().includes(q)
    );
  }, [query]);

  const clampedIndex = Math.min(
    selectedIndex,
    Math.max(0, filteredActions.length - 1)
  );

  const executeAction = (action: QuickLauncherAction) => {
    onOpenChange(false);
    setQuery("");
    setSelectedIndex(0);
    router.push(action.href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (filteredActions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredActions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex(
        (prev) => (prev - 1 + filteredActions.length) % filteredActions.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredActions[clampedIndex];
      if (target) executeAction(target);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setQuery("");
          setSelectedIndex(0);
        }
      }}
    >
      <DialogContent className="overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="sr-only">
          <DialogTitle>Quick Action Launcher</DialogTitle>
          <DialogDescription>
            Search for actions or jump to any Coinsight section.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center border-b border-border px-3.5 py-2.5">
          <Search className="mr-2.5 size-4 shrink-0 text-muted-foreground" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type an action or page (e.g. Add Expense, Transfer, Budget)..."
            className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
          />
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filteredActions.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No matching actions found. Try &ldquo;expense&rdquo;, &ldquo;budget&rdquo;, or &ldquo;account&rdquo;.
            </div>
          ) : (
            <div className="space-y-1">
              {filteredActions.map((action, idx) => {
                const Icon = action.icon;
                const isSelected = idx === clampedIndex;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => executeAction(action)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors",
                      isSelected
                        ? "bg-primary/12 text-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-lg border",
                          isSelected
                            ? "border-primary/30 bg-primary/15 text-primary"
                            : "border-border bg-card text-muted-foreground"
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-foreground">
                          {action.label}
                        </span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {action.description}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {action.group === "Create & Record" ? "Action" : "Page"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-3.5 py-2 text-[11px] text-muted-foreground">
          <span>
            <kbd className="rounded border border-border px-1 py-0.5 font-mono text-[10px]">↑↓</kbd> navigate ·{" "}
            <kbd className="rounded border border-border px-1 py-0.5 font-mono text-[10px]">Enter</kbd> select ·{" "}
            <kbd className="rounded border border-border px-1 py-0.5 font-mono text-[10px]">Esc</kbd> close
          </span>
          <span className="inline-flex items-center gap-1">
            <Settings className="size-3" />
            Quick Launcher
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
