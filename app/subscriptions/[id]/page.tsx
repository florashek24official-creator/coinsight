import { Suspense } from "react";
import type { Metadata } from "next";
import { PRIVATE_ROBOTS } from "@/lib/seo/metadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarSync, ChevronRight } from "lucide-react";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { resolveAvatarUrl } from "@/lib/onboarding/avatar-utils";
import { getSubscriptionById } from "@/lib/subscriptions/actions";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { SubscriptionDetailView } from "@/components/subscriptions/subscription-detail-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Subscription Details",
  description:
    "Inspect recurring subscription schedule, normalized monthly and annual cost estimates, reminder window, and verified payment history.",
  robots: PRIVATE_ROBOTS,
};

function SubscriptionDetailSkeleton() {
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
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    </div>
  );
}

interface SubscriptionDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function SubscriptionDetailContent({
  params,
  searchParams,
}: SubscriptionDetailPageProps) {
  const user = await requireAuth();
  const supabase = await createClient();
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;

  const pageParam =
    typeof resolvedSearchParams.page === "string"
      ? Number.parseInt(resolvedSearchParams.page, 10)
      : 1;
  const requestedPage = Number.isNaN(pageParam) ? 1 : Math.max(1, pageParam);

  const [{ data: profile }, detailData] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle(),
    getSubscriptionById(resolvedParams.id, {
      page: requestedPage,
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
          aria-label="Subscription detail breadcrumb"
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
            href="/subscriptions"
            className="flex items-center gap-1 transition-colors hover:text-foreground"
          >
            <CalendarSync
              className="size-3 text-primary"
              aria-hidden="true"
            />
            Subscriptions
          </Link>
          <ChevronRight
            className="size-3.5 text-muted-foreground/60"
            aria-hidden="true"
          />
          <span className="truncate font-semibold text-foreground">
            {detailData.subscription.name}
          </span>
        </nav>

        <SubscriptionDetailView initialData={detailData} />
      </main>
    </div>
  );
}

export default function SubscriptionDetailPage({
  params,
  searchParams,
}: SubscriptionDetailPageProps) {
  return (
    <div className="fintech-ambient flex min-h-svh bg-background text-foreground">
      <Suspense
        fallback={
          <>
            <aside
              aria-hidden="true"
              className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar lg:block"
            />
            <SubscriptionDetailSkeleton />
          </>
        }
      >
        <DashboardSidebar />
        <SubscriptionDetailContent
          params={params}
          searchParams={searchParams}
        />
      </Suspense>
    </div>
  );
}
