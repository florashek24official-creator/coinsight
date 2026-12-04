import type { Metadata } from "next";

export const SITE_URL = "https://coinsight.itsshekinah.in";
export const SITE_NAME = "Coinsight";
export const DEFAULT_TITLE = "Coinsight — Personal Finance and Expense Management";
export const DEFAULT_DESCRIPTION =
  "Manage your accounts, track income and expenses, plan budgets, monitor savings goals, and understand your finances with Coinsight.";

export const PUBLIC_ROBOTS: Metadata["robots"] = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-video-preview": -1,
    "max-image-preview": "large",
    "max-snippet": -1,
  },
};

export const PRIVATE_ROBOTS: Metadata["robots"] = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: {
    index: false,
    follow: false,
    noimageindex: true,
  },
};

export interface PublicMetadataInput {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}

export function buildPublicMetadata({
  title,
  description,
  path,
  keywords,
}: PublicMetadataInput): Metadata {
  const canonicalPath = path.startsWith("/") ? path : `/${path}`;
  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: canonicalPath,
    },
    robots: PUBLIC_ROBOTS,
    openGraph: {
      title,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
      locale: "en_IN",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export function buildPrivateMetadata(
  title: string,
  description: string
): Metadata {
  return {
    title,
    description,
    robots: PRIVATE_ROBOTS,
  };
}
