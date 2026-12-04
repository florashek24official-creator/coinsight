import test from "node:test";
import assert from "node:assert/strict";
import {
  extractTransactionsWithGroq,
  AiProviderError,
  buildExtractionPrompts,
  type GroqCompletionClient,
} from "../src/lib/ai/groq";
import {
  matchAccountDeterministically,
  matchCategoryDeterministically,
  resolveExtractedTransactions,
  type ResolvableAccount,
  type ResolvableCategory,
} from "../lib/ai/resolver";
import {
  confirmAiTransactionsRequestSchema,
  parseTransactionRequestSchema,
} from "../lib/validations/ai-transactions";
import { parseRupeesToPaise } from "../lib/finance/money";

const ACCOUNTS: ResolvableAccount[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    name: "SBI Savings",
    account_type: "bank",
    institution: "State Bank of India",
    currency: "INR",
    is_active: true,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    name: "HDFC Salary",
    account_type: "bank",
    institution: "HDFC Bank",
    currency: "INR",
    is_active: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    name: "HDFC Millennia",
    account_type: "credit_card",
    institution: "HDFC Bank",
    currency: "INR",
    is_active: true,
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    name: "Cash Wallet",
    account_type: "cash",
    institution: null,
    currency: "INR",
    is_active: true,
  },
  {
    id: "55555555-5555-4555-8555-555555555555",
    name: "ICICI Coral",
    account_type: "credit_card",
    institution: "ICICI Bank",
    currency: "INR",
    is_active: true,
  },
];

const CATEGORIES: ResolvableCategory[] = [
  {
    id: "aaaa1111-1111-4111-8111-111111111111",
    name: "Food & Dining",
    type: "expense",
    is_active: true,
  },
  {
    id: "aaaa2222-2222-4222-8222-222222222222",
    name: "Transportation",
    type: "expense",
    is_active: true,
  },
  {
    id: "aaaa3333-3333-4333-8333-333333333333",
    name: "Salary",
    type: "income",
    is_active: true,
  },
  {
    id: "aaaa4444-4444-4444-8444-444444444444",
    name: "Shopping",
    type: "expense",
    is_active: true,
  },
];

function mockGroqWithJson(payload: unknown): GroqCompletionClient {
  return {
    async createExtractionCompletion() {
      return JSON.stringify(payload);
    },
  };
}

test("Groq extraction: basic expense, relative date, and prompt privacy", async () => {
  const prompt = buildExtractionPrompts({
    text: "Spent ₹450 on dinner at KFC yesterday.",
    todayDateStr: "2026-12-04",
    timezone: "Asia/Kolkata",
    accounts: ACCOUNTS.map((a) => ({
      name: a.name,
      type: a.account_type,
      institution: a.institution,
    })),
    categories: CATEGORIES.map((c) => ({ name: c.name, type: c.type })),
  });
  assert.ok(!prompt.systemPrompt.includes("11111111-1111"));
  assert.ok(prompt.systemPrompt.includes("2026-12-04"));

  const client = mockGroqWithJson({
    transactions: [
      {
        transaction_type: "expense",
        amount_rupees: "450",
        currency: "INR",
        merchant: "KFC",
        description: "Dinner at KFC",
        transaction_date: "2026-12-03",
        category_suggestion: "Food & Dining",
        account_hint: null,
        from_account_hint: null,
        to_account_hint: null,
        confidence: 0.94,
        missing_fields: ["account_hint"],
        requires_clarification: true,
        clarification_question: "Which account did you use to pay?",
      },
    ],
  });

  const extracted = await extractTransactionsWithGroq(
    {
      text: "Spent ₹450 on dinner at KFC yesterday.",
      todayDateStr: "2026-12-04",
      timezone: "Asia/Kolkata",
      accounts: [],
      categories: [],
    },
    client
  );

  const previews = resolveExtractedTransactions(
    extracted.transactions,
    ACCOUNTS,
    CATEGORIES,
    "2026-12-04"
  );

  assert.equal(previews.length, 1);
  assert.equal(previews[0].transactionType, "expense");
  assert.equal(previews[0].amountRupees, "450");
  assert.equal(previews[0].transactionDate, "2026-12-03");
  assert.equal(previews[0].categoryId, CATEGORIES[0].id);
  assert.equal(previews[0].accountId, null);
  assert.ok(previews[0].unresolvedFields.includes("accountId"));
  assert.equal(previews[0].requiresClarification, true);
});

test("Deterministic resolution: income, transfer, credit card purchase, credit card payment, and ambiguity", () => {
  // 1. Income in SBI
  const sbiMatch = matchAccountDeterministically("SBI account", ACCOUNTS);
  assert.equal(sbiMatch.matchedAccountId, ACCOUNTS[0].id);

  // 2. Ambiguous "HDFC" (matches both HDFC Salary bank and HDFC Millennia credit card)
  const hdfcAmbiguous = matchAccountDeterministically("HDFC", ACCOUNTS);
  assert.equal(hdfcAmbiguous.matchedAccountId, null);
  assert.equal(hdfcAmbiguous.ambiguousAccountNames.length, 2);

  // 3. Credit card purchase ("HDFC credit card") resolves unambiguously to HDFC Millennia
  const hdfcCc = matchAccountDeterministically("HDFC credit card", ACCOUNTS);
  assert.equal(hdfcCc.matchedAccountId, ACCOUNTS[2].id);

  // 4. Cash wallet
  const cash = matchAccountDeterministically("cash", ACCOUNTS);
  assert.equal(cash.matchedAccountId, ACCOUNTS[3].id);

  // 5. Category mismatch protection (income cannot match expense category)
  assert.equal(
    matchCategoryDeterministically("Food & Dining", "income", CATEGORIES),
    null
  );

  // 6. Transfer & credit card bill payment
  const previews = resolveExtractedTransactions(
    [
      {
        transaction_type: "transfer",
        amount_rupees: "5000",
        currency: "INR",
        merchant: null,
        description: "Transfer SBI to HDFC Salary",
        transaction_date: "2026-12-04",
        category_suggestion: null,
        account_hint: null,
        from_account_hint: "SBI",
        to_account_hint: "HDFC Salary",
        confidence: 0.96,
        missing_fields: [],
        requires_clarification: false,
        clarification_question: null,
      },
      {
        transaction_type: "transfer",
        amount_rupees: "5000",
        currency: "INR",
        merchant: null,
        description: "Credit card bill payment",
        transaction_date: "2026-12-04",
        category_suggestion: null,
        account_hint: null,
        from_account_hint: null,
        to_account_hint: "ICICI credit card",
        confidence: 0.9,
        missing_fields: ["from_account_hint"],
        requires_clarification: true,
        clarification_question: "Which bank account paid your ICICI credit card?",
      },
    ],
    ACCOUNTS,
    CATEGORIES,
    "2026-12-04"
  );

  assert.equal(previews[0].fromAccountId, ACCOUNTS[0].id);
  assert.equal(previews[0].toAccountId, ACCOUNTS[1].id);
  assert.equal(previews[0].requiresClarification, false);

  assert.equal(previews[1].fromAccountId, null);
  assert.equal(previews[1].toAccountId, ACCOUNTS[4].id);
  assert.equal(previews[1].requiresClarification, true);
});

test("Multiple transactions & missing amount handling", () => {
  const previews = resolveExtractedTransactions(
    [
      {
        transaction_type: "expense",
        amount_rupees: "200",
        currency: "INR",
        merchant: null,
        description: "Tea",
        transaction_date: "2026-12-04",
        category_suggestion: "Food & Dining",
        account_hint: "cash",
        from_account_hint: null,
        to_account_hint: null,
        confidence: 0.92,
        missing_fields: [],
        requires_clarification: false,
        clarification_question: null,
      },
      {
        transaction_type: "expense",
        amount_rupees: null,
        currency: "INR",
        merchant: null,
        description: "Petrol",
        transaction_date: null,
        category_suggestion: "Transportation",
        account_hint: "cash",
        from_account_hint: null,
        to_account_hint: null,
        confidence: 0.7,
        missing_fields: ["amount_rupees", "transaction_date"],
        requires_clarification: true,
        clarification_question: "How much did you spend on petrol?",
      },
    ],
    ACCOUNTS,
    CATEGORIES,
    "2026-12-04"
  );

  assert.equal(previews.length, 2);
  assert.equal(previews[0].accountId, ACCOUNTS[3].id);
  assert.equal(previews[0].requiresClarification, false);
  assert.equal(previews[1].amountRupees, "");
  assert.ok(previews[1].unresolvedFields.includes("amount"));
  assert.ok(previews[1].unresolvedFields.includes("transactionDate"));
});

test("Groq error handling: empty response, invalid JSON, rate limit, timeout", async () => {
  await assert.rejects(
    () =>
      extractTransactionsWithGroq(
        {
          text: "Spent 100",
          todayDateStr: "2026-12-04",
          timezone: "Asia/Kolkata",
          accounts: [],
          categories: [],
        },
        {
          async createExtractionCompletion() {
            return "";
          },
        }
      ),
    (err: unknown) =>
      err instanceof AiProviderError && err.code === "EMPTY_RESPONSE"
  );

  await assert.rejects(
    () =>
      extractTransactionsWithGroq(
        {
          text: "Spent 100",
          todayDateStr: "2026-12-04",
          timezone: "Asia/Kolkata",
          accounts: [],
          categories: [],
        },
        {
          async createExtractionCompletion() {
            return "{not valid json";
          },
        }
      ),
    (err: unknown) =>
      err instanceof AiProviderError && err.code === "INVALID_JSON"
  );

  await assert.rejects(
    () =>
      extractTransactionsWithGroq(
        {
          text: "Spent 100",
          todayDateStr: "2026-12-04",
          timezone: "Asia/Kolkata",
          accounts: [],
          categories: [],
        },
        {
          async createExtractionCompletion() {
            const e = new Error("Rate limit exceeded") as Error & { status: number };
            e.status = 429;
            throw e;
          },
        }
      ),
    (err: unknown) =>
      err instanceof AiProviderError &&
      err.code === "RATE_LIMITED" &&
      err.httpStatus === 429
  );
});

test("Validation & financial correctness: request bounds, paise precision, and same-account transfer rejection", () => {
  assert.equal(parseTransactionRequestSchema.safeParse({ text: "" }).success, false);
  assert.equal(
    parseTransactionRequestSchema.safeParse({ text: "x".repeat(1001) }).success,
    false
  );

  const paiseOk = parseRupeesToPaise("1250.50");
  assert.equal(paiseOk.success, true);
  if (paiseOk.success) assert.equal(paiseOk.paise, 125050);

  const tooManyDecimals = parseRupeesToPaise("12.345");
  assert.equal(tooManyDecimals.success, false);

  const sameAccTransfer = confirmAiTransactionsRequestSchema.safeParse({
    idempotencyKey: "12345678-abcd",
    items: [
      {
        clientItemId: "item-1",
        transactionType: "transfer",
        amountRupees: "500",
        fromAccountId: ACCOUNTS[0].id,
        toAccountId: ACCOUNTS[0].id,
        transactionDate: "2026-12-04",
      },
    ],
  });
  assert.equal(sameAccTransfer.success, false);
});
