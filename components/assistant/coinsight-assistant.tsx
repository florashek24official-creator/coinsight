"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MODULES_KNOWLEDGE } from "@/src/lib/ai/knowledge/modules";
import { isApprovedInternalRoute } from "@/src/lib/ai/knowledge/product-overview";
import type {
  AssistantChatResponse,
  AssistantNavigationAction,
} from "@/lib/validations/assistant";

interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  content: string;
  navigationActions?: AssistantNavigationAction[];
  suggestedFollowUps?: string[];
}

const DEFAULT_SUGGESTIONS: string[] = [
  "What can I do on this page?",
  "How do I add an expense?",
  "What is the difference between a budget and a savings goal?",
  "How do transfers work?",
];

const MODULE_SUGGESTIONS: Record<string, string[]> = {
  dashboard: [
    "How much did I spend this month?",
    "What is my current financial position?",
    "Compare this month with last month",
  ],
  transactions: [
    "Where is most of my money going?",
    "How much did I spend this week?",
    "How do transfers work?",
  ],
  accounts: [
    "How much money do I have across my accounts?",
    "What is my net worth?",
    "How do I add a credit card?",
  ],
  budgets: [
    "Am I exceeding my budget?",
    "How much budget do I have remaining?",
    "What is the difference between a budget and a savings goal?",
  ],
  "savings-goals": [
    "How much have I saved toward my goals?",
    "Which goal is closest to completion?",
    "Do savings goal contributions change my bank balance?",
  ],
  subscriptions: [
    "What subscriptions are coming up?",
    "How much do my subscriptions cost monthly?",
    "How do I record a subscription payment?",
  ],
  loans: [
    "How much do I owe on my loans?",
    "How much money is owed to me?",
    "Is loan repayment counted as an expense?",
  ],
  employment: [
    "How much salary have I received this year?",
    "How much have I contributed to EPF?",
    "What is the purpose of Generate Payslip?",
  ],
  "cash-flow": [
    "How much did I save this month?",
    "Compare my spending this month with last month",
    "What is the difference between income and cash flow?",
  ],
  categories: [
    "Which categories have the highest expenses?",
    "How do I add a custom category?",
    "Why can't I delete default categories?",
  ],
  settings: [
    "What financial areas should I pay attention to?",
    "How does my timezone affect Coinsight?",
  ],
};

function renderInlineFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedAssistantMessage({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="space-y-1.5 text-xs leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;

        if (/^[-*]\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-primary" />
              <span>{renderInlineFormattedText(trimmed.replace(/^[-*]\s+/, ""))}</span>
            </div>
          );
        }

        const numberedMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="shrink-0 font-mono text-[11px] font-semibold text-primary">
                {numberedMatch[1]}
              </span>
              <span>{renderInlineFormattedText(numberedMatch[2] ?? "")}</span>
            </div>
          );
        }

        return <p key={i}>{renderInlineFormattedText(trimmed)}</p>;
      })}
    </div>
  );
}

export function CoinsightAssistant() {
  const pathname = usePathname() ?? "/dashboard";
  const router = useRouter();
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const msgCounterRef = useRef(0);

  const currentModule = useMemo(
    () =>
      MODULES_KNOWLEDGE.find(
        (m) =>
          pathname === m.route ||
          (m.route !== "/dashboard" && pathname.startsWith(m.route))
      ) ?? MODULES_KNOWLEDGE[0],
    [pathname]
  );

  const initialSuggestions = useMemo(
    () => MODULE_SUGGESTIONS[currentModule.id] ?? DEFAULT_SUGGESTIONS,
    [currentModule.id]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [isOpen, messages, isLoading]);

  const sendMessage = async (
    rawText: string,
    options?: { isRetry?: boolean }
  ) => {
    const text = rawText.trim();
    if (!text || isLoading) return;

    setErrorMsg(null);
    setLastFailedPrompt(null);

    let nextMessages = messages;
    if (!options?.isRetry) {
      const userMsg: ChatEntry = {
        id: `u-${++msgCounterRef.current}`,
        role: "user",
        content: text,
      };
      nextMessages = [...messages, userMsg];
      setMessages(nextMessages);
      setInput("");
    }
    setIsLoading(true);

    try {
      const apiMessages = nextMessages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          pageContext: {
            pathname,
            moduleName: currentModule.name,
            pageTitle:
              typeof document !== "undefined" ? document.title : currentModule.name,
            availableActions: currentModule.availableActions.slice(0, 6),
          },
        }),
      });

      const data = (await res.json()) as Partial<AssistantChatResponse> & {
        error?: string;
      };

      if (!res.ok || !data.reply) {
        throw new Error(
          data.error || "Coinsight Assistant is unavailable right now."
        );
      }

      const safeActions = (data.navigationActions ?? []).filter((act) =>
        isApprovedInternalRoute(act.href)
      );

      const assistantMsg: ChatEntry = {
        id: `a-${++msgCounterRef.current}`,
        role: "assistant",
        content: data.reply,
        navigationActions: safeActions,
        suggestedFollowUps: (data.suggestedFollowUps ?? []).slice(0, 3),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to reach Coinsight Assistant. Please try again.";
      setErrorMsg(msg);
      setLastFailedPrompt(text);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNavigate = (href: string) => {
    if (!isApprovedInternalRoute(href)) return;
    router.push(href);
  };

  const handleClear = () => {
    setMessages([]);
    setErrorMsg(null);
    setLastFailedPrompt(null);
  };

  if (!isClient) return null;

  return createPortal(
    <div className="print:hidden">
      {/* Floating Chat Window */}
      {isOpen && (
        <section
          role="dialog"
          aria-label="Coinsight Assistant"
          className="fixed inset-x-3 bottom-3 top-16 z-50 flex flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl sm:inset-x-auto sm:top-auto sm:right-5 sm:bottom-20 sm:h-[540px] sm:max-h-[80vh] sm:w-[390px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/90 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <MessageSquareText className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate text-xs font-semibold text-foreground">
                    Coinsight Assistant
                  </h2>
                  <span className="rounded-md border border-border/70 bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {currentModule.name}
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Product guide &amp; navigation help
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleClear}
                  disabled={isLoading}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="size-7 text-muted-foreground hover:text-foreground"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setIsOpen(false)}
                title="Close (Esc)"
                aria-label="Close Coinsight Assistant"
                className="size-7 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
            {/* Welcome Message & Privacy Notice */}
            <div className="rounded-xl border border-border/70 bg-muted/40 p-3 text-xs leading-relaxed text-foreground">
              <p className="font-medium">
                Hi! I&apos;m the Coinsight Assistant.
              </p>
              <p className="mt-1 text-muted-foreground">
                Ask about your spending, budgets, accounts, loans, salary, or how
                any feature works.
              </p>
             
            </div>

            {/* Initial Page-Aware Suggestions */}
            {messages.length === 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Suggested questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {initialSuggestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      disabled={isLoading}
                      className="rounded-lg border border-border/70 bg-background/80 px-2.5 py-1.5 text-left text-[11px] text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Conversation History */}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex flex-col gap-2",
                  msg.role === "user" ? "items-end" : "items-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs",
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "border border-border/70 bg-card text-foreground"
                  )}
                >
                  {msg.role === "user" ? (
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </p>
                  ) : (
                    <FormattedAssistantMessage content={msg.content} />
                  )}
                </div>

                {/* Safe Internal Navigation Buttons */}
                {msg.role === "assistant" &&
                  msg.navigationActions &&
                  msg.navigationActions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.navigationActions.map((act) => (
                        <button
                          key={act.href}
                          type="button"
                          onClick={() => handleNavigate(act.href)}
                          className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/15"
                        >
                          <span>{act.label}</span>
                          <ArrowRight className="size-3" />
                        </button>
                      ))}
                    </div>
                  )}

                {/* Follow-up Suggestions */}
                {msg.role === "assistant" &&
                  msg.suggestedFollowUps &&
                  msg.suggestedFollowUps.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.suggestedFollowUps.map((followUp) => (
                        <button
                          key={followUp}
                          type="button"
                          onClick={() => void sendMessage(followUp)}
                          disabled={isLoading}
                          className="rounded-lg border border-border/70 bg-muted/40 px-2 py-1 text-left text-[11px] text-muted-foreground transition-colors hover:border-primary/35 hover:text-foreground disabled:opacity-50"
                        >
                          {followUp}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            ))}

            {/* Thinking Indicator */}
            {isLoading && (
              <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-2 text-xs text-muted-foreground w-fit">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                <span>Thinking...</span>
              </div>
            )}

            {/* Error & Retry */}
            {errorMsg && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                <span>{errorMsg}</span>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() =>
                      void sendMessage(lastFailedPrompt, { isRetry: true })
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-destructive/30 bg-background/80 px-2 py-1 text-[11px] font-medium text-destructive hover:bg-background"
                  >
                    <RotateCcw className="size-3" />
                    Retry
                  </button>
                )}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="border-t border-border/70 bg-card/90 p-3"
          >
            <div className="flex items-end gap-2 rounded-xl border border-input bg-background px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-ring/40">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage(input);
                  }
                }}
                placeholder="Ask about Coinsight..."
                maxLength={2000}
                disabled={isLoading}
                aria-label="Ask Coinsight Assistant"
                className="max-h-24 min-h-[28px] flex-1 resize-none bg-transparent py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
              />
              <Button
                type="submit"
                size="icon-sm"
                disabled={isLoading || input.trim().length === 0}
                aria-label="Send message"
                className="size-7 shrink-0 rounded-lg"
              >
                <Send className="size-3.5" />
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Close Coinsight Assistant" : "Open Coinsight Assistant"}
        aria-expanded={isOpen}
        title="Coinsight Assistant (Ctrl+/)"
        className={cn(
          "fixed right-5 bottom-5 z-40 inline-flex h-11 items-center gap-2 rounded-full border px-4 text-xs font-semibold shadow-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isOpen
            ? "border-border bg-card text-foreground hover:bg-accent"
            : "border-primary/30 bg-primary text-primary-foreground hover:bg-primary/90"
        )}
      >
        {isOpen ? (
          <X className="size-4" aria-hidden="true" />
        ) : (
          <MessageSquareText className="size-4" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">Assistant</span>
      </button>
    </div>,
    document.body
  );
}
