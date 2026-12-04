import assert from "node:assert/strict";
import test from "node:test";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import {
  buildPrivateMetadata,
  buildPublicMetadata,
  SITE_URL,
} from "../lib/seo/metadata";
import { buildHomeStructuredData } from "../lib/seo/structured-data";

test("sitemap includes only public HTTPS URLs and excludes private/auth routes", () => {
  const entries = sitemap();
  assert.equal(entries.length >= 6, true);

  const urls = entries.map((e) => e.url);
  assert.equal(urls.includes(SITE_URL), true);
  assert.equal(urls.includes(`${SITE_URL}/features/expense-tracking`), true);
  assert.equal(urls.includes(`${SITE_URL}/features/ai-finance-assistant`), true);

  const forbidden = [
    "/dashboard",
    "/accounts",
    "/transactions",
    "/budgets",
    "/savings-goals",
    "/subscriptions",
    "/loans",
    "/employment",
    "/cash-flow",
    "/categories",
    "/login",
    "/register",
    "/api",
  ];
  for (const url of urls) {
    assert.equal(url.startsWith("https://"), true);
    const pathname = new URL(url).pathname;
    for (const seg of forbidden) {
      assert.equal(pathname === seg || pathname.startsWith(`${seg}/`), false);
    }
  }
});

test("robots.txt allows public routes, disallows private/auth/API routes, and links sitemap", () => {
  const config = robots();
  assert.equal(config.sitemap, `${SITE_URL}/sitemap.xml`);
  const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
  assert.ok(rules);
  const disallowed = Array.isArray(rules.disallow) ? rules.disallow : [];
  assert.equal(disallowed.includes("/dashboard"), true);
  assert.equal(disallowed.includes("/transactions"), true);
  assert.equal(disallowed.includes("/api/"), true);
  assert.equal(disallowed.includes("/login"), true);
});

test("metadata helpers enforce indexable public vs noindex private directives", () => {
  const pub = buildPublicMetadata({
    title: "Test Public",
    description: "Public page description",
    path: "/features/expense-tracking",
  });
  assert.equal(pub.alternates?.canonical, "/features/expense-tracking");
  assert.deepEqual(
    typeof pub.robots === "object" && pub.robots !== null
      ? { index: pub.robots.index, follow: pub.robots.follow }
      : null,
    { index: true, follow: true }
  );

  const priv = buildPrivateMetadata("Dashboard", "Private dashboard");
  assert.deepEqual(
    typeof priv.robots === "object" && priv.robots !== null
      ? { index: priv.robots.index, follow: priv.robots.follow }
      : null,
    { index: false, follow: false }
  );
});

test("home structured data contains accurate WebSite, Organization, SoftwareApplication, and FAQPage", () => {
  const blocks = buildHomeStructuredData();
  const types = blocks.map((b) => b["@type"]);
  assert.deepEqual(types, [
    "WebSite",
    "Organization",
    "SoftwareApplication",
    "FAQPage",
  ]);

  for (const block of blocks) {
    assert.equal("aggregateRating" in block, false);
    assert.equal("review" in block, false);
  }
});
