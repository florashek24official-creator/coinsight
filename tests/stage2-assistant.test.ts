import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyAssistantIntent,
  extractPeriodFromText,
  extractTargetRupees,
  normalizeSuggestedFollowUps,
} from "../src/lib/ai/assistant/intent";
import { buildAssistantSystemPrompt } from "../src/lib/ai/assistant-prompt";
import { formatPaiseToRupees, parsePaiseNumericToBigInt } from "../lib/finance/money";
import {
  computePeriodDeltaSummary,
  computeSafePercentChange,
} from "../src/lib/ai/financial/calculations";

test("Intent classification: routes pure product help without querying personal data", () => {
  const intent = classifyAssistantIntent([
    { role: "user", content: "How do I add an expense?" },
  ]);
  assert.equal(intent.category, "product_help");
  assert.equal(intent.requiresPersonalData, false);
  assert.equal(intent.requestedDomains.size, 0);
});

test("Intent classification: extracts personal finance domains, periods, and follow-ups", () => {
  const spendThisMonth = classifyAssistantIntent([
    { role: "user", content: "How much did I spend this month?" },
  ]);
  assert.equal(spendThisMonth.category, "expense_analysis");
  assert.equal(spendThisMonth.period, "this_month");
  assert.equal(spendThisMonth.requiresPersonalData, true);
  assert.equal(spendThisMonth.requestedDomains.has("cash_flow"), true);

  const followUpLastMonth = classifyAssistantIntent([
    { role: "user", content: "How much did I spend this month?" },
    { role: "assistant", content: "You spent ₹12,000.00 in December 2026." },
    { role: "user", content: "What about last month?" },
  ]);
  assert.equal(followUpLastMonth.category, "expense_analysis");
  assert.equal(followUpLastMonth.period, "last_month");
  assert.equal(followUpLastMonth.requiresPersonalData, true);

  const afford = classifyAssistantIntent([
    { role: "user", content: "Can I afford to save ₹5,000 this month?" },
  ]);
  assert.equal(afford.category, "financial_insights");
  assert.equal(afford.targetAmountRupees, 5000);
  assert.equal(afford.requestedDomains.has("cash_flow"), true);
  assert.equal(afford.requestedDomains.has("budgets"), true);
});

test("Ambiguous period detection triggers clarification hint", () => {
  const ambiguous = classifyAssistantIntent([
    { role: "user", content: "How much did I spend earlier?" },
  ]);
  assert.equal(ambiguous.period, "ambiguous");
  assert.equal(Boolean(ambiguous.clarificationHint), true);

  assert.equal(extractPeriodFromText("this week"), "this_week");
  assert.equal(extractPeriodFromText("last year"), "last_year");
  assert.equal(extractTargetRupees("save ₹12,500"), 12500);
});

test("Deterministic BigInt paise arithmetic handles zero, negative, and large values", () => {
  const zeroBaseline = computeSafePercentChange(BigInt(50000), BigInt(0));
  assert.equal(zeroBaseline, null);

  const normalPct = computeSafePercentChange(BigInt(112000), BigInt(100000));
  assert.equal(normalPct, 12);

  const delta = computePeriodDeltaSummary(BigInt(112000), BigInt(100000));
  assert.equal(delta.deltaPaise, BigInt(12000));
  assert.equal(delta.percentChange, 12);

  const largePaise = parsePaiseNumericToBigInt("900719925474099300");
  assert.equal(largePaise, BigInt("900719925474099300"));

  const negative = formatPaiseToRupees(BigInt(-250050));
  assert.equal(negative.includes("-"), true);
  assert.equal(negative.includes("2,500.50"), true);
});

test("Stage 2 system prompt includes verified financial data and read-only guardrails", () => {
  const prompt = buildAssistantSystemPrompt(
    "How much did I spend this month?",
    { pathname: "/dashboard", moduleName: "Dashboard" },
    {
      reportingPeriodLabel: "2026-12-01 to 2026-12-31",
      timezone: "Asia/Kolkata",
      hasAnyData: true,
      summaryLines: [
        "CASH FLOW & INCOME/EXPENSES (2026-12-01 to 2026-12-31):",
        "- Operating Expenses (excludes internal transfers & loan principal): ₹6,619.00",
      ],
    },
    null
  );

  assert.equal(prompt.includes("VERIFIED USER FINANCIAL DATA"), true);
  assert.equal(prompt.includes("₹6,619.00"), true);
  assert.equal(prompt.includes("Stage 1 Read-Only Boundary"), true);
  assert.equal(
    prompt.includes("Base ALL numbers strictly on the Verified User Financial Data above"),
    true
  );
});

test("normalizeSuggestedFollowUps converts assistant-voiced offers to user prompts", () => {
  const normalized = normalizeSuggestedFollowUps([
    "Would you like to see a detailed breakdown of each account?",
    "Do you want to add a new account or transfer money between accounts?",
    "Is there anything else you’d like to check on your dashboard?",
    "Check my budget performance",
  ]);

  assert.deepEqual(normalized, [
    "Show me a detailed breakdown of each account",
    "How do I add a new account or transfer money between accounts?",
    "Check my budget performance",
  ]);
});
