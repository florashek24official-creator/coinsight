"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { CoinsightLogo } from "@/components/brand/coinsight-logo";

function emptySubscribe() {
  return () => {};
}

function getClientYear() {
  return new Date().getFullYear();
}

function getServerYear() {
  return 2026;
}

const FEATURE_LINKS = [
  { href: "/features/expense-tracking", label: "Expense Tracking" },
  { href: "/features/budget-management", label: "Budget Management" },
  { href: "/features/savings-goals", label: "Savings Goals" },
  { href: "/features/cash-flow-analytics", label: "Cash Flow Analytics" },
  { href: "/features/ai-finance-assistant", label: "AI Finance Assistant" },
];

export function Footer() {
  const currentYear = useSyncExternalStore(emptySubscribe, getClientYear, getServerYear);

  return (
    <footer className="border-t border-border bg-background py-12 text-sm text-muted-foreground">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Logo & Description */}
          <div className="flex flex-col items-start gap-2 lg:col-span-2">
            <Link
              href="/"
              className="inline-flex items-center text-foreground transition-opacity hover:opacity-90"
              aria-label="Coinsight Home"
            >
              <CoinsightLogo size="sm" />
            </Link>
            <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
              Personal finance management, expense tracking, budgeting, and cash flow clarity built for India.
            </p>
          </div>

          {/* Product Guides */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Capabilities
            </p>
            <ul className="mt-3 space-y-2 text-xs">
              {FEATURE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Workspace */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Workspace
            </p>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link
                  href="/register"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Create Free Account
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Sign In
                </Link>
              </li>
              <li>
                <Link
                  href="/#faq"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Frequently Asked Questions
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Copyright notice */}
        <div className="mt-8 border-t border-border/40 pt-6 text-center text-xs text-muted-foreground/80">
          <p>© {currentYear} Coinsight. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
