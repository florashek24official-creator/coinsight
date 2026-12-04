export interface ModuleKnowledge {
  id: string;
  name: string;
  route: string;
  keywords: string[];
  purpose: string;
  whenToUse: string;
  availableActions: string[];
  afterAction: string;
}

export const MODULES_KNOWLEDGE: readonly ModuleKnowledge[] = [
  {
    id: "dashboard",
    name: "Dashboard",
    route: "/dashboard",
    keywords: ["dashboard", "overview", "home", "net worth", "summary", "leftover", "quick actions"],
    purpose:
      "Gives a consolidated snapshot of your net worth, current-month earned vs. spent amounts, monthly leftover, recent activity, highlighted upcoming payments, budgets, and savings goals.",
    whenToUse: "Start here for a daily pulse check or to jump quickly into adding an expense, income, transfer, or AI entry.",
    availableActions: [
      "Click Add Expense, Add Income, Transfer, or AI Entry in the top command bar",
      "Switch between Recent Activity (with search and All/Expenses/Income filters) and Top Spending",
      "Filter Upcoming Payments (All vs Due in 7d) and click any bill to open its detail page",
      "Press Ctrl+K (or Cmd+K) anywhere to open Quick Actions",
    ],
    afterAction: "All dashboard cards update automatically from live database totals as you record entries in any module.",
  },
  {
    id: "transactions",
    name: "Transactions",
    route: "/transactions",
    keywords: ["transaction", "transactions", "expense", "income", "transfer", "ai entry", "quick entry", "filter", "date", "ledger"],
    purpose:
      "Your complete ledger of expenses, income, and internal account transfers, with AI Quick Entry for typing transactions in plain English.",
    whenToUse: "Whenever you spend money, receive income, move money between your own accounts, or pay a credit card bill.",
    availableActions: [
      "Click Add Entry to record an Expense, Income, or Transfer (using the 3-way tab switcher)",
      "Click Transfer to move money between two active accounts of the same currency",
      "Type a sentence in the AI Quick Entry card (e.g. 'Spent ₹450 on dinner yesterday') and click Parse with AI to preview before saving",
      "Filter by All/Expenses/Income, search text, or expand Filters for Single Date, From–To Date Range, Account, Category, and Sort",
    ],
    afterAction: "Saving an expense or income updates the linked account balance, monthly budget utilization, and cash flow analytics. Saving a transfer moves money between accounts without counting as spending or income.",
  },
  {
    id: "accounts",
    name: "Accounts",
    route: "/accounts",
    keywords: ["account", "accounts", "bank", "credit card", "cash", "wallet", "balance", "net worth", "opening balance", "archive"],
    purpose:
      "Tracks where your money lives: Bank Accounts, Credit Cards, Physical Cash, and Digital Wallets, plus your overall Net Worth summary.",
    whenToUse: "Set up your accounts first when starting Coinsight, or whenever you open a new bank account, wallet, or credit card.",
    availableActions: [
      "Click Add Account to add a Bank Account, Credit Card, Cash wallet, or Digital Wallet",
      "Filter by Active vs Archived or by account type",
      "Click an account card to inspect details, edit, or archive",
    ],
    afterAction: "Active account balances update automatically whenever transactions, transfers, loan disbursements/repayments, or salary payments are recorded.",
  },
  {
    id: "budgets",
    name: "Budgets",
    route: "/budgets",
    keywords: ["budget", "budgets", "limit", "overspending", "unbudgeted", "month", "utilization"],
    purpose:
      "Sets monthly spending limits per expense category and tracks live utilization against actual expenses.",
    whenToUse: "At the start of a month (or anytime) to control spending in categories like Food & Dining, Travel, or Shopping.",
    availableActions: [
      "Click Create Budget to set a monthly limit for an expense category",
      "Use the Month & Year picker popover (or < / > arrows) to jump to any month",
      "Filter by All, Over Budget, Approaching, or On Track",
      "Click Set Limit on any Unbudgeted Spending category",
    ],
    afterAction: "Every expense recorded in a budgeted category updates that budget's spent amount, remaining amount, and status (On Track, Approaching Limit at 80%+, or Over Budget).",
  },
  {
    id: "savings-goals",
    name: "Savings Goals",
    route: "/savings-goals",
    keywords: ["savings", "goal", "goals", "target", "contribute", "add money", "withdraw", "emergency fund"],
    purpose:
      "Tracks earmarked savings targets (such as an Emergency Fund, Travel, or Vehicle) toward a target amount and optional target date.",
    whenToUse: "When you want to track progress toward a financial milestone.",
    availableActions: [
      "Click Create Goal to set a target amount and optional target date",
      "Click Add Money (contribute) or Withdraw on an active goal",
      "Pause, Mark Complete, Resume, Edit, or Archive goals from the card menu",
    ],
    afterAction: "Recording a contribution or withdrawal updates the goal's saved total and progress bar without distorting your bank account balances.",
  },
  {
    id: "subscriptions",
    name: "Subscriptions",
    route: "/subscriptions",
    keywords: ["subscription", "subscriptions", "upcoming payments", "recurring", "bill", "trial", "renewal", "due"],
    purpose:
      "Monitors recurring memberships, bills, and free trials, calculates normalized monthly/annual commitments, and highlights upcoming due dates.",
    whenToUse: "To avoid surprise renewals and track recurring services like streaming, internet, or software plans.",
    availableActions: [
      "Click Add Subscription to track a recurring payment or free trial",
      "Click Record Payment on an active subscription to log a paid cycle and link an expense transaction",
      "Pause, Cancel, Mark Expired, Resume, or Archive subscriptions",
    ],
    afterAction: "Recording a payment logs a verified expense transaction (updating your account balance) and can advance the next billing date.",
  },
  {
    id: "loans",
    name: "Loans & Debts",
    route: "/loans",
    keywords: ["loan", "loans", "debt", "lent", "borrowed", "repayment", "interest", "disburse", "overdue"],
    purpose:
      "Tracks money you lent to others (receivable) and money you borrowed (debt), including optional interest and repayment history.",
    whenToUse: "Whenever you lend money to someone, borrow money, or receive/make a repayment.",
    availableActions: [
      "Click Add Loan / Debt to record a lent or borrowed agreement with No Interest, Rate (%), or Fixed (₹) interest (with automatic total preview)",
      "Choose whether to update your bank account balance immediately or record as undisbursed",
      "Record repayments or disburse an undisbursed loan from the table or detail page",
    ],
    afterAction: "Disbursements and principal repayments update your account balance and are classified as Financing Cash Flows (while loan interest is tracked separately).",
  },
  {
    id: "employment",
    name: "Income & Benefits",
    route: "/employment",
    keywords: ["employment", "salary", "payslip", "generate payslip", "payroll", "bonus", "epf", "pf", "take-home", "deductions"],
    purpose:
      "Manages employer profiles, monthly salary structures (earnings, deductions, employer benefits), monthly payslip generation, bonuses, and EPF retirement savings.",
    whenToUse: "Set up your employer and salary structure once, then generate and confirm monthly payslips as salary arrives.",
    availableActions: [
      "Click Add Employer to create an employment profile and salary structure",
      "Use Generate Payslip (or Backfill Missing Months) to create expected monthly salary records",
      "Confirm/record salary payment when money is credited to your bank account",
      "Click Record Bonus or manage EPF contributions and interest",
    ],
    afterAction: "Generating a payslip creates a pending/expected record without changing your bank balance. Confirming a salary payment credits your linked bank account and records confirmed income.",
  },
  {
    id: "cash-flow",
    name: "Cash Flow Analytics",
    route: "/cash-flow",
    keywords: ["cash flow", "analytics", "statement", "operating", "financing", "inflow", "outflow", "reconciled", "trends", "charts"],
    purpose:
      "Provides reconciled Operating vs. Financing cash flow reporting, interactive charts, category/account breakdowns, recurring commitments, savings analysis, and formal Cash Flow Statements.",
    whenToUse: "When you want to understand where your money came from, where it went, and how your liquid cash position changed over a period.",
    availableActions: [
      "Switch period presets (This Month, Last Month, This Quarter, This Year, Custom) or open Filters",
      "Explore tabs: Overview, Income, Expenses, Trends, Categories, Accounts, Commitments, Savings, Comparisons, and Statement",
      "Click KPI cards or category rows to open the transaction drill-down sheet",
    ],
    afterAction: "Read-only analytics view; drill-downs let you inspect every underlying event.",
  },
  {
    id: "categories",
    name: "Categories",
    route: "/categories",
    keywords: ["category", "categories", "tag", "custom category", "archive category"],
    purpose:
      "Organizes income and expense classifications (system default and custom categories) and shows spending distribution for the selected period.",
    whenToUse: "When you want to create a custom category, change an icon/color, archive unused custom categories, or inspect category spending share.",
    availableActions: [
      "Click Add Category to create a custom income or expense category",
      "Edit or Archive/Restore custom categories (system default categories are protected)",
      "Click Details or Entries to inspect transactions for a category",
    ],
    afterAction: "Active categories immediately appear in Transaction and Budget forms.",
  },
  {
    id: "settings",
    name: "Profile & Preferences",
    route: "/settings/profile",
    keywords: ["profile", "settings", "preferences", "timezone", "avatar", "name", "goals"],
    purpose:
      "Manages your display name, profile avatar, timezone (used for monthly boundaries and reminders), and dashboard priority goals.",
    whenToUse: "When you want to update your name, avatar, timezone, or customize which widgets are prioritized on your Dashboard.",
    availableActions: [
      "Update Full Name, Avatar (preset or custom upload), Timezone, and Financial Goals",
      "Save changes (confirmed via toast notification)",
    ],
    afterAction: "Updating goals adjusts Dashboard widget prioritization (such as Savings Goals or Upcoming Payments).",
  },
] as const;
