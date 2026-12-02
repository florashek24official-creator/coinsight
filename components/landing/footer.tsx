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

export function Footer() {
  const currentYear = useSyncExternalStore(emptySubscribe, getClientYear, getServerYear);

  return (
    <footer className="border-t border-border bg-background py-12 text-sm text-muted-foreground">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
          {/* Logo & Description */}
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <Link
              href="/"
              className="inline-flex items-center text-foreground transition-opacity hover:opacity-90"
              aria-label="Coinsight Home"
            >
              <CoinsightLogo size="sm" />
            </Link>
            <p className="text-xs text-muted-foreground text-center sm:text-left">
              Personal finance intelligence and cash flow clarity for India.
            </p>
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
