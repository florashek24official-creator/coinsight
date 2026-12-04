import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL } from "./metadata";

export interface FaqItem {
  question: string;
  answer: string;
}

export const LANDING_FAQ_ITEMS: FaqItem[] = [
  {
    question: "What is Coinsight?",
    answer:
      "Coinsight is a personal finance and expense management web application built for tracking bank accounts, credit cards, cash, income, expenses, budgets, savings goals, subscriptions, loans, and monthly cash flow in INR.",
  },
  {
    question: "How does Coinsight handle transfers between my own accounts?",
    answer:
      "Transfers between your own accounts and credit card bill payments are recorded separately from operating income and expenses so they never inflate your monthly spending or earnings.",
  },
  {
    question: "What is the difference between a budget and a savings goal in Coinsight?",
    answer:
      "Budgets set monthly spending limits for specific expense categories such as dining or groceries, while savings goals track progress toward a target amount you are setting aside over time.",
  },
  {
    question: "How does the Coinsight AI assistant work?",
    answer:
      "The Coinsight Assistant is a read-only personal finance assistant that answers questions about how features work and explains your own verified balances, spending, budgets, and cash flow without ever modifying your data.",
  },
  {
    question: "How is my financial data isolated?",
    answer:
      "Every user workspace is protected by Supabase Authentication and PostgreSQL Row Level Security so your accounts, transactions, and financial summaries are accessible only to your authenticated session.",
  },
];

export function buildHomeStructuredData() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
      description: DEFAULT_DESCRIPTION,
      inLanguage: "en-IN",
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/icon-512.png`,
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web",
      url: SITE_URL,
      description: DEFAULT_DESCRIPTION,
      featureList: [
        "Account and balance management",
        "Income and expense tracking",
        "Monthly category budget planning",
        "Savings goals and subscription tracking",
        "Loans, employment, and EPF tracking",
        "Cash flow analytics",
        "Read-only AI personal finance assistant",
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: LANDING_FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ];
}

export function buildBreadcrumbStructuredData(
  items: Array<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path === "/" ? "" : item.path}`,
    })),
  };
}
