import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/seo/metadata";

const PUBLIC_ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "/", changeFrequency: "weekly", priority: 1.0 },
  { path: "/features/expense-tracking", changeFrequency: "monthly", priority: 0.85 },
  { path: "/features/budget-management", changeFrequency: "monthly", priority: 0.85 },
  { path: "/features/savings-goals", changeFrequency: "monthly", priority: 0.8 },
  { path: "/features/cash-flow-analytics", changeFrequency: "monthly", priority: 0.85 },
  { path: "/features/ai-finance-assistant", changeFrequency: "monthly", priority: 0.85 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-12-04T00:00:00.000Z");

  return PUBLIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route.path === "/" ? "" : route.path}`,
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
