import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LANDING_FAQ_ITEMS } from "@/lib/seo/structured-data";

export function FaqSection({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-t border-border/50 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Frequently Asked Questions
          </p>
          <h2
            id="faq-heading"
            className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
          >
            Clear answers about Coinsight
          </h2>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            Everything you need to know about managing accounts, budgets, cash flow, and privacy.
          </p>
        </div>

        <dl className="mt-12 space-y-4">
          {LANDING_FAQ_ITEMS.map((item) => (
            <div
              key={item.question}
              className="rounded-2xl border border-border/70 bg-card/50 p-5 sm:p-6"
            >
              <dt className="text-base font-semibold text-foreground">
                {item.question}
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {item.answer}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-6 text-center sm:flex-row sm:text-left">
          <div>
            <h3 className="text-lg font-semibold text-foreground">
              Ready to organize your personal finances?
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Create your private Coinsight workspace and start tracking every rupee.
            </p>
          </div>
          <Link
            href={isAuthenticated ? "/dashboard" : "/register"}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <span>{isAuthenticated ? "Open Dashboard" : "Get Started Free"}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
