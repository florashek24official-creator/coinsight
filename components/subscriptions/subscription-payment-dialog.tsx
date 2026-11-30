"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Info,
  Link2,
  Loader2,
  PlusCircle,
  Wallet,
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
import { CategoryIcon } from "@/components/categories/category-icon";
import {
  recordSubscriptionPaymentAction,
  type SelectableExpenseTransactionItem,
  type SubscriptionAccountInfo,
  type SubscriptionCategoryInfo,
  type SubscriptionWithMetrics,
} from "@/lib/subscriptions/actions";
import { formatPaiseToRupees } from "@/lib/finance/money";
import {
  advanceBillingDate,
  type SubscriptionActionState,
} from "@/lib/validations/subscriptions";
import type { AccountType } from "@/src/types/database.types";
import { cn } from "@/lib/utils";

interface SubscriptionPaymentDialogProps {
  subscription: SubscriptionWithMetrics | null;
  linkableTransactions: SelectableExpenseTransactionItem[];
  availableAccounts: SubscriptionAccountInfo[];
  availableCategories: SubscriptionCategoryInfo[];
  todayDateStr: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const initialActionState: SubscriptionActionState = {
  status: "idle",
};

function AccountTypeIcon({ type }: { type: AccountType }) {
  switch (type) {
    case "bank":
      return <Building2 className="size-3.5 text-primary" />;
    case "credit_card":
      return <CreditCard className="size-3.5 text-amber-500" />;
    default:
      return <Wallet className="size-3.5 text-emerald-500" />;
  }
}

interface PaymentFormInnerProps {
  subscription: SubscriptionWithMetrics;
  linkableTransactions: SelectableExpenseTransactionItem[];
  availableAccounts: SubscriptionAccountInfo[];
  availableCategories: SubscriptionCategoryInfo[];
  todayDateStr: string;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

function PaymentFormInner({
  subscription,
  linkableTransactions,
  availableAccounts,
  availableCategories,
  todayDateStr,
  onOpenChange,
  onSuccess,
}: PaymentFormInnerProps) {
  const [state, formAction, isPending] = useActionState(
    recordSubscriptionPaymentAction,
    initialActionState
  );

  // Filter transactions that match this subscription's exact amount
  const matchingTransactions = useMemo(
    () =>
      linkableTransactions.filter(
        (tx) => tx.amountPaise === subscription.amountPaise
      ),
    [linkableTransactions, subscription.amountPaise]
  );

  const firstUnlinkedMatching = useMemo(
    () => matchingTransactions.find((tx) => !tx.isLinked),
    [matchingTransactions]
  );

  const activeAccounts = useMemo(
    () => availableAccounts.filter((a) => a.isActive),
    [availableAccounts]
  );

  const activeCategories = useMemo(
    () => availableCategories.filter((c) => c.isActive),
    [availableCategories]
  );

  const [paymentMode, setPaymentMode] = useState<
    "link_existing" | "create_new"
  >(firstUnlinkedMatching ? "link_existing" : "create_new");

  const [existingTransactionId, setExistingTransactionId] = useState<string>(
    firstUnlinkedMatching?.id ?? "none"
  );
  const [accountId, setAccountId] = useState<string>(
    subscription.accountId &&
      activeAccounts.some((a) => a.id === subscription.accountId)
      ? subscription.accountId
      : activeAccounts[0]?.id ?? "none"
  );
  const [categoryId, setCategoryId] = useState<string>(
    subscription.categoryId &&
      activeCategories.some((c) => c.id === subscription.categoryId)
      ? subscription.categoryId
      : activeCategories[0]?.id ?? "none"
  );
  const [paidDate, setPaidDate] = useState<string>(
    firstUnlinkedMatching?.transactionDate ?? todayDateStr
  );
  const [billingPeriodDate, setBillingPeriodDate] = useState<string>(
    subscription.nextBillingDate
  );
  const [note, setNote] = useState<string>("");
  const [advanceNextBillingDate, setAdvanceNextBillingDate] =
    useState<boolean>(true);

  const selectedExistingTx = useMemo(
    () =>
      existingTransactionId !== "none"
        ? matchingTransactions.find((tx) => tx.id === existingTransactionId) ??
          null
        : null,
    [matchingTransactions, existingTransactionId]
  );

  const selectedAccount = useMemo(
    () =>
      accountId !== "none"
        ? activeAccounts.find((a) => a.id === accountId) ?? null
        : null,
    [activeAccounts, accountId]
  );

  const selectedCategory = useMemo(
    () =>
      categoryId !== "none"
        ? activeCategories.find((c) => c.id === categoryId) ?? null
        : null,
    [activeCategories, categoryId]
  );

  const nextCyclePreviewDate = useMemo(
    () =>
      advanceBillingDate({
        currentBillingDate: subscription.nextBillingDate,
        billingFrequency: subscription.billingFrequency,
        billingInterval: subscription.billingInterval,
        customIntervalUnit: subscription.customIntervalUnit,
        anchorDay: subscription.anchorDay,
        cycles: 1,
      }),
    [subscription]
  );

  useEffect(() => {
    if (state.status === "success") {
      toast.success(state.message || "Subscription payment recorded.");
      onOpenChange(false);
      onSuccess?.();
    } else if (state.status === "error" && state.message) {
      toast.error(state.message);
    }
  }, [state, onOpenChange, onSuccess]);

  return (
    <form action={formAction} className="space-y-4 py-1">
      <input type="hidden" name="subscriptionId" value={subscription.id} />
      <input type="hidden" name="paymentMode" value={paymentMode} />
      <input
        type="hidden"
        name="existingTransactionId"
        value={existingTransactionId}
      />
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="categoryId" value={categoryId} />
      <input
        type="hidden"
        name="advanceNextBillingDate"
        value={advanceNextBillingDate ? "true" : "false"}
      />

      {state.status === "error" && state.message && (
        <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive">
          {state.message}
        </div>
      )}

      {/* Subscription Context Banner */}
      <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/30 p-3.5">
        <div>
          <p className="text-xs font-semibold text-foreground">
            {subscription.name}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {subscription.frequencyLabel} • Scheduled:{" "}
            <span className="font-mono font-medium text-foreground">
              {subscription.nextBillingDate}
            </span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-muted-foreground">Payment Amount</p>
          <p className="font-mono text-base font-bold text-foreground tabular-nums">
            {formatPaiseToRupees(subscription.amountPaiseText)}
          </p>
        </div>
      </div>

      {/* Mode Switcher: Link Existing Expense vs Record & Link New Expense */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-border/60 bg-background/50 p-1">
        <button
          type="button"
          onClick={() => setPaymentMode("link_existing")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors",
            paymentMode === "link_existing"
              ? "bg-primary text-primary-foreground shadow-2xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Link2 className="size-3.5" />
          <span>Link Existing Expense</span>
        </button>

        <button
          type="button"
          onClick={() => setPaymentMode("create_new")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors",
            paymentMode === "create_new"
              ? "bg-primary text-primary-foreground shadow-2xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <PlusCircle className="size-3.5" />
          <span>Record & Link New Expense</span>
        </button>
      </div>

      {paymentMode === "link_existing" ? (
        <div className="space-y-2 rounded-xl border border-border/60 bg-background/40 p-3.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="pay-existing-tx-select" className="text-xs font-medium">
              Select Matching Expense Transaction (
              {formatPaiseToRupees(subscription.amountPaiseText)}){" "}
              <span className="text-destructive">*</span>
            </Label>
          </div>

          {matchingTransactions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/70 bg-muted/20 p-3 text-xs text-muted-foreground space-y-2">
              <p>
                No existing expense transactions of exact amount{" "}
                <strong className="font-mono text-foreground">
                  {formatPaiseToRupees(subscription.amountPaiseText)}
                </strong>{" "}
                were found in your ledger.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPaymentMode("create_new")}
                className="h-7 text-xs"
              >
                Switch to Record & Link New Expense
              </Button>
            </div>
          ) : (
            <Select
              value={existingTransactionId}
              onValueChange={(val) => {
                const nextId = val ?? "none";
                setExistingTransactionId(nextId);
                const found = matchingTransactions.find(
                  (tx) => tx.id === nextId
                );
                if (found) {
                  setPaidDate(found.transactionDate);
                }
              }}
            >
              <SelectTrigger
                id="pay-existing-tx-select"
                className="h-9 w-full text-xs"
              >
                <SelectValue placeholder="Select an expense transaction">
                  {selectedExistingTx ? (
                    <div className="flex items-center justify-between w-full gap-2 text-xs">
                      <span className="truncate font-medium">
                        {selectedExistingTx.merchant ||
                          selectedExistingTx.description ||
                          "Expense"}{" "}
                        ({selectedExistingTx.accountName})
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {formatPaiseToRupees(selectedExistingTx.amountPaise)} •{" "}
                        {selectedExistingTx.transactionDate}
                      </span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground text-xs">
                      Select an expense transaction
                    </span>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {matchingTransactions.map((tx) => (
                  <SelectItem
                    key={tx.id}
                    value={tx.id}
                    disabled={tx.isLinked}
                  >
                    <div className="flex items-center justify-between w-full gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-medium">
                          {tx.merchant || tx.description || "Expense"}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          ({tx.accountName})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[11px]">
                          {formatPaiseToRupees(tx.amountPaise)}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {tx.transactionDate}
                        </span>
                        {tx.isLinked && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            Linked ({tx.linkedSubscriptionName})
                          </span>
                        )}
                      </div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {state.fieldErrors?.existingTransactionId && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.existingTransactionId[0]}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-border/60 bg-background/40 p-3.5">
          <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
            <span>
              Creates a real expense transaction of{" "}
              <strong className="font-mono text-foreground">
                {formatPaiseToRupees(subscription.amountPaiseText)}
              </strong>{" "}
              in your Transactions ledger and links it 1:1 to this subscription payment.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pay-account-select" className="text-xs font-medium">
                Paid From Account <span className="text-destructive">*</span>
              </Label>
              <Select
                value={accountId}
                onValueChange={(val) => setAccountId(val ?? "none")}
              >
                <SelectTrigger
                  id="pay-account-select"
                  className="h-9 w-full text-xs"
                >
                  <SelectValue placeholder="Select active account">
                    {selectedAccount ? (
                      <div className="flex items-center gap-2 text-xs">
                        <AccountTypeIcon type={selectedAccount.accountType} />
                        <span className="truncate font-medium">
                          {selectedAccount.name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs">
                        Select active account
                      </span>
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {activeAccounts.map((acc) => (
                    <SelectItem key={acc.id} value={acc.id}>
                      <div className="flex items-center gap-2 text-xs">
                        <AccountTypeIcon type={acc.accountType} />
                        <span>{acc.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {state.fieldErrors?.accountId && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.accountId[0]}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-category-select" className="text-xs font-medium">
                Expense Category
              </Label>
              <Select
                value={categoryId}
                onValueChange={(val) => setCategoryId(val ?? "none")}
              >
                <SelectTrigger
                  id="pay-category-select"
                  className="h-9 w-full text-xs"
                >
                  <SelectValue placeholder="Uncategorized">
                    {selectedCategory ? (
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className="flex size-4 items-center justify-center rounded text-white"
                          style={{
                            backgroundColor:
                              selectedCategory.color || "#8B5CF6",
                          }}
                        >
                          <CategoryIcon
                            iconName={selectedCategory.icon}
                            className="size-2.5"
                          />
                        </span>
                        <span className="truncate font-medium">
                          {selectedCategory.name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs">
                        Uncategorized
                      </span>
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Uncategorized</SelectItem>
                  {activeCategories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className="flex size-4 items-center justify-center rounded text-white"
                          style={{ backgroundColor: cat.color || "#8B5CF6" }}
                        >
                          <CategoryIcon
                            iconName={cat.icon}
                            className="size-2.5"
                          />
                        </span>
                        <span>{cat.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}

      {/* Payment Date & Billing Period Date */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pay-paid-date" className="text-xs font-medium">
            Payment Date <span className="text-destructive">*</span>
          </Label>
          <Input
            id="pay-paid-date"
            name="paidDate"
            type="date"
            value={paidDate}
            onChange={(e) => setPaidDate(e.target.value)}
            required
            className="h-9 font-mono text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pay-period-date" className="text-xs font-medium">
            Billing Cycle Settled <span className="text-destructive">*</span>
          </Label>
          <Input
            id="pay-period-date"
            name="billingPeriodDate"
            type="date"
            value={billingPeriodDate}
            onChange={(e) => setBillingPeriodDate(e.target.value)}
            required
            className="h-9 font-mono text-xs"
          />
        </div>
      </div>

      {/* Optional Note */}
      <div className="space-y-1.5">
        <Label htmlFor="pay-note-input" className="text-xs font-medium">
          Payment Note{" "}
          <span className="font-normal text-muted-foreground">(Optional)</span>
        </Label>
        <Input
          id="pay-note-input"
          name="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Paid via HDFC AutoPay, Invoice #2026-11"
          maxLength={500}
          className="h-9 text-xs"
        />
      </div>

      {/* Advance Next Billing Date Toggle */}
      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
        <label className="flex cursor-pointer items-start gap-2.5 text-xs select-none">
          <input
            type="checkbox"
            checked={advanceNextBillingDate}
            onChange={(e) => setAdvanceNextBillingDate(e.target.checked)}
            className="mt-0.5 size-3.5 rounded border-border accent-primary"
          />
          <div className="space-y-0.5">
            <span className="font-medium text-foreground">
              Advance next billing date to{" "}
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {nextCyclePreviewDate}
              </span>
            </span>
            <p className="text-[11px] text-muted-foreground">
              Automatically moves the schedule forward by one cycle (anchored to day{" "}
              {subscription.anchorDay} to prevent month-end drift)
              {subscription.status === "trial"
                ? " and transitions this subscription from Trial to Active."
                : "."}
            </p>
          </div>
        </label>
      </div>

      <DialogFooter className="pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onOpenChange(false)}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={
            isPending ||
            (paymentMode === "link_existing" &&
              existingTransactionId === "none") ||
            (paymentMode === "create_new" && accountId === "none")
          }
          className="gap-1.5"
        >
          {isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>Recording...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="size-3.5" />
              <span>
                {paymentMode === "create_new"
                  ? "Record Expense & Link Payment"
                  : "Link Expense Payment"}
              </span>
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SubscriptionPaymentDialog({
  subscription,
  linkableTransactions,
  availableAccounts,
  availableCategories,
  todayDateStr,
  open,
  onOpenChange,
  onSuccess,
}: SubscriptionPaymentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            Record Subscription Payment
          </DialogTitle>
          <DialogDescription className="text-xs">
            Link an existing expense transaction or record a new expense transaction in your ledger to settle this billing cycle.
          </DialogDescription>
        </DialogHeader>

        {open && subscription && (
          <PaymentFormInner
            key={`pay-sub-${subscription.id}-${subscription.nextBillingDate}`}
            subscription={subscription}
            linkableTransactions={linkableTransactions}
            availableAccounts={availableAccounts}
            availableCategories={availableCategories}
            todayDateStr={todayDateStr}
            onOpenChange={onOpenChange}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
