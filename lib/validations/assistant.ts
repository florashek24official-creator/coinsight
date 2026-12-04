import { z } from "zod";
import {
  APPROVED_ROUTE_MAP,
  isApprovedInternalRoute,
} from "../../src/lib/ai/knowledge/product-overview";

export const assistantMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(2000, "Message is too long (maximum 2000 characters)."),
});

export const assistantPageContextSchema = z
  .object({
    pathname: z.string().trim().max(160).optional(),
    moduleName: z.string().trim().max(100).optional(),
    pageTitle: z.string().trim().max(200).optional(),
    availableActions: z.array(z.string().trim().max(200)).max(10).optional(),
  })
  .optional();

export const assistantChatRequestSchema = z.object({
  messages: z
    .array(assistantMessageSchema)
    .min(1, "At least one message is required.")
    .max(12, "Conversation history limit exceeded."),
  pageContext: assistantPageContextSchema,
});

export type AssistantChatRequest = z.infer<typeof assistantChatRequestSchema>;
export type AssistantChatMessage = z.infer<typeof assistantMessageSchema>;

export const groqAssistantOutputSchema = z.object({
  reply: z.string().trim().min(1).max(4000),
  suggested_follow_ups: z
    .array(z.string().trim())
    .default([])
    .transform((items) =>
      items
        .map((s) => s.slice(0, 140).trim())
        .filter((s) => s.length > 0)
        .slice(0, 3)
    ),
  navigation_routes: z
    .array(z.string().trim())
    .default([])
    .transform((items) => items.filter((s) => s.length > 0).slice(0, 3)),
});

export type GroqAssistantOutput = z.infer<typeof groqAssistantOutputSchema>;

export interface AssistantNavigationAction {
  href: string;
  label: string;
}

export interface AssistantChatResponse {
  reply: string;
  suggestedFollowUps: string[];
  navigationActions: AssistantNavigationAction[];
}

/**
 * Validates and resolves model-suggested navigation routes against the strict
 * Coinsight internal route allowlist. Unapproved or duplicate paths are dropped.
 */
export function resolveApprovedNavigationActions(
  routes: readonly string[]
): AssistantNavigationAction[] {
  const seen = new Set<string>();
  const resolved: AssistantNavigationAction[] = [];

  for (const rawPath of routes) {
    const trimmed = rawPath.trim();
    if (!isApprovedInternalRoute(trimmed) || seen.has(trimmed)) {
      continue;
    }
    const routeMeta = APPROVED_ROUTE_MAP.get(trimmed);
    if (!routeMeta) continue;
    seen.add(trimmed);
    resolved.push({
      href: routeMeta.path,
      label: routeMeta.label,
    });
    if (resolved.length >= 3) break;
  }

  return resolved;
}
