export interface WorkflowGuide {
  id: string;
  title: string;
  route: string;
  keywords: string[];
  steps: string[];
  outcome: string;
}

export const WORKFLOWS_KNOWLEDGE: readonly WorkflowGuide[] = [
  {
    id: "add-expense",
    title: "Add an expense",
    route: "/transactions",
    keywords: ["add expense", "record expense", "spent", "log expense", "purchase"],
    steps: [
      "Open Transactions (or click Add Expense on the Dashboard).",
      "Click Add Entry and keep the Expense tab selected.",
      "Enter the Amount (₹), select the Account you paid from, and choose a Category.",
      "Confirm the Date (defaults to today) and add an optional Description.",
      "Click Save Expense.",
    ],
    outcome: "Your account balance decreases (or credit card balance owed increases) and any matching monthly budget updates immediately.",
  },
  {
    id: "add-income",
    title: "Add income",
    route: "/transactions",
    keywords: ["add income", "record income", "received money", "freelance", "deposit"],
    steps: [
      "Open Transactions (or click Add Income on the Dashboard).",
      "Click Add Entry and switch to the Income tab.",
      "Enter the Amount (₹), select the receiving Account, and pick an Income Category.",
      "Click Save Income.",
    ],
    outcome: "Your selected account balance increases and the amount is included in your monthly inflows.",
  },
  {
    id: "transfer-money",
    title: "Transfer money between accounts or pay a credit card bill",
    route: "/transactions",
    keywords: ["transfer", "move money", "credit card bill", "pay credit card", "between accounts"],
    steps: [
      "Open Transactions and click Transfer (or click Add Entry and select the Transfer tab).",
      "Enter the Amount (₹).",
      "Select the From Account and To Account (both must be active and use the same currency).",
      "Choose the Date and click Save Transfer.",
    ],
    outcome: "The source balance decreases and the destination balance increases. Internal transfers are excluded from expenses and income.",
  },
  {
    id: "ai-quick-entry",
    title: "Use AI Quick Entry",
    route: "/transactions",
    keywords: ["ai entry", "ai quick entry", "natural language", "parse with ai"],
    steps: [
      "Open Transactions and locate the AI Quick Entry card at the top.",
      "Type what happened in plain English (for example: 'Spent ₹450 on dinner yesterday' or click one of the example chips).",
      "Click Parse with AI to review the extracted details.",
      "Verify or adjust the account/category and confirm to save.",
    ],
    outcome: "Nothing is saved until you review and confirm the parsed transaction.",
  },
  {
    id: "add-account",
    title: "Add a bank account, credit card, cash, or wallet",
    route: "/accounts",
    keywords: ["add account", "bank account", "credit card", "wallet", "cash", "opening balance"],
    steps: [
      "Open Accounts and click Add Account.",
      "Enter an Account Name and choose the Account Type (Bank Account, Credit Card, Physical Cash, or Digital Wallet).",
      "Enter the Initial/Opening Balance (for a Credit Card, enter current outstanding debt as a positive number).",
      "Click Create Account.",
    ],
    outcome: "The account becomes active and can be used in transactions, transfers, loans, subscriptions, and salary deposits.",
  },
  {
    id: "create-budget",
    title: "Create a monthly budget",
    route: "/budgets",
    keywords: ["create budget", "set budget", "monthly budget", "spending limit"],
    steps: [
      "Open Budgets.",
      "Use the month picker if you want to budget for a different month.",
      "Click Create Budget (or click Set Limit on an Unbudgeted Spending category).",
      "Select an expense Category, enter the monthly limit (₹), and save.",
    ],
    outcome: "Coinsight tracks all expenses in that category for the selected month and warns you when utilization reaches 80%+ or exceeds 100%.",
  },
  {
    id: "create-savings-goal",
    title: "Create and fund a savings goal",
    route: "/savings-goals",
    keywords: ["create savings goal", "savings goal", "add money", "contribute"],
    steps: [
      "Open Savings Goals and click Create Goal.",
      "Enter a goal Name, Target Amount (₹), and an optional Target Date.",
      "Save the goal, then click Add Money on the goal card whenever you set funds aside.",
    ],
    outcome: "Tracks your progress toward the target without changing your bank account balances.",
  },
  {
    id: "record-salary",
    title: "Set up employment and record salary",
    route: "/employment",
    keywords: ["record salary", "salary", "payslip", "generate payslip", "employer", "epf"],
    steps: [
      "Open Income & Benefits (/employment) and click Add Employer to save your company and salary structure.",
      "Open the Monthly Payroll tab and click Generate Payslip for the month (or Backfill Missing Months).",
      "When your salary is credited to your bank, click Confirm / Record Payment on that payslip.",
    ],
    outcome: "Generating a payslip creates a pending record; confirming payment credits your linked bank account and records confirmed salary income.",
  },
  {
    id: "record-loan-repayment",
    title: "Record a loan or loan repayment",
    route: "/loans",
    keywords: ["loan", "repayment", "lent", "borrowed", "debt"],
    steps: [
      "Open Loans & Debts.",
      "To create a loan, click Add Loan / Debt, choose I Lent Money or I Borrowed Money, select/add the person, set the principal and interest, and save.",
      "To log a repayment on an active loan, click the repayment action on that loan row or open the loan's detail page.",
    ],
    outcome: "Updates the remaining loan balance and adjusts your linked bank account balance.",
  },
] as const;
