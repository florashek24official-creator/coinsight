export interface ApprovedRoute {
  path: string;
  label: string;
  module: string;
  summary: string;
}

/**
 * Strict allowlist of verified internal Coinsight application routes.
 * The assistant may only suggest navigation to routes in this list.
 */
export const APPROVED_ROUTES: readonly ApprovedRoute[] = [
  {
    path: "/dashboard",
    label: "Go to Dashboard",
    module: "Dashboard",
    summary: "Overview of net worth, monthly income/spending, upcoming payments, budgets, and savings goals.",
  },
  {
    path: "/transactions",
    label: "Open Transactions",
    module: "Transactions",
    summary: "Record expenses, income, transfers, or use AI Quick Entry; search and filter your ledger.",
  },
  {
    path: "/accounts",
    label: "Go to Accounts",
    module: "Accounts",
    summary: "Manage bank accounts, credit cards, cash, and digital wallets, plus view net worth breakdown.",
  },
  {
    path: "/budgets",
    label: "View Budgets",
    module: "Budgets",
    summary: "Set monthly category spending limits, track utilization, and review 6-month trends.",
  },
  {
    path: "/savings-goals",
    label: "Open Savings Goals",
    module: "Savings Goals",
    summary: "Create savings targets, record contributions or withdrawals, and track goal completion.",
  },
  {
    path: "/subscriptions",
    label: "Open Subscriptions",
    module: "Subscriptions",
    summary: "Track recurring bills and free trials, view upcoming renewal reminders, and record payments.",
  },
  {
    path: "/loans",
    label: "Open Loans & Debts",
    module: "Loans & Debts",
    summary: "Track money lent or borrowed, interest agreements, disbursements, and repayments.",
  },
  {
    path: "/employment",
    label: "Open Income & Benefits",
    module: "Income & Benefits",
    summary: "Manage employer profiles, salary structures, monthly payslips, bonuses, and EPF corpus.",
  },
  {
    path: "/cash-flow",
    label: "View Cash Flow Analytics",
    module: "Cash Flow Analytics",
    summary: "Analyze operating vs financing cash flows, trends, category drivers, savings, and statements.",
  },
  {
    path: "/categories",
    label: "Manage Categories",
    module: "Categories",
    summary: "Organize default and custom income/expense categories and inspect period spending shares.",
  },
  {
    path: "/settings/profile",
    label: "Open Profile & Preferences",
    module: "Profile & Preferences",
    summary: "Update your name, avatar, timezone, and financial focus preferences.",
  },
] as const;

export const APPROVED_ROUTE_MAP = new Map<string, ApprovedRoute>(
  APPROVED_ROUTES.map((r) => [r.path, r])
);

export function isApprovedInternalRoute(path: string): boolean {
  return APPROVED_ROUTE_MAP.has(path);
}

export const PRODUCT_OVERVIEW = `
Coinsight is an Indian personal finance workspace (base currency: INR / ₹, stored with integer-paise precision).
Key principles:
- Every financial figure is derived from real user records (accounts, transactions, transfers, loans, salary payments, subscriptions, budgets, and savings goals).
- Internal transfers between your own accounts update individual account balances without inflating income or expenses.
- This assistant (Coinsight Assistant) is strictly read-only: it explains features, clarifies financial terms, guides you step-by-step, and helps you navigate, but never creates, edits, or deletes financial records on your behalf.
`.trim();
