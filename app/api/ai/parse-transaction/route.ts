import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseTransactionRequestSchema } from "@/lib/validations/ai-transactions";
import { defaultAiRateLimiter } from "@/lib/ai/rate-limit";
import {
  resolveExtractedTransactions,
  type ResolvableAccount,
  type ResolvableCategory,
} from "@/lib/ai/resolver";
import { getTodayInTimezone } from "@/lib/cash-flow/engine";
import {
  AiProviderError,
  extractTransactionsWithGroq,
} from "@/src/lib/ai/groq";
import type { AccountType, CategoryType } from "@/src/types/database.types";

const MAX_REQUEST_BYTES = 4096;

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

    // 2. Enforce per-user rate limit (20 requests per 60 seconds)
    const rl = await defaultAiRateLimiter.check(`ai_parse:${user.id}`, 20, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Rate limit exceeded. Please retry in ${rl.resetAfterSeconds} seconds.`,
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

    const bodyValidation = parseTransactionRequestSchema.safeParse(bodyJson);
    if (!bodyValidation.success) {
      const firstError =
        bodyValidation.error.flatten().fieldErrors.text?.[0] ||
        "Invalid transaction text.";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    // 4. Fetch ONLY permitted user-scoped accounts (no balances), categories, and timezone
    const [profileRes, accountsRes, categoriesRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("timezone")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("accounts")
        .select("id, name, account_type, institution, currency, is_active")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("categories")
        .select("id, name, type, is_active")
        .eq("user_id", user.id)
        .order("name", { ascending: true }),
    ]);

    if (accountsRes.error || categoriesRes.error) {
      return NextResponse.json(
        { error: "Failed to load account and category context." },
        { status: 500 }
      );
    }

    const timezone = profileRes.data?.timezone || "Asia/Kolkata";
    const todayDateStr = getTodayInTimezone(timezone);

    const accounts: ResolvableAccount[] = (accountsRes.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      account_type: a.account_type as AccountType,
      institution: a.institution ?? null,
      currency: a.currency,
      is_active: a.is_active,
    }));

    const categories: ResolvableCategory[] = (categoriesRes.data ?? []).map(
      (c) => ({
        id: c.id,
        name: c.name,
        type: c.type as CategoryType,
        is_active: c.is_active !== false,
      })
    );

    // 5. Extract structured preview via Groq (read-only; never writes to DB)
    const extracted = await extractTransactionsWithGroq({
      text: bodyValidation.data.text,
      todayDateStr,
      timezone,
      accounts: accounts.map((a) => ({
        name: a.name,
        type: a.account_type,
        institution: a.institution,
      })),
      categories: categories
        .filter((c) => c.is_active)
        .map((c) => ({ name: c.name, type: c.type })),
    });

    // 6. Deterministically resolve suggestions against actual user records
    const previews = resolveExtractedTransactions(
      extracted.transactions,
      accounts,
      categories,
      todayDateStr
    );

    return NextResponse.json({
      todayDateStr,
      timezone,
      previews,
    });
  } catch (err: unknown) {
    if (err instanceof AiProviderError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.httpStatus }
      );
    }
    return NextResponse.json(
      { error: "An unexpected error occurred while parsing the transaction." },
      { status: 500 }
    );
  }
}
