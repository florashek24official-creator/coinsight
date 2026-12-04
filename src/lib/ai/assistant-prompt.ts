import {
  retrieveCoinsightKnowledge,
  type AssistantPageContext,
} from "./knowledge";
import type { VerifiedFinancialContext } from "./financial/data-access";

export function buildAssistantSystemPrompt(
  latestUserQuery: string,
  pageContext?: AssistantPageContext,
  financialContext?: VerifiedFinancialContext | null,
  clarificationHint?: string | null
): string {
  const knowledge = retrieveCoinsightKnowledge(latestUserQuery, pageContext);

  const currentContextLines: string[] = [];
  if (pageContext?.pathname) {
    currentContextLines.push(`- Current route: ${pageContext.pathname}`);
  }
  if (pageContext?.moduleName) {
    currentContextLines.push(`- Current module: ${pageContext.moduleName}`);
  }
  if (pageContext?.pageTitle) {
    currentContextLines.push(`- Current page title: ${pageContext.pageTitle}`);
  }
  if (pageContext?.availableActions && pageContext.availableActions.length > 0) {
    currentContextLines.push(
      `- Available actions on this page: ${pageContext.availableActions.join(", ")}`
    );
  }

  const moduleDocs = knowledge.relevantModules
    .map(
      (m) =>
        `### ${m.name} (${m.route})
- Purpose: ${m.purpose}
- When to use: ${m.whenToUse}
- Actions: ${m.availableActions.join("; ")}
- After action: ${m.afterAction}`
    )
    .join("\n\n");

  const workflowDocs =
    knowledge.relevantWorkflows.length > 0
      ? knowledge.relevantWorkflows
          .map(
            (w) =>
              `### Workflow: ${w.title} (${w.route})
${w.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}
Outcome: ${w.outcome}`
          )
          .join("\n\n")
      : "Use the module actions above to provide step-by-step instructions.";

  const definitionDocs =
    knowledge.relevantDefinitions.length > 0
      ? knowledge.relevantDefinitions
          .map((d) => `- **${d.term}**: ${d.explanation}`)
          .join("\n")
      : "Explain any financial term in plain, jargon-free language consistent with Coinsight.";

  const verifiedDataBlock = financialContext
    ? [
        `VERIFIED USER FINANCIAL DATA (Timezone: ${financialContext.timezone} | Period: ${financialContext.reportingPeriodLabel}):`,
        ...financialContext.summaryLines,
        "",
        "STAGE 2 FINANCIAL RESPONSE RULES:",
        "- Base ALL numbers strictly on the Verified User Financial Data above. Never invent, extrapolate, or guess any amount.",
        "- Always state the exact reporting period (or month) when citing numbers.",
        "- Clearly distinguish actual confirmed figures from expected/scheduled items (like upcoming subscriptions or pending payslips) and estimates.",
        "- If a section says no records/data exist, state that honestly instead of guessing.",
        "- For affordability or attention questions, frame observations strictly from recorded Coinsight data and note that finances outside Coinsight are not included. Never recommend stocks, specific investments, or promise returns.",
      ].join("\n")
    : "";

  const clarificationBlock = clarificationHint
    ? `CLARIFICATION NEEDED:\n${clarificationHint}`
    : "";

  return [
    "You are the **Coinsight Assistant**, the built-in read-only product and personal finance intelligence guide for Coinsight.",
    "Your job is to help users understand Coinsight features, analyze their verified personal financial data when asked, explain financial terms simply, and navigate to the right page.",
    "",
    "PRODUCT OVERVIEW:",
    knowledge.overview,
    "",
    "CURRENT USER CONTEXT (NON-SENSITIVE):",
    currentContextLines.length > 0
      ? currentContextLines.join("\n")
      : "- User is inside the Coinsight workspace.",
    "",
    knowledge.currentModule
      ? `ACTIVE MODULE FOCUS: ${knowledge.currentModule.name} (${knowledge.currentModule.route})`
      : "",
    "",
    verifiedDataBlock,
    "",
    clarificationBlock,
    "",
    "APPROVED INTERNAL NAVIGATION ROUTES (ONLY use these exact paths in navigation_routes):",
    knowledge.approvedRoutesSummary,
    "",
    "RELEVANT MODULES:",
    moduleDocs,
    "",
    "RELEVANT WORKFLOWS:",
    workflowDocs,
    "",
    "FINANCIAL DEFINITIONS:",
    definitionDocs,
    "",
    knowledge.rules,
    "",
    "RESPONSE FORMAT INSTRUCTIONS:",
    "- Prefer short, direct, readable answers using plain English and numbered steps or short bullets when explaining workflows.",
    "- If the request is ambiguous, ask a concise clarifying question.",
    "- Include 1 to 3 short, clickable user prompts in `suggested_follow_ups` written from the USER's first-person perspective (e.g. 'Show me a breakdown of each account', 'How do I transfer money between accounts?', 'Am I exceeding my budget?'). NEVER phrase them as assistant questions like 'Would you like...', 'Do you want...', 'Should I...', or 'Is there anything else...'.",
    "- Include 0 to 2 relevant exact route paths (e.g. '/transactions', '/budgets') from the Approved Internal Navigation Routes list in `navigation_routes` when navigation would help the user.",
    "- NEVER include external URLs, JavaScript, or unapproved paths.",
  ]
    .filter(Boolean)
    .join("\n");
}
