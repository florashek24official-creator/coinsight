import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  HelpCircle,
  PiggyBank,
  Wallet,
} from "lucide-react";
import {
  formatPaiseToRupees,
  formatSqlNumericToRupees,
} from "@/lib/finance/money";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { DashboardMetrics } from "@/lib/dashboard/actions";

interface OverviewCardsProps {
  metrics: DashboardMetrics;
}

export function OverviewCards({ metrics }: OverviewCardsProps) {
  const isPositiveCashFlow = metrics.netCashFlow >= 0;
  const assetsNum = Math.max(0, Number(metrics.totalAssets) || 0);
  const liabilitiesNum = Math.max(0, Number(metrics.totalLiabilities) || 0);
  const totalGross = assetsNum + liabilitiesNum;
  const assetsPct = totalGross > 0 ? Math.round((assetsNum / totalGross) * 100) : 100;

  const spendRatio =
    metrics.monthlyIncome > 0
      ? Math.min(100, Math.round((metrics.monthlyExpenses / metrics.monthlyIncome) * 100))
      : metrics.monthlyExpenses > 0
        ? 100
        : 0;

  const cardItems = [
    {
      id: "balance",
      label: "Your Net Worth",
      amount: formatSqlNumericToRupees(metrics.totalNetBalance),
      note: `Assets ${formatSqlNumericToRupees(metrics.totalAssets)} • Debt ${formatSqlNumericToRupees(metrics.totalLiabilities)}`,
      tooltip:
        "Total value across your active accounts and loans (Assets minus Liabilities).",
      icon: Wallet,
      href: "/accounts",
      iconClass: "border-primary/25 bg-primary/10 text-primary",
      amountClass: "text-foreground",
      barPct: assetsPct,
      barClass: "bg-primary",
      featured: true,
    },
    {
      id: "income",
      label: `Earned in ${metrics.currentMonthName}`,
      amount: `+${formatPaiseToRupees(metrics.monthlyIncome)}`,
      note: "Salary, freelance & other deposits",
      tooltip:
        "Money received into your accounts this month. Internal transfers between your own accounts are excluded.",
      icon: ArrowUpRight,
      href: "/cash-flow",
      iconClass: "border-emerald-500/25 bg-emerald-500/10 text-emerald-500",
      amountClass: "text-emerald-600 dark:text-emerald-400",
      barPct: metrics.monthlyIncome > 0 ? 100 : 0,
      barClass: "bg-emerald-500",
      featured: false,
    },
    {
      id: "expenses",
      label: `Spent in ${metrics.currentMonthName}`,
      amount: `-${formatPaiseToRupees(metrics.monthlyExpenses)}`,
      note:
        metrics.monthlyIncome > 0
          ? `${spendRatio}% of monthly income spent`
          : "Purchases, bills & subscriptions",
      tooltip:
        "Total expenses recorded this month across your accounts, excluding internal transfers.",
      icon: ArrowDownRight,
      href: "/transactions",
      iconClass: "border-rose-500/25 bg-rose-500/10 text-rose-500",
      amountClass: "text-foreground",
      barPct: spendRatio,
      barClass: spendRatio > 85 ? "bg-rose-500" : "bg-amber-500",
      featured: false,
    },
    {
      id: "cashflow",
      label: "Monthly Leftover",
      amount: `${isPositiveCashFlow ? "+" : "-"}${formatPaiseToRupees(Math.abs(metrics.netCashFlow))}`,
      note: `${metrics.savingsRate}% of income retained`,
      tooltip:
        "Earned this month minus spent this month. Positive means you spent less than you earned.",
      icon: PiggyBank,
      href: "/cash-flow",
      iconClass: isPositiveCashFlow
        ? "border-teal-500/25 bg-teal-500/10 text-teal-500"
        : "border-rose-500/25 bg-rose-500/10 text-rose-500",
      amountClass: isPositiveCashFlow
        ? "text-teal-600 dark:text-teal-400"
        : "text-rose-500",
      barPct: Math.min(100, Math.max(0, metrics.savingsRate)),
      barClass: isPositiveCashFlow ? "bg-teal-500" : "bg-rose-500",
      featured: false,
    },
  ];

  return (
    <section
      aria-label="Financial overview metrics"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cardItems.map((metric) => {
        const Icon = metric.icon;

        return (
          <div
            key={metric.id}
            className={cn(
              "glass-card group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 transition-all hover:border-primary/35 hover:shadow-md",
              metric.featured && "border-primary/25 bg-primary/[0.03]"
            )}
          >
            {metric.featured && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary/60 via-teal-400/50 to-transparent"
              />
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  {metric.label}
                </span>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        aria-label={`Explain ${metric.label}`}
                        className="text-muted-foreground/70 transition-colors hover:text-foreground"
                      />
                    }
                  >
                    <HelpCircle className="size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs text-xs">
                    {metric.tooltip}
                  </TooltipContent>
                </Tooltip>
              </div>
              <Link
                href={metric.href}
                aria-label={`Open ${metric.label}`}
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-xl border transition-transform group-hover:scale-105",
                  metric.iconClass
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-3 space-y-2.5">
              <p
                className={cn(
                  "font-mono text-2xl font-bold tracking-tight tabular-nums",
                  metric.amountClass
                )}
              >
                {metric.amount}
              </p>

              <div className="space-y-1.5">
                <div className="h-1 w-full overflow-hidden rounded-full bg-muted/60">
                  <div
                    className={cn("h-full rounded-full transition-all duration-300", metric.barClass)}
                    style={{ width: `${metric.barPct}%` }}
                  />
                </div>
                <p className="truncate text-[11px] text-muted-foreground">
                  {metric.note}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
