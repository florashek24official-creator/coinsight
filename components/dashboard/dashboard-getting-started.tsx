"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DashboardGettingStartedProps {
  hasAccounts: boolean;
  hasTransactions: boolean;
  hasBudgets: boolean;
}

const emptySubscribe = () => () => {};

export function DashboardGettingStarted({
  hasAccounts,
  hasTransactions,
  hasBudgets,
}: DashboardGettingStartedProps) {
  const [locallyDismissed, setLocallyDismissed] = useState(false);
  const storedDismissed = useSyncExternalStore(
    emptySubscribe,
    () => {
      try {
        return window.localStorage.getItem("coinsight:help:getting-started") === "dismissed";
      } catch {
        return false;
      }
    },
    () => true
  );

  const dismissed = locallyDismissed || storedDismissed;
  const allCoreDone = hasAccounts && hasTransactions && hasBudgets;
  if (dismissed || allCoreDone) return null;

  const steps = [
    {
      label: "1. Add your first account",
      detail: "Bank account, cash wallet, or credit card",
      done: hasAccounts,
      href: "/accounts?action=add",
    },
    {
      label: "2. Record an expense or income",
      detail: "Track your first transaction manually or with AI",
      done: hasTransactions,
      href: "/transactions?action=add-expense",
    },
    {
      label: "3. Set a monthly budget (optional)",
      detail: "Keep spending in check for a category",
      done: hasBudgets,
      href: "/budgets",
    },
  ];

  const handleDismiss = () => {
    setLocallyDismissed(true);
    try {
      window.localStorage.setItem("coinsight:help:getting-started", "dismissed");
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <section
      aria-label="Getting started checklist"
      className="rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Get started with Coinsight
            </h2>
            <p className="text-xs text-muted-foreground">
              Complete these quick steps to see your live spending and balances.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss getting started checklist"
          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {steps.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className={cn(
              "flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs transition-colors",
              s.done
                ? "border-emerald-500/25 bg-emerald-500/8 text-foreground"
                : "border-border/70 bg-card/70 hover:border-primary/40"
            )}
          >
            <div className="flex items-start gap-2.5">
              {s.done ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              ) : (
                <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <div>
                <span className={cn("block font-semibold", s.done && "line-through opacity-75")}>
                  {s.label}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {s.detail}
                </span>
              </div>
            </div>
            {!s.done && <ArrowRight className="size-3.5 shrink-0 text-primary" />}
          </Link>
        ))}
      </div>
    </section>
  );
}
