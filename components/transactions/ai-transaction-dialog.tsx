"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRightLeft,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { confirmAiTransactionsAction } from "@/lib/ai/actions";
import type { ResolvedAiTransactionPreview } from "@/lib/ai/resolver";
import type { ConfirmAiTransactionItem } from "@/lib/validations/ai-transactions";
import { formatSqlNumericToRupees } from "@/lib/finance/money";
import type { AccountBalance, Category } from "@/src/types/database.types";
import { cn } from "@/lib/utils";

interface AiTransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: AccountBalance[];
  categories: Category[];
  initialText?: string;
  onFallbackToManual?: () => void;
  onSuccess?: () => void;
}

function isPreviewItemReady(item: ResolvedAiTransactionPreview): boolean {
  if (item.transactionType === "unknown") return false;
  const amtNum = Number.parseFloat(item.amountRupees);
  if (Number.isNaN(amtNum) || amtNum <= 0) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.transactionDate)) return false;

  if (item.transactionType === "transfer") {
    return (
      Boolean(item.fromAccountId) &&
      Boolean(item.toAccountId) &&
      item.fromAccountId !== item.toAccountId
    );
  }
  return Boolean(item.accountId);
}

export function AiTransactionDialog({
  open,
  onOpenChange,
  accounts,
  categories,
  initialText,
  onFallbackToManual,
  onSuccess,
}: AiTransactionDialogProps) {
  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.is_active),
    [accounts]
  );
  const activeCategories = useMemo(
    () => categories.filter((c) => c.is_active !== false),
    [categories]
  );

  // Build personalized example prompts from the user's actual accounts
  const examplePrompts = useMemo(() => {
    const bank1 = activeAccounts.find((a) => a.account_type === "bank");
    const bank2 = activeAccounts.filter((a) => a.account_type === "bank")[1];
    const cc = activeAccounts.find((a) => a.account_type === "credit_card");
    const cash = activeAccounts.find((a) => a.account_type === "cash");

    return [
      `Spent ₹450 on dinner at KFC yesterday${cc ? ` using ${cc.account_name}` : ""}`,
      `Received ₹35000 salary${bank1 ? ` in ${bank1.account_name}` : ""} today`,
      bank1 && bank2
        ? `Transferred ₹5000 from ${bank1.account_name} to ${bank2.account_name}`
        : "Transferred ₹5000 from savings to checking today",
      `Spent 200 on tea and 500 on petrol today${cash ? ` using ${cash.account_name}` : ""}`,
    ];
  }, [activeAccounts]);

  const [step, setStep] = useState<"input" | "preview">("input");
  const [text, setText] = useState(initialText ?? "");
  const [isParsing, setIsParsing] = useState(
    Boolean(open && initialText && initialText.trim().length >= 2)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previews, setPreviews] = useState<ResolvedAiTransactionPreview[]>([]);
  const [batchIdempotencyKey, setBatchIdempotencyKey] = useState("");

  const resetDialog = () => {
    setStep("input");
    setText("");
    setErrorMsg(null);
    setPreviews([]);
    setBatchIdempotencyKey("");
  };

  const runParse = async (inputText: string) => {
    const trimmed = inputText.trim();
    if (trimmed.length < 2) {
      setErrorMsg("Please describe at least one transaction.");
      return;
    }

    setErrorMsg(null);
    setIsParsing(true);
    try {
      const response = await fetch("/api/ai/parse-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      const payload = (await response.json()) as {
        error?: string;
        previews?: ResolvedAiTransactionPreview[];
      };

      if (!response.ok || !payload.previews) {
        setErrorMsg(
          payload.error ||
            "Unable to extract transaction details. Please rephrase or use manual entry."
        );
        return;
      }

      setPreviews(payload.previews);
      setBatchIdempotencyKey(
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `ai-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      );
      setStep("preview");
    } catch {
      setErrorMsg("Network error while contacting AI parser. Please try again.");
    } finally {
      setIsParsing(false);
    }
  };

  // Auto-parse when opened from the inline quick-entry bar with initialText
  useEffect(() => {
    if (!open || !initialText || initialText.trim().length < 2) return;
    let cancelled = false;
    const trimmed = initialText.trim();

    fetch("/api/ai/parse-transaction", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: trimmed }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as {
          error?: string;
          previews?: ResolvedAiTransactionPreview[];
        };
        if (cancelled) return;
        if (!response.ok || !payload.previews) {
          setErrorMsg(
            payload.error ||
              "Unable to extract transaction details. Please rephrase or use manual entry."
          );
          return;
        }
        setPreviews(payload.previews);
        setBatchIdempotencyKey(
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `ai-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
        );
        setStep("preview");
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg(
            "Network error while contacting AI parser. Please try again."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsParsing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialText]);

  const handleGeneratePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    await runParse(text);
  };

  const updatePreview = (
    clientItemId: string,
    patch: Partial<ResolvedAiTransactionPreview>
  ) => {
    setPreviews((prev) =>
      prev.map((item) => {
        if (item.clientItemId !== clientItemId) return item;
        const next = { ...item, ...patch };
        if (
          patch.transactionType &&
          patch.transactionType !== item.transactionType
        ) {
          next.categoryId = null;
        }
        return next;
      })
    );
  };

  const removePreview = (clientItemId: string) => {
    setPreviews((prev) =>
      prev.filter((item) => item.clientItemId !== clientItemId)
    );
  };

  const readyCount = useMemo(
    () => previews.filter(isPreviewItemReady).length,
    [previews]
  );
  const canConfirmAll = previews.length > 0 && readyCount === previews.length;

  const handleConfirmSave = async () => {
    if (!canConfirmAll) {
      setErrorMsg("Please complete the highlighted fields before saving.");
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    try {
      const items: ConfirmAiTransactionItem[] = previews.map((p) => {
        if (p.transactionType === "transfer") {
          return {
            clientItemId: p.clientItemId,
            transactionType: "transfer",
            amountRupees: p.amountRupees.trim(),
            fromAccountId: p.fromAccountId!,
            toAccountId: p.toAccountId!,
            description: p.description.trim() || null,
            transactionDate: p.transactionDate,
            notes: null,
          };
        }

        return {
          clientItemId: p.clientItemId,
          transactionType: p.transactionType as "income" | "expense",
          amountRupees: p.amountRupees.trim(),
          accountId: p.accountId!,
          categoryId: p.categoryId || null,
          merchant: p.merchant.trim() || null,
          description: p.description.trim() || null,
          transactionDate: p.transactionDate,
          notes: null,
        };
      });

      const res = await confirmAiTransactionsAction({
        idempotencyKey: batchIdempotencyKey,
        items,
      });

      if (!res.success) {
        setErrorMsg(res.error || "Failed to save transactions.");
        return;
      }

      toast.success(
        res.savedCount === 1
          ? "Transaction saved to your ledger."
          : `${res.savedCount} transactions saved to your ledger.`
      );
      resetDialog();
      onOpenChange(false);
      onSuccess?.();
    } catch {
      setErrorMsg("Unexpected error while saving transactions.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen) resetDialog();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Sparkles className="size-4" />
            </span>
            AI Transaction Entry
          </DialogTitle>
          <DialogDescription>
            {step === "input"
              ? "Type what you spent, earned, or transferred. You'll review and confirm every detail before it's saved."
              : `Review ${previews.length} extracted ${previews.length === 1 ? "entry" : "entries"} — ${readyCount} of ${previews.length} ready to save.`}
          </DialogDescription>
        </DialogHeader>

        {errorMsg && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
          >
            <span>{errorMsg}</span>
            {onFallbackToManual && (
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onFallbackToManual();
                }}
                className="font-semibold underline underline-offset-2 hover:opacity-80"
              >
                Use Manual Entry
              </button>
            )}
          </div>
        )}

        {/* STEP A: NATURAL LANGUAGE INPUT */}
        {step === "input" && (
          <form onSubmit={handleGeneratePreview} className="space-y-4 pt-1">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="aiTxInput" className="text-xs font-medium">
                  What happened?
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  Press <kbd className="rounded border border-border px-1 py-0.5 font-mono text-[10px]">Ctrl</kbd>+<kbd className="rounded border border-border px-1 py-0.5 font-mono text-[10px]">Enter</kbd> to parse
                </span>
              </div>
              <textarea
                id="aiTxInput"
                rows={3}
                maxLength={1000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    void runParse(text);
                  }
                }}
                placeholder="e.g. Spent ₹450 on dinner at KFC yesterday"
                className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none"
                autoFocus
                required
              />
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Expenses, income, transfers, credit cards, or multiple items</span>
                <span className="font-mono">{text.length}/1000</span>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-[11px] font-medium text-muted-foreground">
                Click an example to try:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {examplePrompts.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setText(example)}
                    className="rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1.5 text-left text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isParsing}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isParsing || text.trim().length < 2}
                className="gap-2"
              >
                {isParsing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Parsing...
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" />
                    Generate Preview
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}

        {/* STEP B: EDITABLE PREVIEW & CONFIRMATION */}
        {step === "preview" && (
          <div className="space-y-4 pt-1">
            {isParsing ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-border/70 bg-card/50 py-12 text-xs text-muted-foreground">
                <Loader2 className="size-6 animate-spin text-primary" />
                <span>Extracting transaction details...</span>
              </div>
            ) : previews.length === 0 ? (
              <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">
                All preview items were removed. Go back to enter a new description.
              </div>
            ) : (
              <div className="space-y-4">
                {previews.map((item, index) => {
                  const isReady = isPreviewItemReady(item);
                  const amtMissing =
                    !item.amountRupees ||
                    Number.isNaN(Number.parseFloat(item.amountRupees)) ||
                    Number.parseFloat(item.amountRupees) <= 0;
                  const accMissing =
                    item.transactionType !== "transfer" && !item.accountId;
                  const fromMissing =
                    item.transactionType === "transfer" && !item.fromAccountId;
                  const toMissing =
                    item.transactionType === "transfer" &&
                    (!item.toAccountId ||
                      item.toAccountId === item.fromAccountId);

                  const compatibleCategories = activeCategories.filter(
                    (c) => c.type === item.transactionType
                  );
                  const selectedAccount = activeAccounts.find(
                    (a) => a.account_id === item.accountId
                  );
                  const selectedFromAccount = activeAccounts.find(
                    (a) => a.account_id === item.fromAccountId
                  );
                  const selectedToAccount = activeAccounts.find(
                    (a) => a.account_id === item.toAccountId
                  );
                  const selectedCategory = compatibleCategories.find(
                    (c) => c.id === item.categoryId
                  );

                  return (
                    <div
                      key={item.clientItemId}
                      className={cn(
                        "rounded-2xl border p-4 space-y-3.5 bg-card/60 transition-colors",
                        isReady
                          ? "border-emerald-500/30"
                          : "border-amber-500/45"
                      )}
                    >
                      {/* Card Header: Index, Segmented Type Switcher, Ready Status */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {previews.length > 1 && (
                            <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                              #{index + 1}
                            </span>
                          )}

                          {/* Segmented Type Pills */}
                          <div className="inline-flex rounded-xl border border-border/70 bg-background/60 p-0.5">
                            {(
                              [
                                {
                                  key: "expense" as const,
                                  label: "Expense",
                                  icon: ArrowUpRight,
                                  activeClass:
                                    "bg-rose-500/15 text-rose-600 dark:text-rose-400",
                                },
                                {
                                  key: "income" as const,
                                  label: "Income",
                                  icon: ArrowDownLeft,
                                  activeClass:
                                    "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
                                },
                                {
                                  key: "transfer" as const,
                                  label: "Transfer",
                                  icon: ArrowRightLeft,
                                  activeClass:
                                    "bg-sky-500/15 text-sky-600 dark:text-sky-400",
                                },
                              ] as const
                            ).map((t) => {
                              const Icon = t.icon;
                              const active = item.transactionType === t.key;
                              return (
                                <button
                                  key={t.key}
                                  type="button"
                                  onClick={() =>
                                    updatePreview(item.clientItemId, {
                                      transactionType: t.key,
                                    })
                                  }
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors",
                                    active
                                      ? t.activeClass
                                      : "text-muted-foreground hover:text-foreground"
                                  )}
                                >
                                  <Icon className="size-3" />
                                  {t.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                              isReady
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            )}
                          >
                            {isReady ? (
                              <>
                                <CheckCircle2 className="size-3" />
                                Ready
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="size-3" />
                                Needs Review
                              </>
                            )}
                          </span>

                          {previews.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removePreview(item.clientItemId)}
                              className="size-7 p-0 text-muted-foreground hover:text-rose-600"
                              aria-label="Remove extracted entry"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>

                      {item.clarificationMessages.length > 0 && !isReady && (
                        <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                          <ul className="space-y-0.5">
                            {item.clarificationMessages.map((msg) => (
                              <li key={msg}>{msg}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Amount & Date */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-[11px]">Amount (₹) *</Label>
                          <div className="relative">
                            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">
                              ₹
                            </span>
                            <Input
                              className={cn(
                                "h-8 pl-6 font-mono text-xs font-semibold tabular-nums",
                                amtMissing && "border-amber-500 ring-1 ring-amber-500/30"
                              )}
                              placeholder="0.00"
                              value={item.amountRupees}
                              onChange={(e) =>
                                updatePreview(item.clientItemId, {
                                  amountRupees: e.target.value,
                                })
                              }
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px]">Date *</Label>
                          <Input
                            type="date"
                            className="h-8 text-xs"
                            value={item.transactionDate}
                            onChange={(e) =>
                              updatePreview(item.clientItemId, {
                                transactionDate: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>

                      {/* Account(s) & Category */}
                      {item.transactionType === "transfer" ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-[11px]">From Account *</Label>
                            <Select
                              value={item.fromAccountId ?? ""}
                              onValueChange={(val) =>
                                updatePreview(item.clientItemId, {
                                  fromAccountId: val || null,
                                })
                              }
                            >
                              <SelectTrigger
                                className={cn(
                                  "h-8 w-full text-xs",
                                  fromMissing &&
                                    "border-amber-500 ring-1 ring-amber-500/30"
                                )}
                              >
                                <SelectValue placeholder="Choose source account">
                                  {selectedFromAccount
                                    ? `${selectedFromAccount.account_name} (${formatSqlNumericToRupees(selectedFromAccount.current_balance)})`
                                    : "Choose source account"}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {activeAccounts.map((acc) => (
                                  <SelectItem
                                    key={acc.account_id}
                                    value={acc.account_id}
                                  >
                                    {acc.account_name} (
                                    {formatSqlNumericToRupees(acc.current_balance)}
                                    )
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[11px]">To Account *</Label>
                            <Select
                              value={item.toAccountId ?? ""}
                              onValueChange={(val) =>
                                updatePreview(item.clientItemId, {
                                  toAccountId: val || null,
                                })
                              }
                            >
                              <SelectTrigger
                                className={cn(
                                  "h-8 w-full text-xs",
                                  toMissing &&
                                    "border-amber-500 ring-1 ring-amber-500/30"
                                )}
                              >
                                <SelectValue placeholder="Choose destination account">
                                  {selectedToAccount
                                    ? `${selectedToAccount.account_name} (${formatSqlNumericToRupees(selectedToAccount.current_balance)})`
                                    : "Choose destination account"}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {activeAccounts.map((acc) => (
                                  <SelectItem
                                    key={acc.account_id}
                                    value={acc.account_id}
                                  >
                                    {acc.account_name} (
                                    {formatSqlNumericToRupees(acc.current_balance)}
                                    )
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-[11px]">Account *</Label>
                            <Select
                              value={item.accountId ?? ""}
                              onValueChange={(val) =>
                                updatePreview(item.clientItemId, {
                                  accountId: val || null,
                                })
                              }
                            >
                              <SelectTrigger
                                className={cn(
                                  "h-8 w-full text-xs",
                                  accMissing &&
                                    "border-amber-500 ring-1 ring-amber-500/30"
                                )}
                              >
                                <SelectValue placeholder="Choose account">
                                  {selectedAccount
                                    ? `${selectedAccount.account_name} (${formatSqlNumericToRupees(selectedAccount.current_balance)})`
                                    : "Choose account"}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {activeAccounts.map((acc) => (
                                  <SelectItem
                                    key={acc.account_id}
                                    value={acc.account_id}
                                  >
                                    {acc.account_name} (
                                    {formatSqlNumericToRupees(acc.current_balance)}
                                    )
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[11px]">Category</Label>
                            <Select
                              value={item.categoryId ?? "none"}
                              onValueChange={(val) =>
                                updatePreview(item.clientItemId, {
                                  categoryId:
                                    !val || val === "none" ? null : val,
                                })
                              }
                            >
                              <SelectTrigger className="h-8 w-full text-xs">
                                <SelectValue placeholder="Uncategorized">
                                  {selectedCategory
                                    ? selectedCategory.name
                                    : "Uncategorized"}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">
                                  Uncategorized
                                </SelectItem>
                                {compatibleCategories.map((cat) => (
                                  <SelectItem key={cat.id} value={cat.id}>
                                    {cat.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      )}

                      {/* Merchant & Description */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {item.transactionType !== "transfer" && (
                          <div className="space-y-1">
                            <Label className="text-[11px]">Merchant</Label>
                            <Input
                              className="h-8 text-xs"
                              placeholder="Optional merchant"
                              value={item.merchant}
                              onChange={(e) =>
                                updatePreview(item.clientItemId, {
                                  merchant: e.target.value,
                                })
                              }
                            />
                          </div>
                        )}
                        <div
                          className={cn(
                            "space-y-1",
                            item.transactionType === "transfer" && "sm:col-span-2"
                          )}
                        >
                          <Label className="text-[11px]">Description</Label>
                          <Input
                            className="h-8 text-xs"
                            placeholder="Description"
                            value={item.description}
                            onChange={(e) =>
                              updatePreview(item.clientItemId, {
                                description: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <DialogFooter className="flex flex-row items-center justify-between gap-2 pt-2 sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setErrorMsg(null);
                  setStep("input");
                }}
                disabled={isSaving || isParsing}
                className="gap-1.5 text-xs"
              >
                <ArrowLeft className="size-3.5" />
                Edit Text
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirmSave}
                  disabled={isSaving || isParsing || !canConfirmAll}
                  className="gap-2"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="size-4" />
                      Confirm &amp; Save ({previews.length})
                    </>
                  )}
                </Button>
              </div>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
