import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCashFlowAnalyticsPayload,
  buildReversedTransactionIdSet,
  computeComparisonDelta,
  enumerateMonths,
  generateCashFlowStatementCsv,
  getDateRangeForPreset,
  getPreviousEquivalentRange,
} from "../lib/cash-flow/engine";
import { formatPaiseToRupees } from "../lib/finance/money";
import type {
  RawAccountRow,
  RawCategoryRow,
  RawLinkMaps,
  RawLoanPrincipalMovementRow,
  RawTransactionRow,
  RawTransferRow,
} from "../lib/cash-flow/types";

const USER_ID = "00000000-0000-0000-0000-000000000001";
const ACC_BANK = "10000000-0000-0000-0000-000000000001";
const ACC_WALLET = "10000000-0000-0000-0000-000000000002";
const CAT_SALARY = "20000000-0000-0000-0000-000000000001";
const CAT_FOOD = "20000000-0000-0000-0000-000000000002";
const CAT_SUB = "20000000-0000-0000-0000-000000000003";
const CAT_INT = "20000000-0000-0000-0000-000000000004";

const BASE_CATEGORIES: RawCategoryRow[] = [
  { id: CAT_SALARY, name: "Salary", type: "income", icon: null, color: "#10b981" },
  { id: CAT_FOOD, name: "Food & Dining", type: "expense", icon: null, color: "#f43f5e" },
  { id: CAT_SUB, name: "Subscriptions", type: "expense", icon: null, color: "#8b5cf6" },
  { id: CAT_INT, name: "Interest Paid", type: "expense", icon: null, color: "#f59e0b" },
];

function emptyLinks(): RawLinkMaps {
  return {
    salaryTxIds: new Set<string>(),
    bonusTxIds: new Set<string>(),
    epfWithdrawalTxIds: new Set<string>(),
    subscriptionTxIds: new Set<string>(),
    loanInterestIncomeTxIds: new Set<string>(),
    loanInterestExpenseTxIds: new Set<string>(),
    reversedRepaymentIds: new Set<string>(),
  };
}

test("Date boundary helpers: monthly, quarterly, annual, and leap-year Feb", () => {
  const febLeap = getDateRangeForPreset("this_month", "2024-02-15");
  assert.deepEqual(febLeap, { startDate: "2024-02-01", endDate: "2024-02-29" });

  const q1 = getDateRangeForPreset("this_quarter", "2026-02-10");
  assert.deepEqual(q1, { startDate: "2026-01-01", endDate: "2026-03-31" });

  const prevQ = getDateRangeForPreset("last_quarter", "2026-02-10");
  assert.deepEqual(prevQ, { startDate: "2025-10-01", endDate: "2025-12-31" });

  const yr = getDateRangeForPreset("this_year", "2026-12-04");
  assert.deepEqual(yr, { startDate: "2026-01-01", endDate: "2026-12-31" });

  const prevCustom = getPreviousEquivalentRange("custom", "2026-03-11", "2026-03-20");
  assert.deepEqual(prevCustom, { startDate: "2026-03-01", endDate: "2026-03-10" });

  assert.deepEqual(enumerateMonths("2026-11-01", "2027-01-31"), [
    "2026-11",
    "2026-12",
    "2027-01",
  ]);
});

test("Percentage change handles zero previous periods without NaN/Infinity", () => {
  const zeroToZero = computeComparisonDelta(BigInt(0), BigInt(0));
  assert.equal(zeroToZero.changePercent, 0);
  assert.equal(zeroToZero.isPreviousZero, true);
  assert.equal(zeroToZero.direction, "flat");

  const zeroToPositive = computeComparisonDelta(BigInt(50000), BigInt(0));
  assert.equal(zeroToPositive.changePercent, null);
  assert.equal(zeroToPositive.isPreviousZero, true);
  assert.equal(zeroToPositive.direction, "up");

  const growth = computeComparisonDelta(BigInt(125000), BigInt(100000));
  assert.equal(growth.changePercent, 25);
  assert.equal(growth.deltaPaise, "25000");
});

test("Currency formatting and BigInt paise precision for large values (> MAX_SAFE_INTEGER)", () => {
  const huge = "900719925474099300"; // > Number.MAX_SAFE_INTEGER
  assert.equal(formatPaiseToRupees(huge), "₹9,00,71,99,25,47,40,993.00");
});

test("Core Cash Flow Engine: Operating, Financing, Transfers, Reversals, EPF, and Reconciliation", () => {
  // Scenario in 2026-12:
  // Opening balances on 2026-12-01: Bank = 100,000.00 (10,000,000 paise), Wallet = 10,000.00 (1,000,000 paise)
  // Events in Dec 2026:
  // 1. Salary received: +80,000.00 (8,000,000) -> Operating Inflow
  // 2. Ordinary Food expense: -5,000.00 (500,000) -> Operating Outflow
  // 3. Subscription payment: -1,000.00 (100,000) -> Operating Outflow (recurring)
  // 4. Loan borrowed disbursement: +50,000.00 (5,000,000) -> Financing Inflow
  // 5. Loan principal repaid: -10,000.00 (1,000,000) -> Financing Outflow
  // 6. Loan interest paid: -1,500.00 (150,000) -> Operating Outflow
  // 7. Internal transfer Bank -> Wallet: 3,000.00 (300,000) -> Excluded from consolidated net!
  // 8. Reversed salary payment (+20,000) + compensating reversal (-20,000) -> Both excluded!
  // 9. EPF contribution (1,800 employee + 1,800 employer) -> Non-liquid, excluded from bank cash flow!
  // 10. Unpaid generated salary period (75,000) -> Excluded from actual cash flow!

  const transactions: RawTransactionRow[] = [
    {
      id: "tx-sal-1",
      user_id: USER_ID,
      account_id: ACC_BANK,
      category_id: CAT_SALARY,
      type: "income",
      amount: 8000000,
      description: "Salary credit: Acme (2026-12)",
      merchant: "Acme",
      transaction_date: "2026-12-01",
      notes: null,
      source: "manual",
      reversal_of_transaction_id: null,
      created_at: "2026-12-01T00:00:00Z",
    },
    {
      id: "tx-food-1",
      user_id: USER_ID,
      account_id: ACC_WALLET,
      category_id: CAT_FOOD,
      type: "expense",
      amount: 500000,
      description: "Groceries",
      merchant: "FreshMart",
      transaction_date: "2026-12-02",
      notes: null,
      source: "manual",
      reversal_of_transaction_id: null,
      created_at: "2026-12-02T00:00:00Z",
    },
    {
      id: "tx-sub-1",
      user_id: USER_ID,
      account_id: ACC_BANK,
      category_id: CAT_SUB,
      type: "expense",
      amount: 100000,
      description: "Cloud Hosting",
      merchant: "CloudHost",
      transaction_date: "2026-12-03",
      notes: null,
      source: "manual",
      reversal_of_transaction_id: null,
      created_at: "2026-12-03T00:00:00Z",
    },
    {
      id: "tx-int-1",
      user_id: USER_ID,
      account_id: ACC_BANK,
      category_id: CAT_INT,
      type: "expense",
      amount: 150000,
      description: "Loan interest",
      merchant: "Bank",
      transaction_date: "2026-12-04",
      notes: null,
      source: "manual",
      reversal_of_transaction_id: null,
      created_at: "2026-12-04T00:00:00Z",
    },
    // Reversed pair
    {
      id: "tx-rev-orig",
      user_id: USER_ID,
      account_id: ACC_BANK,
      category_id: CAT_SALARY,
      type: "income",
      amount: 2000000,
      description: "Erroneous salary",
      merchant: null,
      transaction_date: "2026-12-02",
      notes: null,
      source: "manual",
      reversal_of_transaction_id: null,
      created_at: "2026-12-02T00:00:00Z",
    },
    {
      id: "tx-rev-comp",
      user_id: USER_ID,
      account_id: ACC_BANK,
      category_id: null,
      type: "expense",
      amount: 2000000,
      description: "Salary payment reversal",
      merchant: null,
      transaction_date: "2026-12-02",
      notes: null,
      source: "manual",
      reversal_of_transaction_id: "tx-rev-orig",
      created_at: "2026-12-02T01:00:00Z",
    },
  ];

  const transfers: RawTransferRow[] = [
    {
      id: "tr-1",
      user_id: USER_ID,
      from_account_id: ACC_BANK,
      to_account_id: ACC_WALLET,
      currency: "INR",
      amount: 300000,
      transfer_date: "2026-12-02",
      description: "Wallet topup",
      notes: null,
      created_at: "2026-12-02T00:00:00Z",
    },
  ];

  const loanPrincipalMovements: RawLoanPrincipalMovementRow[] = [
    {
      id: "pm-1",
      loan_id: "loan-1",
      user_id: USER_ID,
      account_id: ACC_BANK,
      movement_type: "disbursement",
      direction: "inflow",
      amount: 5000000,
      movement_date: "2026-12-01",
      repayment_id: null,
      notes: null,
      loan_type: "borrowed",
      contact_name: "HDFC Loan",
    },
    {
      id: "pm-2",
      loan_id: "loan-1",
      user_id: USER_ID,
      account_id: ACC_BANK,
      movement_type: "repayment",
      direction: "outflow",
      amount: 1000000,
      movement_date: "2026-12-04",
      repayment_id: "rep-1",
      notes: null,
      loan_type: "borrowed",
      contact_name: "HDFC Loan",
    },
  ];

  // Live balances:
  // Bank = 10,000,000 + 8,000,000 - 100,000 - 150,000 - 300,000 + 5,000,000 - 1,000,000 = 21,450,000
  // Wallet = 1,000,000 - 500,000 + 300,000 = 800,000
  const accounts: RawAccountRow[] = [
    {
      account_id: ACC_BANK,
      account_name: "Primary Bank",
      account_type: "bank",
      currency: "INR",
      is_active: true,
      opening_balance: 10000000,
      current_balance: "21450000",
    },
    {
      account_id: ACC_WALLET,
      account_name: "Cash Wallet",
      account_type: "wallet",
      currency: "INR",
      is_active: true,
      opening_balance: 1000000,
      current_balance: "800000",
    },
  ];

  const links = emptyLinks();
  links.salaryTxIds.add("tx-sal-1");
  links.subscriptionTxIds.add("tx-sub-1");
  links.loanInterestExpenseTxIds.add("tx-int-1");

  const payload = buildCashFlowAnalyticsPayload({
    timezone: "Asia/Kolkata",
    todayDateStr: "2026-12-04",
    filters: {
      preset: "this_month",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      accountIds: [],
      accountType: "all",
      categoryId: "all",
      flowType: "all",
      classification: "all",
    },
    accounts,
    categories: BASE_CATEGORIES,
    transactions,
    transfers,
    loanPrincipalMovements,
    links,
    unpaidSalaryPeriods: [
      {
        id: "sp-unpaid",
        period_month: "2026-12",
        expected_payday: "2026-12-31",
        company_name: "Acme",
        outstanding_paise: 7500000,
        receiving_account_id: ACC_BANK,
        status: "generated",
      },
    ],
    pendingBonuses: [],
    subscriptions: [],
    activeLoans: [],
    savingsGoals: [],
    savingsGoalEntries: [],
    epfAccounts: [{ epf_account_id: "epf-1", total_current_balance_paise: 360000 }],
    epfContributions: [
      {
        contribution_month: "2026-12",
        employee_share_paise: 180000,
        employer_share_paise: 180000,
        vpf_share_paise: 0,
      },
    ],
    epfInterests: [],
  });

  // 1. Reversed pair excluded
  assert.equal(buildReversedTransactionIdSet(transactions).size, 2);

  // 2. Operating inflows = 8,000,000 (salary only; reversed excluded; unpaid period excluded; EPF excluded)
  assert.equal(payload.metrics.operatingInflowsPaise, "8000000");

  // 3. Operating outflows = 500,000 + 100,000 + 150,000 = 750,000 (loan principal excluded!)
  assert.equal(payload.metrics.operatingOutflowsPaise, "750000");

  // 4. Net Operating Cash Flow = 7,250,000
  assert.equal(payload.metrics.netOperatingCashFlowPaise, "7250000");

  // 5. Financing inflows = 5,000,000; Financing outflows = 1,000,000
  assert.equal(payload.metrics.financingInflowsPaise, "5000000");
  assert.equal(payload.metrics.financingOutflowsPaise, "1000000");

  // 6. Consolidated Inflows = 13,000,000; Outflows = 1,750,000; Net Cash Flow = 11,250,000 (Transfer excluded!)
  assert.equal(payload.metrics.totalInflowsPaise, "13000000");
  assert.equal(payload.metrics.totalOutflowsPaise, "1750000");
  assert.equal(payload.metrics.netCashFlowPaise, "11250000");

  // 7. Opening (11,000,000) + Net (11,250,000) = Closing (22,250,000) & Reconciles!
  assert.equal(payload.metrics.openingLiquidBalancePaise, "11000000");
  assert.equal(payload.metrics.closingLiquidBalancePaise, "22250000");
  assert.equal(payload.metrics.reconciledWithAccounts, true);

  // 8. Savings rate = 7,250,000 / 8,000,000 = 90.6%
  assert.equal(payload.savingsAnalysis.operatingCashRetainedPaise, "7250000");
  assert.equal(payload.savingsAnalysis.savingsRatePercent, 90.6);
  // EPF kept separate
  assert.equal(payload.savingsAnalysis.epfTotalCorpusPaise, "360000");

  // 9. Single-account subset includes boundary transfer!
  const walletOnly = buildCashFlowAnalyticsPayload({
    timezone: "Asia/Kolkata",
    todayDateStr: "2026-12-04",
    filters: {
      preset: "this_month",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      accountIds: [ACC_WALLET],
      accountType: "all",
      categoryId: "all",
      flowType: "all",
      classification: "all",
    },
    accounts,
    categories: BASE_CATEGORIES,
    transactions,
    transfers,
    loanPrincipalMovements,
    links,
    unpaidSalaryPeriods: [],
    pendingBonuses: [],
    subscriptions: [],
    activeLoans: [],
    savingsGoals: [],
    savingsGoalEntries: [],
    epfAccounts: [],
    epfContributions: [],
    epfInterests: [],
  });
  // Wallet opening = 1,000,000; +300,000 transfer in; -500,000 food => closing = 800,000
  assert.equal(walletOnly.metrics.openingLiquidBalancePaise, "1000000");
  assert.equal(walletOnly.metrics.closingLiquidBalancePaise, "800000");
  assert.equal(walletOnly.metrics.reconciledWithAccounts, true);

  // 10. CSV Export contains expected statement lines
  const csv = generateCashFlowStatementCsv(payload.statement);
  assert.ok(csv.includes("Salary & Wages Received"));
  assert.ok(csv.includes("Closing Liquid Balance"));
});
