import { Suspense } from "react";
import type { Metadata } from "next";
import { PRIVATE_ROBOTS } from "@/lib/seo/metadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, HandCoins } from "lucide-react";

import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { resolveAvatarUrl } from "@/lib/onboarding/avatar-utils";
import { getLoanByIdAction } from "@/lib/loans/actions";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { LoanDetailView } from "@/components/loans/loan-detail-view";
import { Skeleton } from "@/components/ui/skeleton";
import type { AccountBalance } from "@/src/types/database.types";

export const metadata: Metadata = {
  title: "Loan Details",
  description: "View loan repayment history, principal, and interest summary in Coinsight.",
  robots: PRIVATE_ROBOTS,
};

interface LoanDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: LoanDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const res = await getLoanByIdAction(id);
  if (!res.success || !res.data) {
    return { title: "Loan Details | Coinsight" };
  }
  return {
    title: `${res.data.loan.contact_name} (${res.data.loan.type}) | Coinsight Loans`,
    description: `Loan agreement with ${res.data.loan.contact_name}. Status: ${res.data.loan.status}.`,
  };
}

function LoanDetailLoadingSkeleton() {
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
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    </div>
  );
}

async function LoanDetailContent({ params }: LoanDetailPageProps) {
  const { id } = await params;
  const user = await requireAuth();
  const supabase = await createClient();

  const [{ data: profile }, loanRes, accountsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle(),
    getLoanByIdAction(id),
    supabase
      .from("account_balances")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("account_name", { ascending: true }),
  ]);

  if (!loanRes.success || !loanRes.data) {
    notFound();
  }

  const resolvedAvatarUrl = await resolveAvatarUrl(profile?.avatar_url);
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
          aria-label="Loan details breadcrumb"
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
          <Link
            href="/loans"
            className="transition-colors hover:text-foreground"
          >
            Loans & Debts
          </Link>
          <ChevronRight
            className="size-3.5 text-muted-foreground/60"
            aria-hidden="true"
          />
          <span className="flex items-center gap-1 font-semibold text-foreground">
            <HandCoins className="size-3 text-primary" aria-hidden="true" />
            {loanRes.data.loan.contact_name}
          </span>
        </nav>

        <LoanDetailView
          loan={loanRes.data.loan}
          disbursements={loanRes.data.disbursements}
          repayments={loanRes.data.repayments}
          movements={loanRes.data.movements}
          interestMetrics={loanRes.data.interestMetrics}
          accounts={accounts}
        />
      </main>
    </div>
  );
}

export default function LoanDetailPage({ params }: LoanDetailPageProps) {
  return (
    <div className="flex min-h-screen bg-background">
      <DashboardSidebar />
      <Suspense fallback={<LoanDetailLoadingSkeleton />}>
        <LoanDetailContent params={params} />
      </Suspense>
    </div>
  );
}
