import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  PieChart,
  Sparkles,
} from "lucide-react";

const QUICK_ACTIONS = [
  {
    label: "Add Expense",
    href: "/transactions?action=add-expense",
    icon: ArrowUpRight,
    accent: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20",
  },
  {
    label: "Add Income",
    href: "/transactions?action=add-income",
    icon: ArrowDownLeft,
    accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
  {
    label: "Transfer Money",
    href: "/transactions?action=transfer",
    icon: ArrowLeftRight,
    accent: "text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20",
  },
  {
    label: "Add Account",
    href: "/accounts?action=add",
    icon: CreditCard,
    accent: "text-primary bg-primary/10 border-primary/20",
  },
  {
    label: "Create Budget",
    href: "/budgets",
    icon: PieChart,
    accent: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
  },
  {
    label: "AI Quick Entry",
    href: "/transactions?action=ai",
    icon: Sparkles,
    accent: "text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/20",
  },
];

export function DashboardQuickActions() {
  return (
    <section aria-label="Quick actions" className="flex flex-wrap items-center gap-2">
      {QUICK_ACTIONS.map((action) => {
        const Icon = action.icon;
        return (
          <Link
            key={action.label}
            href={action.href}
            className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card/70 px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
          >
            <span
              className={`flex size-6 items-center justify-center rounded-lg border ${action.accent}`}
            >
              <Icon className="size-3.5" aria-hidden="true" />
            </span>
            <span>{action.label}</span>
          </Link>
        );
      })}
    </section>
  );
}
