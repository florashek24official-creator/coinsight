import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ChevronRight } from "lucide-react";

import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { resolveAvatarUrl } from "@/lib/onboarding/avatar-utils";
import { getCashFlowAnalyticsData } from "@/lib/cash-flow/actions";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { CashFlowView } from "@/components/cash-flow/cash-flow-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Cash Flow Analytics | Coinsight",
  description:
    "Reconciled operating and financing cash flow analytics, category breakdowns, account movements, recurring commitments, savings analysis, and formal cash flow statements.",
};

function CashFlowLoadingSkeleton() {
  return (
    <div className="flex min-w-0 flex-1 flex-col" aria-hidden="true">
      <div className="flex h-16 items-center justify-between border-b border-border px-6">
        <Skeleton className="h-5 w-48" />
        <div className="flex items-center gap-3">
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className="h-8 w-36 rounded-lg" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="space-y-2">
          <Skeleton className="h-5 w-36 rounded-md" />
          <Skeleton className="h-8 w-64 rounded-lg" />
          <Skeleton className="h-4 w-96 rounded-md" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Skeleton className="h-28 rounded-2xl" />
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

async function CashFlowContent() {
  const user = await requireAuth();
  const supabase = await createClient();

  const [{ data: profile }, initialData] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    getCashFlowAnalyticsData({ preset: "this_month" }),
  ]);

  const resolvedAvatarUrl = await resolveAvatarUrl(profile?.avatar_url);

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="print:hidden">
        <DashboardHeader
          userEmail={user.email}
          userId={user.id}
          userRole={user.role}
          userName={profile?.full_name}
          userAvatarUrl={resolvedAvatarUrl}
          onboardingCompleted={profile?.onboarding_completed}
        />
      </div>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <nav
          aria-label="Cash Flow breadcrumb"
          className="flex items-center gap-1.5 text-xs text-muted-foreground print:hidden"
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
            <BarChart3 className="size-3 text-primary" aria-hidden="true" />
            Cash Flow Analytics
          </span>
        </nav>

        <div className="space-y-1 print:hidden">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Cash Flow Analytics
          </h1>
          <p className="max-w-3xl text-xs text-muted-foreground sm:text-sm">
            Track reconciled operating and financing cash flows, opening-to-closing liquid balances, category drivers, savings retention, and formal cash flow statements.
          </p>
        </div>

        <CashFlowView initialData={initialData} />
      </main>
    </div>
  );
}

export default function CashFlowPage() {
  return (
    <div className="fintech-ambient flex min-h-svh bg-background text-foreground">
      <div className="print:hidden">
        <DashboardSidebar />
      </div>
      <Suspense fallback={<CashFlowLoadingSkeleton />}>
        <CashFlowContent />
      </Suspense>
    </div>
  );
}
