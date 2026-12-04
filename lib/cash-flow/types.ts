import type { AccountType, CategoryType } from "../../src/types/database.types";

export type CashFlowClass = "operating" | "financing" | "transfer" | "non_cash";

export type CashFlowEventSource =
  | "salary"
  | "bonus"
  | "epf_withdrawal"
  | "interest_received"
  | "freelance_business"
  | "other_income"
  | "ordinary_expense"
  | "subscription"
  | "interest_paid"
  | "loan_principal_received"
  | "loan_principal_repaid"
  | "loan_lent_disbursement"
  | "loan_lent_recovered"
  | "internal_transfer";

export type CashFlowPeriodPreset =
  | "this_month"
  | "last_month"
  | "this_quarter"
  | "last_quarter"
  | "this_year"
  | "last_year"
  | "custom";

export type CashFlowStatementGranularity =
  | "monthly"
  | "quarterly"
  | "annual"
  | "custom";

export interface CashFlowFilters {
  preset: CashFlowPeriodPreset;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  accountIds: string[]; // empty = all active/selected accounts
  accountType: AccountType | "all";
  categoryId: string | "all";
  flowType: "all" | "inflow" | "outflow";
  classification: "all" | "operating" | "financing" | "transfer";
  minAmountRupees?: string;
  maxAmountRupees?: string;
  searchQuery?: string;
}

export interface RawTransactionRow {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  type: CategoryType;
  amount: number | string;
  description: string | null;
  merchant: string | null;
  transaction_date: string;
  notes: string | null;
  source: string;
  reversal_of_transaction_id: string | null;
  created_at: string;
}

export interface RawTransferRow {
  id: string;
  user_id: string;
  from_account_id: string;
  to_account_id: string;
  currency: string;
  amount: number | string;
  transfer_date: string;
  description: string | null;
  notes: string | null;
  created_at: string;
}

export interface RawLoanPrincipalMovementRow {
  id: string;
  loan_id: string;
  user_id: string;
  account_id: string;
  movement_type: "disbursement" | "repayment" | "repayment_reversal";
  direction: "inflow" | "outflow";
  amount: number | string;
  movement_date: string;
  repayment_id: string | null;
  notes: string | null;
  loan_type: "lent" | "borrowed";
  contact_name: string;
}

export interface RawAccountRow {
  account_id: string;
  account_name: string;
  account_type: AccountType;
  currency: string;
  is_active: boolean;
  opening_balance: number | string;
  current_balance: string;
}

export interface RawCategoryRow {
  id: string;
  name: string;
  type: CategoryType;
  icon: string | null;
  color: string | null;
}

export interface RawLinkMaps {
  salaryTxIds: Set<string>;
  bonusTxIds: Set<string>;
  epfWithdrawalTxIds: Set<string>;
  subscriptionTxIds: Set<string>;
  loanInterestIncomeTxIds: Set<string>;
  loanInterestExpenseTxIds: Set<string>;
  reversedRepaymentIds: Set<string>;
}

export interface NormalizedCashFlowEvent {
  id: string;
  sourceTable: "transaction" | "loan_principal_movement" | "transfer";
  eventDate: string; // YYYY-MM-DD
  periodMonth: string; // YYYY-MM
  accountId: string;
  accountName: string;
  counterpartyAccountId: string | null;
  counterpartyAccountName: string | null;
  categoryId: string | null;
  categoryName: string;
  categoryColor: string | null;
  cashFlowClass: CashFlowClass;
  eventSource: CashFlowEventSource;
  direction: "inflow" | "outflow";
  amountPaise: string; // BigInt serialized as string
  description: string;
  merchant: string | null;
  isRecurring: boolean;
  isBoundaryTransfer: boolean;
}

export interface ComparisonDelta {
  currentPaise: string;
  previousPaise: string;
  deltaPaise: string;
  changePercent: number | null; // null when previous is 0 and current != 0
  direction: "up" | "down" | "flat";
  isPreviousZero: boolean;
}

export interface PeriodMetricsSummary {
  totalInflowsPaise: string;
  totalOutflowsPaise: string;
  netCashFlowPaise: string;
  operatingInflowsPaise: string;
  operatingOutflowsPaise: string;
  netOperatingCashFlowPaise: string;
  financingInflowsPaise: string;
  financingOutflowsPaise: string;
  netFinancingCashFlowPaise: string;
  openingLiquidBalancePaise: string;
  closingLiquidBalancePaise: string;
  reversalAdjustmentPaise: string;
  reconciledWithAccounts: boolean;
  unclassifiedEventsCount: number;
}

export interface PeriodComparisons {
  totalInflows: ComparisonDelta;
  totalOutflows: ComparisonDelta;
  netCashFlow: ComparisonDelta;
  operatingInflows: ComparisonDelta;
  operatingOutflows: ComparisonDelta;
  netOperatingCashFlow: ComparisonDelta;
  financingInflows: ComparisonDelta;
  financingOutflows: ComparisonDelta;
}

export interface MonthlyTrendPoint {
  periodMonth: string; // YYYY-MM
  label: string; // e.g. "Dec 2026"
  operatingInflowsPaise: string;
  operatingOutflowsPaise: string;
  financingInflowsPaise: string;
  financingOutflowsPaise: string;
  totalInflowsPaise: string;
  totalOutflowsPaise: string;
  netCashFlowPaise: string;
  cumulativeNetCashFlowPaise: string;
  openingBalancePaise: string;
  closingBalancePaise: string;
  incomeGrowthPercent: number | null;
  expenseGrowthPercent: number | null;
}

export interface CategoryCashFlowRow {
  categoryId: string;
  categoryName: string;
  categoryType: CategoryType;
  color: string | null;
  totalPaise: string;
  previousTotalPaise: string;
  deltaPaise: string;
  changePercent: number | null;
  percentageOfTotal: number;
  transactionCount: number;
  averageTransactionPaise: string;
}

export interface AccountCashFlowRow {
  accountId: string;
  accountName: string;
  accountType: AccountType;
  currency: string;
  isActive: boolean;
  openingBalancePaise: string;
  totalInflowsPaise: string;
  totalOutflowsPaise: string;
  operatingInflowsPaise: string;
  operatingOutflowsPaise: string;
  financingInflowsPaise: string;
  financingOutflowsPaise: string;
  transferInflowsPaise: string;
  transferOutflowsPaise: string;
  netMovementPaise: string;
  closingBalancePaise: string;
  liveAccountBalancePaise: string;
  reconciled: boolean;
  transactionCount: number;
  averageMonthlyMovementPaise: string;
}

export interface IncomeSourceBreakdownRow {
  key: string;
  label: string;
  amountPaise: string;
  percentage: number;
  count: number;
}

export interface ExpenseCompositionData {
  totalExpensesPaise: string;
  recurringExpensesPaise: string;
  oneTimeExpensesPaise: string;
  interestPaidPaise: string;
  recurringSharePercent: number;
  largestExpenses: NormalizedCashFlowEvent[];
}

export interface IncomeAnalysisData {
  totalActualIncomePaise: string;
  expectedUnpaidSalaryPaise: string;
  expectedPendingBonusPaise: string;
  sources: IncomeSourceBreakdownRow[];
  largestInflows: NormalizedCashFlowEvent[];
  consistencyScorePercent: number;
  activeIncomeMonths: number;
  totalPeriodMonths: number;
}

export interface RecurringCommitmentItem {
  id: string;
  kind: "subscription" | "loan_repayment" | "expected_salary" | "pending_bonus";
  title: string;
  direction: "inflow" | "outflow";
  amountPaise: string;
  normalizedMonthlyPaise: string;
  nextDate: string | null;
  frequencyLabel: string;
  accountName: string | null;
  statusLabel: string;
}

export interface RecurringCommitmentsData {
  monthlyOutflowCommitmentPaise: string;
  annualOutflowCommitmentPaise: string;
  monthlyExpectedSalaryPaise: string;
  pendingBonusesPaise: string;
  subscriptionMonthlyPaise: string;
  loanMonthlyOutflowEstimatePaise: string;
  items: RecurringCommitmentItem[];
}

export interface SavingsGoalSummaryRow {
  id: string;
  name: string;
  status: string;
  targetAmountPaise: string;
  savedAmountPaise: string;
  periodContributionPaise: string;
  progressPercent: number;
}

export interface SavingsAnalysisData {
  operatingCashRetainedPaise: string;
  financingAdjustedCashRetainedPaise: string;
  savingsRatePercent: number;
  financingAdjustedSavingsRatePercent: number;
  goalContributionsInPeriodPaise: string;
  goalWithdrawalsInPeriodPaise: string;
  epfEmployeePeriodPaise: string;
  epfEmployerPeriodPaise: string;
  epfTotalCorpusPaise: string;
  epfInterestCreditedPaise: string;
  goals: SavingsGoalSummaryRow[];
  monthlySavingsSeries: Array<{
    periodMonth: string;
    label: string;
    operatingRetainedPaise: string;
    savingsRatePercent: number;
  }>;
}

export interface CashFlowStatementData {
  granularity: CashFlowStatementGranularity;
  startDate: string;
  endDate: string;
  openingLiquidBalancePaise: string;
  operating: {
    salaryAndWagesPaise: string;
    bonusesAndIncentivesPaise: string;
    otherOperatingIncomePaise: string;
    interestReceivedPaise: string;
    epfWithdrawalsReceivedPaise: string;
    totalOperatingInflowsPaise: string;
    ordinaryExpensesPaise: string;
    subscriptionPaymentsPaise: string;
    interestPaidPaise: string;
    totalOperatingOutflowsPaise: string;
    netOperatingCashFlowPaise: string;
  };
  financing: {
    loanPrincipalReceivedPaise: string;
    principalRecoveredFromBorrowersPaise: string;
    totalFinancingInflowsPaise: string;
    loanPrincipalRepaidPaise: string;
    moneyLentOutPaise: string;
    totalFinancingOutflowsPaise: string;
    netFinancingCashFlowPaise: string;
  };
  other: {
    reversalAdjustmentsPaise: string;
    boundaryTransfersNetPaise: string;
  };
  netChangeInCashPaise: string;
  closingLiquidBalancePaise: string;
  reconcilesWithBalances: boolean;
}

export interface HistoricalComparisonSummary {
  currentPeriodLabel: string;
  previousPeriodLabel: string;
  isCurrentIncomplete: boolean;
  highestInflowMonth: { periodMonth: string; label: string; amountPaise: string } | null;
  highestOutflowMonth: { periodMonth: string; label: string; amountPaise: string } | null;
  bestNetMonth: { periodMonth: string; label: string; amountPaise: string } | null;
  worstNetMonth: { periodMonth: string; label: string; amountPaise: string } | null;
  averageMonthlyInflowPaise: string;
  averageMonthlyOutflowPaise: string;
  averageMonthlyNetPaise: string;
}

export interface CashFlowAnalyticsPayload {
  timezone: string;
  todayDateStr: string;
  filters: CashFlowFilters;
  previousRange: { startDate: string; endDate: string };
  accounts: RawAccountRow[];
  categories: RawCategoryRow[];
  metrics: PeriodMetricsSummary;
  comparisons: PeriodComparisons;
  monthlyTrends: MonthlyTrendPoint[];
  incomeAnalysis: IncomeAnalysisData;
  expenseAnalysis: ExpenseCompositionData;
  incomeCategories: CategoryCashFlowRow[];
  expenseCategories: CategoryCashFlowRow[];
  accountSummaries: AccountCashFlowRow[];
  recurringCommitments: RecurringCommitmentsData;
  savingsAnalysis: SavingsAnalysisData;
  statement: CashFlowStatementData;
  historicalComparison: HistoricalComparisonSummary;
  events: NormalizedCashFlowEvent[];
}
