import type { AssistantChatMessage } from "../../../../lib/validations/assistant";
import type { AssistantPageContext } from "../knowledge";

export type AssistantIntentCategory =
  | "account_overview"
  | "income_analysis"
  | "expense_analysis"
  | "category_analysis"
  | "budget_analysis"
  | "savings_analysis"
  | "subscription_analysis"
  | "loan_debt_analysis"
  | "salary_employment_analysis"
  | "epf_analysis"
  | "cash_flow_analysis"
  | "period_comparison"
  | "financial_insights"
  | "product_help"
  | "ambiguous";

export type ExtractedPeriod =
  | "this_month"
  | "last_month"
  | "this_week"
  | "this_quarter"
  | "last_quarter"
  | "this_year"
  | "last_year"
  | "ambiguous";

export interface ClassifiedAssistantIntent {
  category: AssistantIntentCategory;
  period: ExtractedPeriod;
  compareWithPrevious: boolean;
  requiresPersonalData: boolean;
  targetAmountRupees: number | null;
  requestedDomains: Set<
    | "accounts"
    | "cash_flow"
    | "budgets"
    | "savings"
    | "subscriptions"
    | "loans"
    | "employment"
    | "epf"
    | "weekly_expenses"
    | "comparison"
  >;
  clarificationHint: string | null;
}

const PRODUCT_HELP_PATTERNS = [
  /^how do i\b/i,
  /^how to\b/i,
  /^where (can i|do i|is)\b/i,
  /^what can i do on this page\b/i,
  /^explain this feature\b/i,
  /^what is the difference between\b/i,
  /^what does .* mean\b/i,
  /^what is net worth\b/i,
  /^what is available balance\b/i,
  /^what is the purpose of\b/i,
  /^how does .* work\b/i,
];

const PERSONAL_POSSESSIVE_PATTERN =
  /\b(my|i|me|mine|am i|did i|have i|can i afford|this month|last month|this week|this year|last year|coming up|upcoming|exceeding|overspending|pay attention)\b/i;

export function extractPeriodFromText(text: string): ExtractedPeriod {
  const lower = text.toLowerCase();
  if (/\b(this week|past 7 days|last 7 days|7 days)\b/.test(lower)) {
    return "this_week";
  }
  if (/\b(last month|previous month|prior month)\b/.test(lower)) {
    return "last_month";
  }
  if (/\b(this month|current month)\b/.test(lower)) {
    return "this_month";
  }
  if (/\b(last quarter|previous quarter)\b/.test(lower)) {
    return "last_quarter";
  }
  if (/\b(this quarter|current quarter)\b/.test(lower)) {
    return "this_quarter";
  }
  if (/\b(last year|previous year)\b/.test(lower)) {
    return "last_year";
  }
  if (/\b(this year|ytd|year to date|current year)\b/.test(lower)) {
    return "this_year";
  }
  if (/\b(earlier|before|some time ago|recently|lately)\b/.test(lower)) {
    return "ambiguous";
  }
  return "this_month";
}

export function extractTargetRupees(text: string): number | null {
  const m = text.match(/₹\s*([\d,]+(?:\.\d{1,2})?)|\b([\d,]{3,}(?:\.\d{1,2})?)\b/);
  if (!m) return null;
  const raw = (m[1] ?? m[2] ?? "").replace(/,/g, "");
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function classifyAssistantIntent(
  messages: readonly AssistantChatMessage[],
  pageContext?: AssistantPageContext
): ClassifiedAssistantIntent {
  const latestUser = [...messages].reverse().find((m) => m.role === "user");
  const query = (latestUser?.content ?? "").trim();
  const lower = query.toLowerCase();

  // Check prior user message for conversational follow-up resolution
  const priorUsers = messages.filter((m) => m.role === "user");
  const previousUserQuery =
    priorUsers.length >= 2 ? priorUsers[priorUsers.length - 2]?.content ?? "" : "";
  const isFollowUp =
    priorUsers.length >= 2 &&
    (/^(what about|how about|and |which |compare|why|what was|same for)\b/i.test(lower) ||
      lower.split(/\s+/).length <= 5);

  const effectiveText = isFollowUp ? `${previousUserQuery} ${query}` : query;
  const effectiveLower = effectiveText.toLowerCase();

  const isExplicitProductHelp =
    PRODUCT_HELP_PATTERNS.some((re) => re.test(lower)) &&
    !/\b(my|did i|have i|am i|how much did i|how much have i)\b/i.test(lower);

  const hasPersonalSignal = PERSONAL_POSSESSIVE_PATTERN.test(effectiveLower);

  const requestedDomains: ClassifiedAssistantIntent["requestedDomains"] = new Set();

  if (isExplicitProductHelp) {
    return {
      category: "product_help",
      period: "this_month",
      compareWithPrevious: false,
      requiresPersonalData: false,
      targetAmountRupees: null,
      requestedDomains,
      clarificationHint: null,
    };
  }

  let period = extractPeriodFromText(query);
  if (period === "this_month" && isFollowUp && !/\b(this month|current month)\b/i.test(lower)) {
    const prevPeriod = extractPeriodFromText(previousUserQuery);
    if (prevPeriod !== "this_month") {
      period = prevPeriod;
    }
  }

  const compareWithPrevious =
    /\b(compare|comparison|vs|versus|increase|increased|decrease|decreased|more than|less than|change|trend)\b/i.test(
      effectiveLower
    );

  const targetAmountRupees = extractTargetRupees(query);

  // Domain & intent detection
  let category: AssistantIntentCategory = "product_help";

  if (/\b(afford|pay attention|financial health|financial areas|financial position|overview|recommend|advice|insight)\b/i.test(effectiveLower)) {
    category = "financial_insights";
    requestedDomains.add("accounts");
    requestedDomains.add("cash_flow");
    requestedDomains.add("budgets");
    requestedDomains.add("subscriptions");
    requestedDomains.add("loans");
    requestedDomains.add("savings");
    requestedDomains.add("comparison");
  } else if (compareWithPrevious) {
    category = "period_comparison";
    requestedDomains.add("comparison");
    requestedDomains.add("cash_flow");
  } else if (/\b(epf|provident fund|pf contribution|retirement corpus)\b/i.test(effectiveLower)) {
    category = "epf_analysis";
    requestedDomains.add("epf");
  } else if (/\b(salary|payslip|payroll|employer|bonus|take[- ]home|ctc)\b/i.test(effectiveLower)) {
    category = "salary_employment_analysis";
    requestedDomains.add("employment");
  } else if (/\b(loan|loans|debt|owe|lent|borrowed|repayment|repaid|overdue loan)\b/i.test(effectiveLower)) {
    category = "loan_debt_analysis";
    requestedDomains.add("loans");
  } else if (/\b(subscription|subscriptions|upcoming payment|upcoming bill|renewal|renewals|recurring)\b/i.test(effectiveLower)) {
    category = "subscription_analysis";
    requestedDomains.add("subscriptions");
  } else if (/\b(budget|budgets|overspending|exceeding|over limit|remaining budget)\b/i.test(effectiveLower)) {
    category = "budget_analysis";
    requestedDomains.add("budgets");
    requestedDomains.add("cash_flow");
  } else if (/\b(savings goal|goals|saved toward|goal progress|how much did i save|how much have i saved)\b/i.test(effectiveLower)) {
    category = "savings_analysis";
    requestedDomains.add("savings");
    requestedDomains.add("cash_flow");
  } else if (/\b(account|accounts|bank|credit card|wallet|net worth|across all my accounts|highest balance)\b/i.test(effectiveLower)) {
    category = "account_overview";
    requestedDomains.add("accounts");
  } else if (/\b(category|categories|most of my money|highest expense|biggest expense|where.*money going|spend the most)\b/i.test(effectiveLower)) {
    category = "category_analysis";
    requestedDomains.add("cash_flow");
  } else if (/\b(cash flow|operating|financing|inflow|outflow|leftover|saved this month)\b/i.test(effectiveLower)) {
    category = "cash_flow_analysis";
    requestedDomains.add("cash_flow");
  } else if (/\b(earn|earned|income|received)\b/i.test(effectiveLower)) {
    category = "income_analysis";
    requestedDomains.add("cash_flow");
  } else if (/\b(spend|spent|spending|expense|expenses)\b/i.test(effectiveLower)) {
    category = "expense_analysis";
    if (period === "this_week") {
      requestedDomains.add("weekly_expenses");
    } else {
      requestedDomains.add("cash_flow");
    }
  } else if (hasPersonalSignal && pageContext?.pathname) {
    // Use current page context to interpret ambiguous personal questions
    const p = pageContext.pathname;
    if (p.startsWith("/accounts")) {
      category = "account_overview";
      requestedDomains.add("accounts");
    } else if (p.startsWith("/budgets")) {
      category = "budget_analysis";
      requestedDomains.add("budgets");
    } else if (p.startsWith("/savings-goals")) {
      category = "savings_analysis";
      requestedDomains.add("savings");
    } else if (p.startsWith("/subscriptions")) {
      category = "subscription_analysis";
      requestedDomains.add("subscriptions");
    } else if (p.startsWith("/loans")) {
      category = "loan_debt_analysis";
      requestedDomains.add("loans");
    } else if (p.startsWith("/employment")) {
      category = "salary_employment_analysis";
      requestedDomains.add("employment");
      requestedDomains.add("epf");
    } else {
      category = "cash_flow_analysis";
      requestedDomains.add("cash_flow");
    }
  }

  const requiresPersonalData = requestedDomains.size > 0;
  const clarificationHint =
    period === "ambiguous" && requiresPersonalData
      ? "The user's time period is vague ('earlier'/'recently'). Ask one concise clarifying question asking which month or date range they mean (e.g., this month, last month, or this year)."
      : null;

  return {
    category,
    period,
    compareWithPrevious,
    requiresPersonalData,
    targetAmountRupees,
    requestedDomains,
    clarificationHint,
  };
}

/**
 * Converts any assistant-voiced follow-up offers (e.g. "Would you like to see...?")
 * into clean first-person user prompts and removes generic conversational filler.
 */
export function normalizeSuggestedFollowUps(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of items) {
    let text = raw.trim().replace(/\s+/g, " ");
    if (!text) continue;

    // Drop generic conversational closers that aren't useful as prompts
    if (
      /^(is there anything else|anything else|can i help you with anything else|let me know if)/i.test(
        text
      )
    ) {
      continue;
    }

    const hadAssistantOfferPrefix =
      /^(would you like(?: me)? to|do you want(?: me)? to|shall i|should i|want me to|can i)\s+/i.test(
        text
      );

    if (hadAssistantOfferPrefix) {
      text = text
        .replace(
          /^(would you like(?: me)? to|do you want(?: me)? to|shall i|should i|want me to|can i)\s+/i,
          ""
        )
        .replace(/\?+$/, "")
        .trim();

      // Convert second-person possessives to first-person
      text = text
        .replace(/\byour\b/gi, "my")
        .replace(/\byou\b/gi, "me");

      // Normalize "see ..." -> "Show me ..."
      if (/^see\s+/i.test(text)) {
        text = `Show me ${text.slice(4)}`;
      } else if (/^(add|create|transfer|record|set up|link|update)\s+/i.test(text)) {
        text = `How do I ${text.charAt(0).toLowerCase()}${text.slice(1)}?`;
      } else if (text.length > 0) {
        text = `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
      }
    }

    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(text);
    if (result.length >= 3) break;
  }

  return result;
}
