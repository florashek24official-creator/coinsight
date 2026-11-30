"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  Bell,
  Building2,
  CalendarSync,
  CreditCard,
  Info,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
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
  createSubscriptionAction,
  updateSubscriptionAction,
  type SubscriptionAccountInfo,
  type SubscriptionCategoryInfo,
  type SubscriptionWithMetrics,
} from "@/lib/subscriptions/actions";
import {
  formatPaiseToRupeeInput,
  formatPaiseToRupees,
  parseRupeesToPaise,
} from "@/lib/finance/money";
import {
  addCalendarDays,
  advanceBillingDate,
  computeNormalizedRecurringCosts,
  getBillingFrequencyLabel,
  getSubscriptionStatusLabel,
  REMINDER_OPTIONS,
  SUBSCRIPTION_PRESET_TEMPLATES,
  type SubscriptionActionState,
} from "@/lib/validations/subscriptions";
import type {
  AccountType,
  BillingFrequency,
  CustomIntervalUnit,
  SubscriptionStatus,
} from "@/src/types/database.types";
import { cn } from "@/lib/utils";

interface SubscriptionFormDialogProps {
  mode: "create" | "edit";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subscription?: SubscriptionWithMetrics | null;
  availableCategories: SubscriptionCategoryInfo[];
  availableAccounts: SubscriptionAccountInfo[];
  todayDateStr: string;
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

interface SubscriptionFormInnerProps {
  mode: "create" | "edit";
  subscription?: SubscriptionWithMetrics | null;
  availableCategories: SubscriptionCategoryInfo[];
  availableAccounts: SubscriptionAccountInfo[];
  todayDateStr: string;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

function SubscriptionFormInner({
  mode,
  subscription,
  availableCategories,
  availableAccounts,
  todayDateStr,
  onOpenChange,
  onSuccess,
}: SubscriptionFormInnerProps) {
  const serverAction =
    mode === "edit" ? updateSubscriptionAction : createSubscriptionAction;
  const [state, formAction, isPending] = useActionState(
    serverAction,
    initialActionState
  );

  // Default to "Subscriptions" expense category if available
  const defaultCategoryId = useMemo(() => {
    if (mode === "edit" && subscription) {
      return subscription.categoryId ?? "none";
    }
    const subCat = availableCategories.find(
      (c) => c.name.toLowerCase() === "subscriptions" && c.isActive
    );
    return subCat?.id ?? "none";
  }, [mode, subscription, availableCategories]);

  const [name, setName] = useState<string>(
    mode === "edit" && subscription ? subscription.name : ""
  );
  const [provider, setProvider] = useState<string>(
    mode === "edit" && subscription && subscription.provider
      ? subscription.provider
      : ""
  );
  const [amount, setAmount] = useState<string>(
    mode === "edit" && subscription
      ? formatPaiseToRupeeInput(
          subscription.amountPaiseText ?? subscription.amountPaise
        )
      : ""
  );
  const [billingFrequency, setBillingFrequency] = useState<BillingFrequency>(
    mode === "edit" && subscription
      ? subscription.billingFrequency
      : "monthly"
  );
  const [billingInterval, setBillingInterval] = useState<string>(
    mode === "edit" && subscription
      ? String(subscription.billingInterval)
      : "1"
  );
  const [customIntervalUnit, setCustomIntervalUnit] =
    useState<CustomIntervalUnit>(
      mode === "edit" && subscription && subscription.customIntervalUnit
        ? subscription.customIntervalUnit
        : "days"
    );
  const [billingStartDate, setBillingStartDate] = useState<string>(
    mode === "edit" && subscription
      ? subscription.billingStartDate
      : todayDateStr
  );
  const [nextBillingDate, setNextBillingDate] = useState<string>(
    mode === "edit" && subscription
      ? subscription.nextBillingDate
      : advanceBillingDate({
          currentBillingDate: todayDateStr,
          billingFrequency: "monthly",
          cycles: 1,
        })
  );
  const [status, setStatus] = useState<SubscriptionStatus>(
    mode === "edit" && subscription ? subscription.status : "active"
  );
  const [trialStartDate, setTrialStartDate] = useState<string>(
    mode === "edit" && subscription && subscription.trialStartDate
      ? subscription.trialStartDate
      : ""
  );
  const [trialEndDate, setTrialEndDate] = useState<string>(
    mode === "edit" && subscription && subscription.trialEndDate
      ? subscription.trialEndDate
      : ""
  );
  const [categoryId, setCategoryId] = useState<string>(defaultCategoryId);
  const [accountId, setAccountId] = useState<string>(
    mode === "edit" && subscription && subscription.accountId
      ? subscription.accountId
      : "none"
  );
  const [reminderKey, setReminderKey] = useState<string>(
    mode === "edit" && subscription
      ? subscription.reminderDaysBefore === null
        ? "none"
        : String(subscription.reminderDaysBefore)
      : "3"
  );
  const [description, setDescription] = useState<string>(
    mode === "edit" && subscription && subscription.description
      ? subscription.description
      : ""
  );

  const selectedCategory = useMemo(
    () =>
      categoryId !== "none"
        ? availableCategories.find((c) => c.id === categoryId) ?? null
        : null,
    [availableCategories, categoryId]
  );

  const selectedAccount = useMemo(
    () =>
      accountId !== "none"
        ? availableAccounts.find((a) => a.id === accountId) ?? null
        : null,
    [availableAccounts, accountId]
  );

  const selectedReminderOption = useMemo(
    () =>
      REMINDER_OPTIONS.find((r) => r.key === reminderKey) ??
      REMINDER_OPTIONS[3]!,
    [reminderKey]
  );

  // Live preview of normalized Monthly and Annual recurring cost using BigInt
  const parsedAmount = useMemo(() => parseRupeesToPaise(amount), [amount]);
  const previewCosts = useMemo(() => {
    if (!parsedAmount.success || parsedAmount.paiseBigInt <= BigInt(0)) {
      return null;
    }
    return computeNormalizedRecurringCosts({
      amountPaise: parsedAmount.paiseBigInt,
      billingFrequency,
      billingInterval: Number(billingInterval) || 1,
      customIntervalUnit:
        billingFrequency === "custom" ? customIntervalUnit : null,
    });
  }, [
    parsedAmount,
    billingFrequency,
    billingInterval,
    customIntervalUnit,
  ]);

  const handleRecalculateNextBillingDate = (
    start = billingStartDate,
    freq = billingFrequency,
    intv = Number(billingInterval) || 1,
    unit = customIntervalUnit
  ) => {
    const next = advanceBillingDate({
      currentBillingDate: start,
      billingFrequency: freq,
      billingInterval: intv,
      customIntervalUnit: freq === "custom" ? unit : null,
      cycles: 1,
    });
    setNextBillingDate(next);
  };

  const applyPreset = (
    preset: (typeof SUBSCRIPTION_PRESET_TEMPLATES)[number]
  ) => {
    setName(preset.name);
    setProvider(preset.provider);
    setAmount(preset.suggestedAmount);
    setBillingFrequency(preset.billingFrequency);
    const interval =
      "billingInterval" in preset ? preset.billingInterval : 1;
    const unit =
      "customIntervalUnit" in preset ? preset.customIntervalUnit : "days";
    setBillingInterval(String(interval));
    setCustomIntervalUnit(unit);
    setDescription(preset.description);
    handleRecalculateNextBillingDate(
      billingStartDate,
      preset.billingFrequency,
      interval,
      unit
    );
  };

  useEffect(() => {
    if (state.status === "success") {
      toast.success(
        state.message ||
          (mode === "edit"
            ? "Subscription updated."
            : "Subscription created.")
      );
      onOpenChange(false);
      onSuccess?.();
    } else if (state.status === "error" && state.message) {
      toast.error(state.message);
    }
  }, [state, mode, onOpenChange, onSuccess]);

  return (
    <form action={formAction} className="space-y-4 py-1">
      {mode === "edit" && subscription && (
        <input type="hidden" name="subscriptionId" value={subscription.id} />
      )}
      <input type="hidden" name="billingFrequency" value={billingFrequency} />
      <input
        type="hidden"
        name="customIntervalUnit"
        value={billingFrequency === "custom" ? customIntervalUnit : ""}
      />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="categoryId" value={categoryId} />
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="reminderDaysBefore" value={reminderKey} />

      {state.status === "error" && state.message && (
        <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive">
          {state.message}
        </div>
      )}

      {/* Quick Presets in Create Mode */}
      {mode === "create" && (
        <div className="space-y-1.5">
          <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <Sparkles className="size-3 text-primary" />
            Popular Subscription Templates (or enter any custom subscription)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SUBSCRIPTION_PRESET_TEMPLATES.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() => applyPreset(tpl)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  name === tpl.name
                    ? "border-primary/40 bg-primary/15 text-foreground"
                    : "border-border/60 bg-background/60 text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <span>{tpl.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Name & Provider */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="sub-name-input" className="text-xs font-medium">
            Subscription Name <span className="text-destructive">*</span>
          </Label>
          <Input
            id="sub-name-input"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Netflix, Spotify, AWS, Gym"
            maxLength={100}
            required
            className="h-9 text-xs"
          />
          {state.fieldErrors?.name && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.name[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sub-provider-input" className="text-xs font-medium">
            Provider / Merchant{" "}
            <span className="font-normal text-muted-foreground">(Optional)</span>
          </Label>
          <Input
            id="sub-provider-input"
            name="provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            placeholder="e.g. Netflix India, Google, Airtel"
            maxLength={100}
            className="h-9 text-xs"
          />
          {state.fieldErrors?.provider && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.provider[0]}
            </p>
          )}
        </div>
      </div>

      {/* Amount & Billing Frequency */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="sub-amount-input" className="text-xs font-medium">
              Billing Amount (₹) <span className="text-destructive">*</span>
            </Label>
            <span className="text-[10px] text-muted-foreground">INR</span>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-xs text-muted-foreground">
              ₹
            </span>
            <Input
              id="sub-amount-input"
              name="amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="649.00"
              required
              className="h-9 pl-7 font-mono text-xs"
            />
          </div>
          {state.fieldErrors?.amount && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.amount[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sub-freq-select" className="text-xs font-medium">
            Billing Frequency <span className="text-destructive">*</span>
          </Label>
          <Select
            value={billingFrequency}
            onValueChange={(val) => {
              const nextFreq = (val as BillingFrequency) ?? "monthly";
              setBillingFrequency(nextFreq);
              handleRecalculateNextBillingDate(
                billingStartDate,
                nextFreq,
                Number(billingInterval) || 1,
                customIntervalUnit
              );
            }}
          >
            <SelectTrigger id="sub-freq-select" className="h-9 w-full text-xs">
              <SelectValue placeholder="Select frequency">
                <div className="flex items-center gap-1.5 text-xs">
                  <CalendarSync className="size-3.5 text-primary" />
                  <span>
                    {getBillingFrequencyLabel(
                      billingFrequency,
                      Number(billingInterval) || 1,
                      customIntervalUnit
                    )}
                  </span>
                </div>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
              <SelectItem value="monthly">Monthly</SelectItem>
              <SelectItem value="quarterly">
                Quarterly (Every 3 months)
              </SelectItem>
              <SelectItem value="half_yearly">
                Half-Yearly (Every 6 months)
              </SelectItem>
              <SelectItem value="yearly">Yearly</SelectItem>
              <SelectItem value="custom">Custom Interval</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Custom Interval Fields */}
      {billingFrequency === "custom" && (
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-border/60 bg-muted/25 p-3">
          <div className="space-y-1.5">
            <Label htmlFor="sub-interval-input" className="text-xs font-medium">
              Repeat Every <span className="text-destructive">*</span>
            </Label>
            <Input
              id="sub-interval-input"
              name="billingInterval"
              type="number"
              min={1}
              max={365}
              value={billingInterval}
              onChange={(e) => {
                setBillingInterval(e.target.value);
                handleRecalculateNextBillingDate(
                  billingStartDate,
                  "custom",
                  Number(e.target.value) || 1,
                  customIntervalUnit
                );
              }}
              required
              className="h-8 font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sub-unit-select" className="text-xs font-medium">
              Interval Unit <span className="text-destructive">*</span>
            </Label>
            <Select
              value={customIntervalUnit}
              onValueChange={(val) => {
                const nextUnit = (val as CustomIntervalUnit) ?? "days";
                setCustomIntervalUnit(nextUnit);
                handleRecalculateNextBillingDate(
                  billingStartDate,
                  "custom",
                  Number(billingInterval) || 1,
                  nextUnit
                );
              }}
            >
              <SelectTrigger id="sub-unit-select" className="h-8 w-full text-xs">
                <SelectValue placeholder="Unit">
                  <span className="capitalize text-xs">
                    {customIntervalUnit}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="days">Days (e.g. 28-day plan)</SelectItem>
                <SelectItem value="weeks">Weeks</SelectItem>
                <SelectItem value="months">Months</SelectItem>
                <SelectItem value="years">Years</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {billingFrequency !== "custom" && (
        <input type="hidden" name="billingInterval" value="1" />
      )}

      {/* Live Normalized Cost Preview */}
      {previewCosts && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs">
          <span className="text-muted-foreground">
            Normalized Recurring Estimate:
          </span>
          <div className="flex items-center gap-3 font-mono">
            <span>
              <strong className="text-foreground">
                {formatPaiseToRupees(previewCosts.monthlyEstimatePaiseText)}
              </strong>{" "}
              <span className="text-muted-foreground">/mo</span>
            </span>
            <span className="text-muted-foreground">•</span>
            <span>
              <strong className="text-foreground">
                {formatPaiseToRupees(previewCosts.annualEstimatePaiseText)}
              </strong>{" "}
              <span className="text-muted-foreground">/yr</span>
            </span>
          </div>
        </div>
      )}

      {/* Billing Start Date & Next Billing Date */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="sub-start-date" className="text-xs font-medium">
            Billing Start Date <span className="text-destructive">*</span>
          </Label>
          <Input
            id="sub-start-date"
            name="billingStartDate"
            type="date"
            value={billingStartDate}
            onChange={(e) => {
              const nextStart = e.target.value;
              setBillingStartDate(nextStart);
              if (nextBillingDate < nextStart) {
                setNextBillingDate(nextStart);
              }
            }}
            required
            className="h-9 font-mono text-xs"
          />
          {state.fieldErrors?.billingStartDate && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.billingStartDate[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="sub-next-date" className="text-xs font-medium">
              Next Billing Date <span className="text-destructive">*</span>
            </Label>
            <button
              type="button"
              onClick={() => handleRecalculateNextBillingDate()}
              className="text-[10px] font-medium text-primary hover:underline"
            >
              +1 cycle from start
            </button>
          </div>
          <Input
            id="sub-next-date"
            name="nextBillingDate"
            type="date"
            value={nextBillingDate}
            onChange={(e) => setNextBillingDate(e.target.value)}
            required
            className="h-9 font-mono text-xs"
          />
          {state.fieldErrors?.nextBillingDate && (
            <p className="text-xs text-destructive">
              {state.fieldErrors.nextBillingDate[0]}
            </p>
          )}
        </div>
      </div>

      {/* Status & Reminder Preference */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="sub-status-select" className="text-xs font-medium">
            Subscription Status
          </Label>
          <Select
            value={status}
            onValueChange={(val) => {
              const nextStatus = (val as SubscriptionStatus) ?? "active";
              setStatus(nextStatus);
              if (nextStatus === "trial" && !trialEndDate) {
                const defaultTrialEnd = addCalendarDays(todayDateStr, 14);
                setTrialStartDate(todayDateStr);
                setTrialEndDate(defaultTrialEnd);
                setNextBillingDate(defaultTrialEnd);
              }
            }}
          >
            <SelectTrigger id="sub-status-select" className="h-9 w-full text-xs">
              <SelectValue placeholder="Status">
                <span className="text-xs">
                  {getSubscriptionStatusLabel(status)}
                </span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active (Recurring)</SelectItem>
              <SelectItem value="trial">Free / Paid Trial</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sub-reminder-select" className="text-xs font-medium">
            Payment Reminder
          </Label>
          <Select
            value={reminderKey}
            onValueChange={(val) => setReminderKey(val ?? "3")}
          >
            <SelectTrigger
              id="sub-reminder-select"
              className="h-9 w-full text-xs"
            >
              <SelectValue placeholder="Reminder preference">
                <div className="flex items-center gap-1.5 text-xs">
                  <Bell className="size-3.5 text-primary" />
                  <span className="truncate">
                    {selectedReminderOption.label}
                  </span>
                </div>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {REMINDER_OPTIONS.map((opt) => (
                <SelectItem key={opt.key} value={opt.key}>
                  <span className="text-xs">{opt.label}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Trial Dates (shown when status === 'trial' or trial dates exist) */}
      {(status === "trial" || trialStartDate || trialEndDate) && (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-sky-500/25 bg-sky-500/5 p-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sub-trial-start" className="text-xs font-medium">
              Trial Start Date
            </Label>
            <Input
              id="sub-trial-start"
              name="trialStartDate"
              type="date"
              value={trialStartDate}
              onChange={(e) => setTrialStartDate(e.target.value)}
              className="h-8 font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sub-trial-end" className="text-xs font-medium">
              Trial End Date{" "}
              {status === "trial" && (
                <span className="text-destructive">*</span>
              )}
            </Label>
            <Input
              id="sub-trial-end"
              name="trialEndDate"
              type="date"
              value={trialEndDate}
              onChange={(e) => {
                setTrialEndDate(e.target.value);
                if (status === "trial" && e.target.value) {
                  setNextBillingDate(e.target.value);
                }
              }}
              required={status === "trial"}
              className="h-8 font-mono text-xs"
            />
            {state.fieldErrors?.trialEndDate && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.trialEndDate[0]}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Category & Account Reference */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="sub-category-select" className="text-xs font-medium">
            Expense Category{" "}
            <span className="font-normal text-muted-foreground">(Optional)</span>
          </Label>
          <Select
            value={categoryId}
            onValueChange={(val) => setCategoryId(val ?? "none")}
          >
            <SelectTrigger
              id="sub-category-select"
              className="h-9 w-full text-xs"
            >
              <SelectValue placeholder="Uncategorized">
                {selectedCategory ? (
                  <div className="flex items-center gap-2 min-w-0 text-xs">
                    <span
                      className="flex size-4 shrink-0 items-center justify-center rounded text-white"
                      style={{
                        backgroundColor: selectedCategory.color || "#8B5CF6",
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
              {availableCategories
                .filter((c) => c.isActive || c.id === categoryId)
                .map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className="flex size-4 items-center justify-center rounded text-white"
                        style={{ backgroundColor: cat.color || "#8B5CF6" }}
                      >
                        <CategoryIcon iconName={cat.icon} className="size-2.5" />
                      </span>
                      <span>
                        {cat.name}
                        {!cat.isActive ? " (Archived)" : ""}
                      </span>
                    </div>
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sub-account-select" className="text-xs font-medium">
            Default Payment Account{" "}
            <span className="font-normal text-muted-foreground">(Optional)</span>
          </Label>
          <Select
            value={accountId}
            onValueChange={(val) => setAccountId(val ?? "none")}
          >
            <SelectTrigger
              id="sub-account-select"
              className="h-9 w-full text-xs"
            >
              <SelectValue placeholder="No default account">
                {selectedAccount ? (
                  <div className="flex items-center gap-2 min-w-0 text-xs">
                    <AccountTypeIcon type={selectedAccount.accountType} />
                    <span className="truncate font-medium">
                      {selectedAccount.name}
                    </span>
                  </div>
                ) : (
                  <span className="text-muted-foreground text-xs">
                    No default account
                  </span>
                )}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No default account</SelectItem>
              {availableAccounts
                .filter((a) => a.isActive || a.id === accountId)
                .map((acc) => (
                  <SelectItem key={acc.id} value={acc.id}>
                    <div className="flex items-center gap-2 text-xs">
                      <AccountTypeIcon type={acc.accountType} />
                      <span>
                        {acc.name}
                        {!acc.isActive ? " (Archived)" : ""}
                      </span>
                    </div>
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Description / Notes */}
      <div className="space-y-1.5">
        <Label htmlFor="sub-desc-input" className="text-xs font-medium">
          Description / Notes{" "}
          <span className="font-normal text-muted-foreground">(Optional)</span>
        </Label>
        <Input
          id="sub-desc-input"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. 4K UHD Family Plan, Auto-debited via UPI Mandate"
          maxLength={500}
          className="h-9 text-xs"
        />
      </div>

      {/* Accounting Notice */}
      <div className="flex items-start gap-2 rounded-xl border border-border/60 bg-muted/20 p-3 text-[11px] text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <span>
          Creating or editing a subscription tracks your recurring schedule and reminders without deducting money from your accounts. Record actual payments when billed.
        </span>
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
        <Button type="submit" size="sm" disabled={isPending} className="gap-1.5">
          {isPending ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>{mode === "edit" ? "Saving..." : "Creating..."}</span>
            </>
          ) : mode === "edit" ? (
            <>
              <Pencil className="size-3.5" />
              <span>Save Changes</span>
            </>
          ) : (
            <>
              <Plus className="size-3.5" />
              <span>Create Subscription</span>
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SubscriptionFormDialog({
  mode,
  open,
  onOpenChange,
  subscription,
  availableCategories,
  availableAccounts,
  todayDateStr,
  onSuccess,
}: SubscriptionFormDialogProps) {
  const formKey =
    mode === "edit" && subscription
      ? `edit-sub-${subscription.id}-${subscription.updatedAt}`
      : "create-new-sub";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            {mode === "edit" ? "Edit Subscription" : "Add Subscription"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {mode === "edit"
              ? "Update billing schedule, recurring amount, trial window, or reminder settings."
              : "Track a recurring subscription commitment, billing cadence, and reminder preference."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <SubscriptionFormInner
            key={formKey}
            mode={mode}
            subscription={subscription}
            availableCategories={availableCategories}
            availableAccounts={availableAccounts}
            todayDateStr={todayDateStr}
            onOpenChange={onOpenChange}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
