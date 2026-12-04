import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import type { FeaturePageData } from "@/lib/seo/feature-pages";
import { buildBreadcrumbStructuredData } from "@/lib/seo/structured-data";
import { SITE_NAME, SITE_URL } from "@/lib/seo/metadata";
import { JsonLd } from "@/components/seo/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";

export function FeaturePageShell({ data }: { data: FeaturePageData }) {
  const structuredData = [
    buildBreadcrumbStructuredData([
      { name: "Home", path: "/" },
      { name: data.title, path: data.path },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: data.metaTitle,
      description: data.metaDescription,
      url: `${SITE_URL}${data.path}`,
      isPartOf: {
        "@type": "WebSite",
        name: SITE_NAME,
        url: SITE_URL,
      },
    },
  ];

  return (
    <div className="fintech-ambient relative flex min-h-screen flex-col bg-background text-foreground">
      <JsonLd data={structuredData} />
      <Navbar isAuthenticated={false} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to Coinsight Home</span>
          </Link>
        </nav>

        <header className="max-w-3xl">
          <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            {data.badge}
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
            {data.h1}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
            {data.intro}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            {data.whoItIsFor}
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <span>Get Started Free</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card/60 px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-card"
            >
              <span>Sign In</span>
            </Link>
          </div>
        </header>

        <div className="mt-14 grid gap-8 md:grid-cols-2">
          {data.sections.map((section) => (
            <section
              key={section.heading}
              className="rounded-2xl border border-border/70 bg-card/50 p-6"
            >
              <h2 className="text-xl font-semibold text-foreground">
                {section.heading}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                {section.body}
              </p>
              <ul className="mt-4 space-y-2.5">
                {section.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2.5 text-sm text-foreground/90"
                  >
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-brand-secondary"
                      aria-hidden="true"
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section
          aria-labelledby="related-features-heading"
          className="mt-14 border-t border-border/60 pt-10"
        >
          <h2
            id="related-features-heading"
            className="text-lg font-semibold text-foreground"
          >
            Explore related Coinsight capabilities
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {data.related.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group rounded-2xl border border-border/70 bg-card/40 p-5 transition-colors hover:border-primary/40 hover:bg-card/80"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-foreground group-hover:text-primary">
                    {item.label}
                  </span>
                  <ArrowRight
                    className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {item.summary}
                </p>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
