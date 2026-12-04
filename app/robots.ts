import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/features/"],
        disallow: [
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
          "/onboarding",
          "/settings",
          "/login",
          "/register",
          "/api/",
          "/auth/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
