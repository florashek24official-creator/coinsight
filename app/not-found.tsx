import Link from "next/link";
import { ArrowLeft, Compass, Home, LayoutDashboard } from "lucide-react";
import { CoinsightLogo } from "@/components/brand/coinsight-logo";

export default function NotFound() {
  return (
    <div className="fintech-ambient flex min-h-svh flex-col items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center rounded-lg transition-opacity hover:opacity-90"
          >
            <CoinsightLogo size="md" subtitle="Personal Finance" />
          </Link>
        </div>

        <div className="glass-card relative overflow-hidden rounded-2xl p-6 text-center sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-primary/60 to-transparent"
          />

          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
            <Compass className="size-6" aria-hidden="true" />
          </div>

          <p className="font-mono text-xs font-semibold tracking-widest text-primary uppercase">
            Error 404
          </p>
          <h1 className="mt-1.5 font-heading text-2xl font-bold tracking-tight text-foreground">
            Page not found
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            The page you&apos;re looking for doesn&apos;t exist or may have been moved.
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/dashboard"
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <LayoutDashboard className="size-4" aria-hidden="true" />
              <span>Go to Dashboard</span>
            </Link>
            <Link
              href="/"
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <Home className="size-4" aria-hidden="true" />
              <span>Home</span>
            </Link>
          </div>

          
        </div>

      </div>
    </div>
  );
}
