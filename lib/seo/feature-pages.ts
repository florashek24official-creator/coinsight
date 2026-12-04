export interface FeaturePageData {
  slug: string;
  path: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  badge: string;
  h1: string;
  intro: string;
  whoItIsFor: string;
  sections: Array<{
    heading: string;
    body: string;
    bullets: string[];
  }>;
  related: Array<{
    href: string;
    label: string;
    summary: string;
  }>;
}

export const FEATURE_PAGES: Record<string, FeaturePageData> = {
  "expense-tracking": {
    slug: "expense-tracking",
    path: "/features/expense-tracking",
    title: "Expense Tracking",
    metaTitle: "Income & Expense Tracker",
    metaDescription:
      "Track daily income and expenses across bank accounts, cash, and credit cards in INR with category organization and AI-assisted entry.",
    keywords: [
      "expense tracker",
      "income and expense tracker",
      "personal finance manager",
      "INR expense tracking",
    ],
    badge: "Transactions & Accounts",
    h1: "Track Every Income and Expense Without Distorting Transfers",
    intro:
      "Record everyday spending, salary deposits, refunds, and credit card purchases across all your accounts in Indian Rupees (₹), while keeping internal transfers cleanly separated.",
    whoItIsFor:
      "Built for individuals managing multiple bank accounts, UPI spending, cash wallets, and credit cards who want accurate monthly totals.",
    sections: [
      {
        heading: "Structured transaction classification",
        body: "Every entry in Coinsight is categorized as operating income, operating expense, or an internal account transfer so your spending metrics reflect real consumption.",
        bullets: [
          "Filter transactions by date range, account, category, or transaction type.",
          "Exclude pending or reversed entries from confirmed monthly spending.",
          "Use natural-language AI Transaction Entry to draft entries faster and confirm before saving.",
        ],
      },
      {
        heading: "Account-level balance integrity",
        body: "Track cash, savings, current accounts, and credit card liabilities in one place with exact integer-paise precision.",
        bullets: [
          "Separate liquid bank and cash balances from credit card debt.",
          "Record credit card bill payments as transfers rather than double-counted expenses.",
          "Keep custom income and expense categories organized for clear reporting.",
        ],
      },
    ],
    related: [
      {
        href: "/features/budget-management",
        label: "Monthly Budget Management",
        summary: "Turn categorized expenses into actionable monthly category limits.",
      },
      {
        href: "/features/cash-flow-analytics",
        label: "Cash Flow Analytics",
        summary: "See how inflows, outflows, and net savings evolve month over month.",
      },
    ],
  },
  "budget-management": {
    slug: "budget-management",
    path: "/features/budget-management",
    title: "Budget Management",
    metaTitle: "Monthly Budget Planner & Category Limits",
    metaDescription:
      "Plan monthly category budgets, monitor live spending utilization, and catch overspending early with Coinsight's budget management app.",
    keywords: [
      "budget management app",
      "monthly budget planner",
      "category budget tracker",
      "money management tool",
    ],
    badge: "Monthly Planning",
    h1: "Plan Monthly Category Budgets With Real-Time Utilization",
    intro:
      "Assign monthly spending limits to specific expense categories such as groceries, dining, utilities, and travel, and track how much room remains throughout the month.",
    whoItIsFor:
      "Designed for anyone who wants predictable monthly spending limits without maintaining manual spreadsheets.",
    sections: [
      {
        heading: "Category-by-category spending visibility",
        body: "Coinsight compares your confirmed expenses for the active month against each category budget automatically.",
        bullets: [
          "View total budgeted amount, spent amount, and remaining headroom at a glance.",
          "Spot categories approaching or exceeding their monthly allocation early.",
          "Review consolidated budget progress directly on your main dashboard.",
        ],
      },
      {
        heading: "Budgets vs. savings goals",
        body: "Budgets control recurring monthly outflow limits, while savings goals track funds you are setting aside toward future milestones.",
        bullets: [
          "Keep short-term expense discipline separate from long-term savings targets.",
          "Adjust monthly allocations as your income or seasonal expenses change.",
        ],
      },
    ],
    related: [
      {
        href: "/features/savings-goals",
        label: "Savings Goals Tracker",
        summary: "Track progress toward emergency funds and milestone targets.",
      },
      {
        href: "/features/expense-tracking",
        label: "Income & Expense Tracking",
        summary: "Log and categorize every transaction that feeds your budgets.",
      },
    ],
  },
  "savings-goals": {
    slug: "savings-goals",
    path: "/features/savings-goals",
    title: "Savings Goals",
    metaTitle: "Savings Goal Tracker & Milestone Planning",
    metaDescription:
      "Create dedicated savings goals for emergency funds, travel, or major purchases and monitor contributions and completion progress in Coinsight.",
    keywords: [
      "savings goal tracker",
      "personal finance management app",
      "emergency fund tracker",
      "financial goals",
    ],
    badge: "Goal Tracking",
    h1: "Monitor Savings Goals From First Deposit to Completion",
    intro:
      "Set clear target amounts and target dates for emergency reserves, travel, home upgrades, or debt payoffs, and record contributions as your savings grow.",
    whoItIsFor:
      "Ideal for savers who want dedicated visibility into each milestone separate from everyday spending balances.",
    sections: [
      {
        heading: "Clear target and contribution tracking",
        body: "Each goal maintains its target amount, current saved balance, remaining amount, and contribution history.",
        bullets: [
          "Track multiple active goals simultaneously with percentage progress.",
          "Log incremental contributions or withdrawals against specific goals.",
          "Identify how much monthly leftover cash flow is available to allocate.",
        ],
      },
      {
        heading: "Connected to your broader finances",
        body: "Review savings progress alongside recurring subscriptions, loan repayments, and monthly budgets.",
        bullets: [
          "See whether upcoming bills affect what you can set aside this month.",
          "Ask the Coinsight AI assistant if your current surplus supports a new savings target.",
        ],
      },
    ],
    related: [
      {
        href: "/features/budget-management",
        label: "Budget Management",
        summary: "Free up monthly surplus by keeping category spending on track.",
      },
      {
        href: "/features/ai-finance-assistant",
        label: "AI Finance Assistant",
        summary: "Ask natural-language affordability and savings questions.",
      },
    ],
  },
  "cash-flow-analytics": {
    slug: "cash-flow-analytics",
    path: "/features/cash-flow-analytics",
    title: "Cash Flow Analytics",
    metaTitle: "Personal Cash Flow Tracker & Analytics",
    metaDescription:
      "Analyze monthly income, operating expenses, financing flows, savings rate, and period-over-period trends with Coinsight Cash Flow Analytics.",
    keywords: [
      "personal cash flow tracker",
      "financial dashboard",
      "cash flow analytics",
      "personal finance manager",
    ],
    badge: "Insights & Trends",
    h1: "Understand Where Your Money Comes From and Where It Goes",
    intro:
      "Move beyond raw transaction lists with structured cash flow reporting that separates operating income and expenses from financing activity and internal transfers.",
    whoItIsFor:
      "Built for people who want an accurate view of monthly surplus, savings rate, and category trends over time.",
    sections: [
      {
        heading: "Accurate operating vs. financing separation",
        body: "Coinsight distinguishes everyday earnings and spending from loan principal repayments, borrowing, and account-to-account transfers.",
        bullets: [
          "Compare this month, last month, quarterly, and year-to-date cash flow.",
          "Review opening and closing liquid balances across your accounts.",
          "Inspect top expense categories and their share of total spending.",
        ],
      },
      {
        heading: "Deterministic paise-level math",
        body: "All totals are computed server-side using integer paise arithmetic to avoid floating-point rounding drift.",
        bullets: [
          "Track net operating cash flow and net savings rate reliably.",
          "Monitor subscription renewals and loan obligations alongside cash flow.",
        ],
      },
    ],
    related: [
      {
        href: "/features/expense-tracking",
        label: "Expense Tracking",
        summary: "Capture accurate categorized entries across all accounts.",
      },
      {
        href: "/features/ai-finance-assistant",
        label: "AI Finance Assistant",
        summary: "Query your cash flow trends in plain English.",
      },
    ],
  },
  "ai-finance-assistant": {
    slug: "ai-finance-assistant",
    path: "/features/ai-finance-assistant",
    title: "AI Finance Assistant",
    metaTitle: "AI Personal Finance Assistant",
    metaDescription:
      "Ask questions about your spending, budgets, account balances, subscriptions, loans, and cash flow with Coinsight's read-only AI personal finance assistant.",
    keywords: [
      "AI personal finance assistant",
      "personal finance manager",
      "expense tracker",
      "Coinsight Assistant",
    ],
    badge: "Read-Only Intelligence",
    h1: "Ask Plain-English Questions About Your Real Finances",
    intro:
      "Get clear explanations of Coinsight workflows, financial concepts, and your own verified balances, spending, budgets, loans, and EPF contributions — without letting an AI alter your records.",
    whoItIsFor:
      "Helpful both for first-time users learning personal finance workflows and returning users analyzing their monthly numbers.",
    sections: [
      {
        heading: "Grounded in server-verified calculations",
        body: "Your question is classified on the server, only the relevant authorized domain summaries are fetched under Row Level Security, and all totals are calculated deterministically before the AI explains them.",
        bullets: [
          "Ask questions like 'How much did I spend this month?' or 'Am I exceeding my budget?'",
          "Compare periods or check upcoming subscription renewals and loan balances.",
          "Receive direct navigation links to the exact Coinsight module you need.",
        ],
      },
      {
        heading: "Strictly read-only by design",
        body: "The Coinsight Assistant never generates SQL queries, never modifies transactions or balances, and never accesses another user's workspace.",
        bullets: [
          "Zero write or mutation capabilities in the chat assistant.",
          "User ownership is derived strictly from your authenticated session.",
        ],
      },
    ],
    related: [
      {
        href: "/features/cash-flow-analytics",
        label: "Cash Flow Analytics",
        summary: "Explore the underlying cash flow metrics visually.",
      },
      {
        href: "/features/budget-management",
        label: "Budget Management",
        summary: "Keep monthly category limits aligned with your goals.",
      },
    ],
  },
};
