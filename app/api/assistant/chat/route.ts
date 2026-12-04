import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { defaultAiRateLimiter } from "@/lib/ai/rate-limit";
import {
  assistantChatRequestSchema,
  resolveApprovedNavigationActions,
  type AssistantChatResponse,
} from "@/lib/validations/assistant";
import { buildAssistantSystemPrompt } from "@/src/lib/ai/assistant-prompt";
import {
  classifyAssistantIntent,
  normalizeSuggestedFollowUps,
} from "@/src/lib/ai/assistant/intent";
import { fetchVerifiedFinancialContext } from "@/src/lib/ai/financial/data-access";
import {
  AiProviderError,
  createAssistantCompletionWithGroq,
} from "@/src/lib/ai/groq";

const MAX_REQUEST_BYTES = 16_384;

export async function POST(request: Request) {
  try {
    // 1. Authenticate user via Supabase SSR
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    // 2. Enforce per-user rate limit (25 requests per 60 seconds)
    const rl = await defaultAiRateLimiter.check(
      `ai_assistant:${user.id}`,
      25,
      60
    );
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Too many requests. Please wait ${rl.resetAfterSeconds} seconds and try again.`,
        },
        { status: 429 }
      );
    }

    // 3. Enforce request size limit & parse JSON body
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        { error: "Request payload too large." },
        { status: 413 }
      );
    }

    let bodyJson: unknown;
    try {
      bodyJson = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const validation = assistantChatRequestSchema.safeParse(bodyJson);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid chat request. Please check your message and try again." },
        { status: 400 }
      );
    }

    const { messages, pageContext } = validation.data;
    const latestUserMessage = [...messages]
      .reverse()
      .find((m) => m.role === "user");

    if (!latestUserMessage) {
      return NextResponse.json(
        { error: "A user message is required." },
        { status: 400 }
      );
    }

    // 4. Classify intent & fetch ONLY required verified financial data if needed
    const intent = classifyAssistantIntent(messages, pageContext);
    const financialContext =
      intent.requiresPersonalData && !intent.clarificationHint
        ? await fetchVerifiedFinancialContext(supabase, user.id, intent)
        : null;

    // 5. Build grounded system prompt from verified Coinsight knowledge + verified user totals
    const systemPrompt = buildAssistantSystemPrompt(
      latestUserMessage.content,
      pageContext,
      financialContext,
      intent.clarificationHint
    );

    // 6. Call Groq server-side (read-only guidance & analysis, no tools/mutations)
    const modelOutput = await createAssistantCompletionWithGroq({
      systemPrompt,
      messages,
    });

    // 7. Filter navigation actions through strict allowlist & normalize follow-ups to user-voiced prompts
    const responsePayload: AssistantChatResponse = {
      reply: modelOutput.reply,
      suggestedFollowUps: normalizeSuggestedFollowUps(
        modelOutput.suggested_follow_ups
      ),
      navigationActions: resolveApprovedNavigationActions(
        modelOutput.navigation_routes
      ),
    };

    return NextResponse.json(responsePayload, { status: 200 });
  } catch (err: unknown) {
    if (err instanceof AiProviderError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.httpStatus }
      );
    }

    return NextResponse.json(
      { error: "Unable to process your question right now. Please try again." },
      { status: 500 }
    );
  }
}
