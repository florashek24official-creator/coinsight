import { Suspense } from "react";
import type { Metadata } from "next";
import { getAuthClaims } from "@/lib/auth/session";
import {
  buildPublicMetadata,
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
} from "@/lib/seo/metadata";
import { buildHomeStructuredData } from "@/lib/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { FinancialOverview } from "@/components/landing/financial-overview";
import { Features } from "@/components/landing/features";
import { HowItWorks } from "@/components/landing/how-it-works";
import { FaqSection } from "@/components/landing/faq";
import { Footer } from "@/components/landing/footer";

export const metadata: Metadata = buildPublicMetadata({
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  path: "/",
  keywords: [
    "personal finance manager",
    "personal finance management app",
    "expense tracker",
    "budget management app",
    "money management tool",
    "income and expense tracker",
    "monthly budget planner",
    "savings goal tracker",
    "personal cash flow tracker",
    "AI personal finance assistant",
  ],
});

async function LandingDynamic() {
  const claims = await getAuthClaims();
  const isAuthenticated = Boolean(
    claims && typeof claims.sub === "string" && claims.sub.length > 0
  );

  return (
    <>
      <Navbar isAuthenticated={isAuthenticated} />
      <main id="main-content" className="flex-1">
        <Hero isAuthenticated={isAuthenticated} />
        <FinancialOverview />
        <Features />
        <HowItWorks />
        <FaqSection isAuthenticated={isAuthenticated} />
      </main>
      <Footer />
    </>
  );
}

function LandingStaticFallback() {
  return (
    <>
      <Navbar isAuthenticated={false} />
      <main id="main-content" className="flex-1">
        <Hero isAuthenticated={false} />
        <FinancialOverview />
        <Features />
        <HowItWorks />
        <FaqSection isAuthenticated={false} />
      </main>
      <Footer />
    </>
  );
}

export default function LandingPage() {
  return (
    <div className="fintech-ambient relative min-h-screen flex flex-col bg-background text-foreground scroll-smooth">
      <JsonLd data={buildHomeStructuredData()} />

      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md focus:outline-none"
      >
        Skip to main content
      </a>

      <Suspense fallback={<LandingStaticFallback />}>
        <LandingDynamic />
      </Suspense>
    </div>
  );
}
