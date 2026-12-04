import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, HandCoins } from "lucide-react";

import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { resolveAvatarUrl } from "@/lib/onboarding/avatar-utils";
import {
  getLoanContactsAction,
  getLoansAction,
  getLoansOverviewMetricsAction,
} from "@/lib/loans/actions";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { LoansOverviewCards } from "@/components/loans/loans-overview-cards";
import { LoansTable } from "@/components/loans/loans-table";
import { LoanFormDialog } from "@/components/loans/loan-form-dialog";
import { LoanContactDialog } from "@/components/loans/loan-contact-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { AccountBalance } from "@/src/types/database.types";

export const metadata: Metadata = {
  title: "Loans & Debts | Coinsight",
  description:
    "Manage money lent, money borrowed, repayments, and interest cash flow with double-entry integrity.",
};

function LoansLoadingSkeleton() {
  return (
    <div className="flex min-w-0 flex-1 flex-col" aria-hidden="true">
      <div className="flex h-16 items-center justify-between border-b border-border px-6">
        <Skeleton className="h-5 w-40" />
        <div className="flex items-center gap-3">
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className="h-8 w-36 rounded-lg" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="space-y-2">
          <Skeleton className="h-5 w-32 rounded-md" />
          <Skeleton className="h-8 w-64 rounded-lg" />
          <Skeleton className="h-4 w-96 rounded-md" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    </div>
  );
}

async function LoansContent() {
  const user = await requireAuth();
  const supabase = await createClient();

  // Parallel data fetching
  const [{ data: profile }, loansRes, metricsRes, contactsRes, accountsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle(),
    getLoansAction(),
    getLoansOverviewMetricsAction(),
    getLoanContactsAction(),
    supabase
      .from("account_balances")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("account_name", { ascending: true }),
  ]);

  const resolvedAvatarUrl = await resolveAvatarUrl(profile?.avatar_url);

  const loans = loansRes.success && loansRes.data ? loansRes.data : [];
  const metrics =
    metricsRes.success && metricsRes.data
      ? metricsRes.data
      : {
          totalLentPaise: BigInt(0),
          totalBorrowedPaise: BigInt(0),
          outstandingLentPaise: BigInt(0),
          outstandingBorrowedPaise: BigInt(0),
          totalInterestReceivedPaise: BigInt(0),
          totalInterestPaidPaise: BigInt(0),
          activeLoansCount: 0,
          overdueLoansCount: 0,
          settledLoansCount: 0,
        };
  const contacts = contactsRes.success && contactsRes.data ? contactsRes.data : [];
  const accounts = (accountsRes.data || []) as AccountBalance[];

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <DashboardHeader
        userEmail={user.email}
        userId={user.id}
        userRole={user.role}
        userName={profile?.full_name}
        userAvatarUrl={resolvedAvatarUrl}
        onboardingCompleted={profile?.onboarding_completed}
      />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Navigation Breadcrumb */}
        <nav
          aria-label="Loans breadcrumb"
          className="flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Link
            href="/dashboard"
            className="transition-colors hover:text-foreground"
          >
            Workspace
          </Link>
          <ChevronRight
            className="size-3.5 text-muted-foreground/60"
            aria-hidden="true"
          />
          <span className="flex items-center gap-1 font-semibold text-foreground">
            <HandCoins className="size-3 text-primary" aria-hidden="true" />
            Loans & Debts
          </span>
        </nav>

        {/* Page Heading & Action Buttons */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Loans & Debts Management
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Track money lent (receivables) and money borrowed (liabilities) with strict double-entry balance attribution.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <LoanContactDialog />
            <LoanFormDialog contacts={contacts} accounts={accounts} />
          </div>
        </div>

        {/* Overview Metric Cards */}
        <LoansOverviewCards metrics={metrics} />

        {/* Loans Table */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            All Agreements
          </h2>
          <LoansTable loans={loans} accounts={accounts} />
        </div>
      </main>
    </div>
  );
}

export default function LoansPage() {
  return (
    <div className="flex min-h-screen bg-background">
      <DashboardSidebar />
      <Suspense fallback={<LoansLoadingSkeleton />}>
        <LoansContent />
      </Suspense>
    </div>
  );
}
