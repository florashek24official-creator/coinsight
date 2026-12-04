import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Briefcase } from "lucide-react";

import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { resolveAvatarUrl } from "@/lib/onboarding/avatar-utils";
import {
  getEmploymentDashboardMetricsAction,
  getEmploymentProfilesAction,
  getSalaryPeriodsAction,
  getSalaryBonusesAction,
  getEpfDashboardDataAction,
  type SalaryPaymentWithAccount,
} from "@/lib/employment/actions";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { EmploymentMainView } from "@/components/employment/employment-main-view";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  AccountBalance,
  SalaryPeriodSummary,
} from "@/src/types/database.types";

export const metadata: Metadata = {
  title: "Employment & Benefits | Coinsight",
  description:
    "Manage recurring salary generation, compensation structures, payday calendars, monthly overrides, EPF, and bonuses with financial integrity.",
};

function EmploymentLoadingSkeleton() {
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

async function EmploymentContent() {
  const user = await requireAuth();
  const supabase = await createClient();

  // Parallel data fetching across all employment subsystems
  const [
    { data: profile },
    metricsRes,
    profilesRes,
    periodsRes,
    bonusesRes,
    epfRes,
    paymentsRes,
    accountsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle(),
    getEmploymentDashboardMetricsAction(),
    getEmploymentProfilesAction(),
    getSalaryPeriodsAction(),
    getSalaryBonusesAction(),
    getEpfDashboardDataAction(),
    supabase
      .from("salary_payments")
      .select("*, accounts(name, currency)")
      .eq("user_id", user.id)
      .order("payment_date", { ascending: false }),
    supabase
      .from("account_balances")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("account_name", { ascending: true }),
  ]);

  const resolvedAvatarUrl = await resolveAvatarUrl(profile?.avatar_url);

  const metrics =
    metricsRes.success && metricsRes.data
      ? metricsRes.data
      : {
          currentMonthlyGrossPaise: BigInt(0),
          expectedMonthlyNetPaise: BigInt(0),
          totalSalaryReceivedYtdPaise: BigInt(0),
          outstandingSalaryPaise: BigInt(0),
          totalBonusReceivedYtdPaise: BigInt(0),
          employeeEpfContributionTotalPaise: BigInt(0),
          employerEpfContributionTotalPaise: BigInt(0),
          activeProfilesCount: 0,
        };

  const profiles = profilesRes.success && profilesRes.data ? profilesRes.data : [];
  const periods = (periodsRes.success && periodsRes.data ? periodsRes.data : []) as SalaryPeriodSummary[];
  const bonuses = bonusesRes.success && bonusesRes.data ? bonusesRes.data : [];
  const epfData = epfRes.success && epfRes.data ? epfRes.data : { accounts: [], contributions: [], withdrawals: [], interestList: [] };
  const payments = (paymentsRes.data || []) as unknown as SalaryPaymentWithAccount[];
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
          aria-label="Employment breadcrumb"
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
            <Briefcase className="size-3 text-primary" aria-hidden="true" />
            Employment & Benefits
          </span>
        </nav>

        {/* Page Heading */}
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Employment &amp; Compensation
          </h1>
          <p className="max-w-3xl text-xs text-muted-foreground sm:text-sm">
            Track your salary structure, confirm monthly payslip deposits, manage single-month adjustments, and monitor EPF retirement savings and bonuses in one place.
          </p>
        </div>

        {/* Main Tabbed Employment System */}
        <EmploymentMainView
          metrics={metrics}
          profiles={profiles}
          periods={periods}
          bonuses={bonuses}
          epfAccounts={epfData.accounts}
          epfContributions={epfData.contributions}
          epfWithdrawals={epfData.withdrawals}
          epfInterests={epfData.interestList}
          payments={payments}
          accounts={accounts}
        />
      </main>
    </div>
  );
}

export default function EmploymentPage() {
  return (
    <div className="fintech-ambient flex min-h-svh bg-background text-foreground">
      <DashboardSidebar />
      <Suspense fallback={<EmploymentLoadingSkeleton />}>
        <EmploymentContent />
      </Suspense>
    </div>
  );
}
