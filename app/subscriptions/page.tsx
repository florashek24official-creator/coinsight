import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarSync, ChevronRight } from "lucide-react";
import { requireAuth } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { resolveAvatarUrl } from "@/lib/onboarding/avatar-utils";
import { getSubscriptionsData } from "@/lib/subscriptions/actions";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { SubscriptionsView } from "@/components/subscriptions/subscriptions-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Subscriptions | Coinsight",
  description:
    "Track recurring subscriptions, monitor upcoming renewal dates, calculate normalized monthly and annual commitments, and link payments to your expense ledger.",
};

function SubscriptionsLoadingSkeleton() {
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

async function SubscriptionsContent() {
  const user = await requireAuth();
  const supabase = await createClient();

  const [{ data: profile }, subscriptionsData] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle(),
    getSubscriptionsData(),
  ]);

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
        {/* Navigation Breadcrumb */}
        <nav
          aria-label="Subscriptions breadcrumb"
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
            <CalendarSync className="size-3 text-primary" aria-hidden="true" />
            Subscriptions
          </span>
        </nav>

        {/* Page Heading */}
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Subscriptions
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Track recurring memberships and bills, monitor upcoming payment reminders, calculate normalized monthly and annual commitments, and link verified expense payments.
          </p>
        </div>

        {/* Main Interactive View */}
        <SubscriptionsView initialData={subscriptionsData} />
      </main>
    </div>
  );
}

export default function SubscriptionsPage() {
  return (
    <div className="fintech-ambient flex min-h-svh bg-background text-foreground">
      <DashboardSidebar />
      <Suspense fallback={<SubscriptionsLoadingSkeleton />}>
        <SubscriptionsContent />
      </Suspense>
    </div>
  );
}
