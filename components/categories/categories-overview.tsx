"use client";

import type { CategoriesOverviewMetrics } from "@/lib/categories/actions";

interface CategoriesOverviewProps {
  overview: CategoriesOverviewMetrics;
}

export function CategoriesOverview({ overview }: CategoriesOverviewProps) {
  const cards = [
    {
      id: "total-active",
      label: "Active Categories",
      value: overview.totalActive,
      className: "text-foreground",
    },
    {
      id: "active-expense",
      label: "Expense",
      value: overview.activeExpense,
      className: "text-rose-600 dark:text-rose-400",
    },
    {
      id: "active-income",
      label: "Income",
      value: overview.activeIncome,
      className: "text-emerald-600 dark:text-emerald-400",
    },
    {
      id: "archived",
      label: "Archived",
      value: overview.archivedCount,
      className: "text-muted-foreground",
    },
  ];

  return (
    <section
      aria-label="Categories overview metrics"
      className="grid grid-cols-2 gap-4 lg:grid-cols-4"
    >
      {cards.map((card) => (
        <div key={card.id} className="glass-card rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-muted-foreground">
            {card.label}
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums ${card.className}`}
          >
            {card.value}
          </p>
        </div>
      ))}
    </section>
  );
}
