import { Suspense } from "react";
import type { Metadata } from "next";
import { PRIVATE_ROBOTS } from "@/lib/seo/metadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, PiggyBank } from "lucide-react";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { resolveAvatarUrl } from "@/lib/onboarding/avatar-utils";
import { getSavingsGoalById } from "@/lib/savings-goals/actions";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { SavingsGoalDetailView } from "@/components/savings-goals/savings-goal-detail-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Savings Goal Details",
  description:
    "Inspect savings goal progress, completion projections, and auditable contribution and withdrawal history.",
  robots: PRIVATE_ROBOTS,
};

function SavingsGoalDetailSkeleton() {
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
        <Skeleton className="h-5 w-48 rounded-md" />
        <Skeleton className="h-44 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    </div>
  );
}

interface SavingsGoalDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function SavingsGoalDetailContent({
  params,
  searchParams,
}: SavingsGoalDetailPageProps) {
  const user = await requireAuth();
  const supabase = await createClient();
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;

  const pageParam =
    typeof resolvedSearchParams.page === "string"
      ? Number.parseInt(resolvedSearchParams.page, 10)
      : 1;
  const requestedPage = Number.isNaN(pageParam) ? 1 : Math.max(1, pageParam);

  const typeParam = resolvedSearchParams.type;
  const entryTypeFilter =
    typeParam === "contribution" || typeParam === "withdrawal"
      ? typeParam
      : "all";

  const [{ data: profile }, detailData] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle(),
    getSavingsGoalById(resolvedParams.id, {
      page: requestedPage,
      entryType: entryTypeFilter,
    }),
  ]);

  if (!detailData) {
    notFound();
  }

  const resolvedAvatarUrl = await resolveAvatarUrl(profile?.avatar_url);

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
        {/* Breadcrumb */}
        <nav
          aria-label="Savings goal detail breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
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
            href="/savings-goals"
            className="flex items-center gap-1 transition-colors hover:text-foreground"
          >
            <PiggyBank className="size-3 text-primary" aria-hidden="true" />
            Savings Goals
          </Link>
          <ChevronRight
            className="size-3.5 text-muted-foreground/60"
            aria-hidden="true"
          />
          <span className="truncate font-semibold text-foreground">
            {detailData.goal.name}
          </span>
        </nav>

        <SavingsGoalDetailView initialData={detailData} />
      </main>
    </div>
  );
}

export default function SavingsGoalDetailPage({
  params,
  searchParams,
}: SavingsGoalDetailPageProps) {
  return (
    <div className="fintech-ambient flex min-h-svh bg-background text-foreground">
      <Suspense
        fallback={
          <>
            <aside
              aria-hidden="true"
              className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar lg:block"
            />
            <SavingsGoalDetailSkeleton />
          </>
        }
      >
        <DashboardSidebar />
        <SavingsGoalDetailContent
          params={params}
          searchParams={searchParams}
        />
      </Suspense>
    </div>
  );
}
