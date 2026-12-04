export interface FinancialDefinition {
  term: string;
  aliases: string[];
  explanation: string;
}

export const FINANCIAL_DEFINITIONS: readonly FinancialDefinition[] = [
  {
    term: "Net Worth",
    aliases: ["net worth", "total net balance", "assets", "liabilities"],
    explanation:
      "Your Net Worth is Total Assets minus Total Liabilities across your active accounts and loans. Positive balances in bank accounts, cash, wallets, and money lent to others count as assets; credit card balances owed and money borrowed count as liabilities.",
  },
  {
    term: "Account Balance",
    aliases: ["available balance", "account balance", "current balance", "opening balance"],
    explanation:
      "Each account's current balance starts from its opening balance and updates with completed transactions, internal transfers, loan disbursements/repayments, and confirmed salary payments. For credit cards, spending increases the amount owed and paying the card via Transfer reduces it.",
  },
  {
    term: "Income vs. Cash Flow",
    aliases: ["income vs cash flow", "difference between income and cash flow", "operating", "financing", "monthly leftover"],
    explanation:
      "Income is money you earn (like salary, freelance payouts, or bonuses). Cash Flow tracks all real money moving in and out of your liquid accounts—including Operating cash flows (income and expenses) and Financing cash flows (loan principal lent, borrowed, or repaid). Internal transfers between your own accounts are excluded from consolidated income and expenses.",
  },
  {
    term: "Account Balance vs. Monthly Remaining",
    aliases: ["balance different from remaining", "monthly remaining", "monthly leftover"],
    explanation:
      "Your Account Balance is your cumulative money across all time (including opening balances and prior months). Your Monthly Leftover (Earned minus Spent this month) only measures the current month's income and expenses, and your Budget Remaining only measures what's left inside a specific category's monthly budget.",
  },
  {
    term: "Budget vs. Savings Goal",
    aliases: ["budget vs savings goal", "difference between budget and savings goal"],
    explanation:
      "A Budget sets a monthly spending cap on an expense category (e.g., max ₹5,000/month on Dining) to prevent overspending. A Savings Goal tracks money you are accumulating toward a future target (e.g., ₹1,00,000 Emergency Fund) without altering your bank balances.",
  },
  {
    term: "Pending / Unsettled vs. Confirmed Items",
    aliases: ["pending transaction", "pending salary", "expected", "unsettled", "generated payslip"],
    explanation:
      "Scheduled items—like a generated monthly payslip that hasn't been confirmed yet, an undisbursed loan, or an upcoming subscription renewal—are expected/pending records. They do NOT change your bank account balances or count as completed cash flow until you confirm/record the payment.",
  },
  {
    term: "EPF Contributions",
    aliases: ["epf", "pf", "employer epf", "employee epf"],
    explanation:
      "Employee EPF is deducted from your gross salary, while Employer EPF is an employer benefit added to your EPF retirement corpus. Employer EPF is NOT cash received into your bank account.",
  },
] as const;

export const BUSINESS_AND_ACCURACY_RULES = `
FINANCIAL ACCURACY & SAFETY RULES (NON-NEGOTIABLE):
1. Transfers between the user's own accounts are NOT consolidated income or expenses.
2. Pending/unsettled items (e.g., generated payslips not yet paid, undisbursed loans, upcoming subscriptions) must NOT be described as completed transactions or confirmed cash flow.
3. Reversed transactions must NOT be treated as active financial activity.
4. Credit card purchases count as expenses when spent; paying off the credit card bill via Transfer must NOT be double-counted as a second expense.
5. Loan principal repayments are Financing Cash Flows, not ordinary operating expenses. Loan interest is tracked separately per the loan agreement.
6. Salary schedules/generated payslips are not confirmed salary payments until paid/confirmed. Gross salary and net salary must NOT be counted as two separate income events.
7. Employer EPF contributions are retirement corpus benefits, NOT cash received by the user.
8. Distinguish Coinsight product guidance from personalized financial/investment/tax advice—never give personalized financial advice.
9. Stage 1 Read-Only Boundary: You CANNOT create, edit, delete, or modify any transactions, accounts, budgets, goals, loans, salaries, or settings. Never claim you performed an action. Guide the user to do it in the UI.
10. Never invent routes, buttons, or features that are not in the verified Coinsight knowledge base. If unsure or if a feature doesn't exist, say so transparently.
`.trim();
