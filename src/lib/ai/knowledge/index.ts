import { APPROVED_ROUTES, PRODUCT_OVERVIEW } from "./product-overview";
import { MODULES_KNOWLEDGE, type ModuleKnowledge } from "./modules";
import { WORKFLOWS_KNOWLEDGE, type WorkflowGuide } from "./workflows";
import {
  BUSINESS_AND_ACCURACY_RULES,
  FINANCIAL_DEFINITIONS,
  type FinancialDefinition,
} from "./financial-definitions";

export interface AssistantPageContext {
  pathname?: string;
  moduleName?: string;
  pageTitle?: string;
  availableActions?: string[];
}

function scoreMatch(text: string, keywords: readonly string[]): number {
  const lower = text.toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    if (lower.includes(kw.toLowerCase())) {
      score += kw.includes(" ") ? 3 : 2;
    }
  }
  return score;
}

/**
 * Retrieves the most relevant Coinsight product knowledge for the user's query
 * and current page context while keeping prompt size compact.
 */
export function retrieveCoinsightKnowledge(
  query: string,
  pageContext?: AssistantPageContext
): {
  overview: string;
  currentModule: ModuleKnowledge | null;
  relevantModules: ModuleKnowledge[];
  relevantWorkflows: WorkflowGuide[];
  relevantDefinitions: FinancialDefinition[];
  rules: string;
  approvedRoutesSummary: string;
} {
  const pathname = pageContext?.pathname ?? "";
  const currentModule =
    MODULES_KNOWLEDGE.find(
      (m) => pathname === m.route || (m.route !== "/dashboard" && pathname.startsWith(m.route))
    ) ?? null;

  const combinedQuery = `${query} ${pageContext?.moduleName ?? ""} ${pageContext?.pageTitle ?? ""}`;

  const rankedModules = MODULES_KNOWLEDGE.map((m) => ({
    item: m,
    score:
      scoreMatch(combinedQuery, m.keywords) +
      (currentModule?.id === m.id ? 4 : 0),
  }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((entry) => entry.item);

  const relevantWorkflows = WORKFLOWS_KNOWLEDGE.map((w) => ({
    item: w,
    score:
      scoreMatch(combinedQuery, w.keywords) +
      (currentModule && w.route === currentModule.route ? 2 : 0),
  }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.item);

  const relevantDefinitions = FINANCIAL_DEFINITIONS.map((d) => ({
    item: d,
    score: scoreMatch(combinedQuery, d.aliases),
  }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.item);

  const approvedRoutesSummary = APPROVED_ROUTES.map(
    (r) => `- ${r.path} (${r.label}): ${r.summary}`
  ).join("\n");

  return {
    overview: PRODUCT_OVERVIEW,
    currentModule,
    relevantModules: rankedModules,
    relevantWorkflows,
    relevantDefinitions,
    rules: BUSINESS_AND_ACCURACY_RULES,
    approvedRoutesSummary,
  };
}
