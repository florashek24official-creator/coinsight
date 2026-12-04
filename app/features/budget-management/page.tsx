import type { Metadata } from "next";
import { FeaturePageShell } from "@/components/landing/feature-page-shell";
import { FEATURE_PAGES } from "@/lib/seo/feature-pages";
import { buildPublicMetadata } from "@/lib/seo/metadata";

const pageData = FEATURE_PAGES["budget-management"];

export const metadata: Metadata = buildPublicMetadata({
  title: pageData.metaTitle,
  description: pageData.metaDescription,
  path: pageData.path,
  keywords: pageData.keywords,
});

export default function BudgetManagementFeaturePage() {
  return <FeaturePageShell data={pageData} />;
}
