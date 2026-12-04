import OpenAI from "openai";
import {
  aiExtractionResponseSchema,
  type AiExtractionResponse,
} from "../../../lib/validations/ai-transactions";
import {
  groqAssistantOutputSchema,
  type AssistantChatMessage,
  type GroqAssistantOutput,
} from "../../../lib/validations/assistant";

export const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
export const GROQ_MODEL = "openai/gpt-oss-20b";

export interface GroqContextAccount {
  name: string;
  type: string;
  institution: string | null;
}

export interface GroqContextCategory {
  name: string;
  type: "income" | "expense";
}

export interface ExtractTransactionsParams {
  text: string;
  todayDateStr: string;
  timezone: string;
  accounts: GroqContextAccount[];
  categories: GroqContextCategory[];
}

export type AiProviderErrorCode =
  | "MISSING_API_KEY"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "EMPTY_RESPONSE"
  | "INVALID_JSON"
  | "INVALID_SCHEMA"
  | "PROVIDER_ERROR";

export class AiProviderError extends Error {
  readonly code: AiProviderErrorCode;
  readonly httpStatus: number;

  constructor(code: AiProviderErrorCode, message: string, httpStatus: number) {
    super(message);
    this.name = "AiProviderError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface GroqCompletionClient {
  createExtractionCompletion(params: {
    systemPrompt: string;
    userPrompt: string;
  }): Promise<string | null | undefined>;
}

const EXTRACTION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["transactions"],
  properties: {
    transactions: {
      type: "array",
      minItems: 1,
      maxItems: 10,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "transaction_type",
          "amount_rupees",
          "currency",
          "merchant",
          "description",
          "transaction_date",
          "category_suggestion",
          "account_hint",
          "from_account_hint",
          "to_account_hint",
          "confidence",
          "missing_fields",
          "requires_clarification",
          "clarification_question",
        ],
        properties: {
          transaction_type: {
            type: "string",
            enum: ["income", "expense", "transfer", "unknown"],
          },
          amount_rupees: { type: ["string", "null"] },
          currency: { type: "string" },
          merchant: { type: ["string", "null"] },
          description: { type: ["string", "null"] },
          transaction_date: { type: ["string", "null"] },
          category_suggestion: { type: ["string", "null"] },
          account_hint: { type: ["string", "null"] },
          from_account_hint: { type: ["string", "null"] },
          to_account_hint: { type: ["string", "null"] },
          confidence: { type: "number" },
          missing_fields: {
            type: "array",
            items: { type: "string" },
          },
          requires_clarification: { type: "boolean" },
          clarification_question: { type: ["string", "null"] },
        },
      },
    },
  },
} as const;

function createDefaultGroqClient(): GroqCompletionClient {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new AiProviderError(
      "MISSING_API_KEY",
      "AI Transaction Entry is not configured on the server.",
      503
    );
  }

  const client = new OpenAI({
    apiKey,
    baseURL: GROQ_BASE_URL,
    timeout: 15_000,
    maxRetries: 1,
  });

  return {
    async createExtractionCompletion({ systemPrompt, userPrompt }) {
      const response = await client.chat.completions.create({
        model: GROQ_MODEL,
        temperature: 0.1,
        max_tokens: 1500,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "transaction_extraction",
            strict: true,
            schema: EXTRACTION_JSON_SCHEMA as unknown as Record<string, unknown>,
          },
        },
      });

      return response.choices?.[0]?.message?.content;
    },
  };
}

export function buildExtractionPrompts(params: ExtractTransactionsParams): {
  systemPrompt: string;
  userPrompt: string;
} {
  const accountLines =
    params.accounts.length > 0
      ? params.accounts
          .map(
            (a) =>
              `- ${a.name} (type: ${a.type}${a.institution ? `, institution: ${a.institution}` : ""})`
          )
          .join("\n")
      : "- None configured";

  const categoryLines =
    params.categories.length > 0
      ? params.categories.map((c) => `- ${c.name} (${c.type})`).join("\n")
      : "- None configured";

  const systemPrompt = [
    "You are a precise financial transaction extraction engine for Coinsight (INR personal finance).",
    `Current reference date in user's timezone (${params.timezone}): ${params.todayDateStr}.`,
    "",
    "Permitted user accounts (names/types only — do NOT output database IDs):",
    accountLines,
    "",
    "Permitted user categories (names/types only — do NOT output database IDs):",
    categoryLines,
    "",
    "STRICT EXTRACTION RULES:",
    "1. Extract one or more transactions from the user's text into the JSON schema.",
    "2. Never invent an amount, account, category, merchant, or unspecified date. Use null when unknown.",
    "3. amount_rupees must be a plain positive decimal string like '450' or '1250.50' (no currency symbol or commas), or null if not stated.",
    "4. Resolve relative dates ('today', 'yesterday', '2 days ago') to YYYY-MM-DD using the reference date. If no date is mentioned at all, set transaction_date to null and include 'transaction_date' in missing_fields.",
    "5. Classify transaction_type accurately:",
    "   - 'expense': purchases, bills, dining, credit card purchases (e.g. 'Spent ₹2500 on Amazon using HDFC credit card' -> expense, account_hint: 'HDFC credit card').",
    "   - 'income': salary, freelance, cashback, refunds, interest received.",
    "   - 'transfer': moving money between user's own accounts OR paying a credit card bill (e.g. 'Paid ₹5000 towards my ICICI credit card' -> transfer, to_account_hint: 'ICICI credit card', from_account_hint: null if source not stated).",
    "   - 'unknown': if ambiguous whether it is income, expense, or transfer (do not guess).",
    "6. Never classify a transfer or credit card bill payment as 'expense' or 'income'.",
    "7. If required details (like amount, or source/destination for transfer) are missing or ambiguous, set requires_clarification=true, list them in missing_fields, and write a concise clarification_question.",
    "8. Suggest category_suggestion using the closest permitted category name when obvious, else null.",
  ].join("\n");

  return {
    systemPrompt,
    userPrompt: params.text,
  };
}

export async function extractTransactionsWithGroq(
  params: ExtractTransactionsParams,
  injectedClient?: GroqCompletionClient
): Promise<AiExtractionResponse> {
  const client = injectedClient ?? createDefaultGroqClient();
  const { systemPrompt, userPrompt } = buildExtractionPrompts(params);

  let rawContent: string | null | undefined;
  try {
    rawContent = await client.createExtractionCompletion({
      systemPrompt,
      userPrompt,
    });
  } catch (err: unknown) {
    const status =
      typeof err === "object" && err !== null && "status" in err
        ? Number((err as { status?: unknown }).status)
        : undefined;
    const message = err instanceof Error ? err.message : "";

    if (status === 429 || /rate\s*limit/i.test(message)) {
      throw new AiProviderError(
        "RATE_LIMITED",
        "AI service is temporarily busy. Please wait a moment and try again.",
        429
      );
    }
    if (
      status === 408 ||
      /timeout|timed\s*out|abort/i.test(message) ||
      (err instanceof Error && err.name === "APIConnectionTimeoutError")
    ) {
      throw new AiProviderError(
        "TIMEOUT",
        "AI parsing timed out. Please try again with a shorter description.",
        504
      );
    }
    throw new AiProviderError(
      "PROVIDER_ERROR",
      "Unable to parse transaction with AI right now. Please try again or use manual entry.",
      502
    );
  }

  if (!rawContent || !rawContent.trim()) {
    throw new AiProviderError(
      "EMPTY_RESPONSE",
      "AI returned an empty response. Please rephrase your transaction.",
      502
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawContent);
  } catch {
    throw new AiProviderError(
      "INVALID_JSON",
      "AI returned an unreadable response. Please try again.",
      502
    );
  }

  const validated = aiExtractionResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiProviderError(
      "INVALID_SCHEMA",
      "AI output did not match the expected transaction format. Please try again.",
      502
    );
  }

  return validated.data;
}

const ASSISTANT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "suggested_follow_ups", "navigation_routes"],
  properties: {
    reply: { type: "string" },
    suggested_follow_ups: {
      type: "array",
      items: { type: "string" },
    },
    navigation_routes: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

export interface GroqAssistantClient {
  createAssistantCompletion(params: {
    systemPrompt: string;
    messages: AssistantChatMessage[];
  }): Promise<string | null | undefined>;
}

function createDefaultAssistantGroqClient(): GroqAssistantClient {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new AiProviderError(
      "MISSING_API_KEY",
      "Coinsight Assistant is not configured on the server.",
      503
    );
  }

  const client = new OpenAI({
    apiKey,
    baseURL: GROQ_BASE_URL,
    timeout: 25_000,
    maxRetries: 2,
  });

  return {
    async createAssistantCompletion({ systemPrompt, messages }) {
      const payloadMessages = [
        { role: "system" as const, content: systemPrompt },
        ...messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      ];

      const runJsonObjectFallback = async () => {
        const jsonSystemPrompt = `${systemPrompt}\n\nRespond strictly with a valid JSON object containing keys: "reply" (string), "suggested_follow_ups" (string[]), and "navigation_routes" (string[]).`;
        const fallback = await client.chat.completions.create({
          model: GROQ_MODEL,
          temperature: 0.2,
          max_tokens: 2048,
          messages: [
            { role: "system" as const, content: jsonSystemPrompt },
            ...messages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
          ],
          response_format: { type: "json_object" },
        });
        return fallback.choices?.[0]?.message?.content;
      };

      try {
        const response = await client.chat.completions.create({
          model: GROQ_MODEL,
          temperature: 0.2,
          max_tokens: 2048,
          messages: payloadMessages,
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "coinsight_assistant_response",
              strict: true,
              schema: ASSISTANT_JSON_SCHEMA as unknown as Record<string, unknown>,
            },
          },
        });

        const content = response.choices?.[0]?.message?.content;
        if (content && content.trim()) {
          return content;
        }
        // Empty content from strict json_schema (e.g. reasoning consumed tokens): retry once with json_object
        return await runJsonObjectFallback();
      } catch (err: unknown) {
        const status =
          typeof err === "object" && err !== null && "status" in err
            ? Number((err as { status?: unknown }).status)
            : undefined;
        // Fallback to json_object if Groq strict json_schema validation rejects output (400)
        if (status === 400) {
          return await runJsonObjectFallback();
        }
        throw err;
      }
    },
  };
}

export async function createAssistantCompletionWithGroq(
  params: {
    systemPrompt: string;
    messages: AssistantChatMessage[];
  },
  injectedClient?: GroqAssistantClient
): Promise<GroqAssistantOutput> {
  const client = injectedClient ?? createDefaultAssistantGroqClient();

  let rawContent: string | null | undefined;
  try {
    rawContent = await client.createAssistantCompletion(params);
  } catch (err: unknown) {
    const status =
      typeof err === "object" && err !== null && "status" in err
        ? Number((err as { status?: unknown }).status)
        : undefined;
    const message = err instanceof Error ? err.message : "";

    if (status === 429 || /rate\s*limit/i.test(message)) {
      throw new AiProviderError(
        "RATE_LIMITED",
        "Coinsight Assistant is temporarily busy. Please wait a moment and try again.",
        429
      );
    }
    if (
      status === 408 ||
      /timeout|timed\s*out|abort/i.test(message) ||
      (err instanceof Error && err.name === "APIConnectionTimeoutError")
    ) {
      throw new AiProviderError(
        "TIMEOUT",
        "The assistant took too long to respond. Please try again.",
        504
      );
    }
    console.error("[assistant/groq] completion failed", {
      status,
      name: err instanceof Error ? err.name : typeof err,
      message,
    });
    throw new AiProviderError(
      "PROVIDER_ERROR",
      "Unable to reach Coinsight Assistant right now. Please try again shortly.",
      502
    );
  }

  if (!rawContent || !rawContent.trim()) {
    throw new AiProviderError(
      "EMPTY_RESPONSE",
      "The assistant returned an empty response. Please try again.",
      502
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawContent);
  } catch {
    throw new AiProviderError(
      "INVALID_JSON",
      "The assistant returned an unreadable response. Please try again.",
      502
    );
  }

  const validated = groqAssistantOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiProviderError(
      "INVALID_SCHEMA",
      "The assistant response format was invalid. Please try again.",
      502
    );
  }

  return validated.data;
}
