"use client";

import { useEffect, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getSalaryPeriodByIdAction,
  type SalaryPaymentWithAccount,
} from "@/lib/employment/actions";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { SalaryPeriodStatusBadge } from "./employment-status-badge";
import { SalaryOverrideDialog } from "./salary-override-dialog";
import { SalaryPaymentDialog } from "./salary-payment-dialog";
import { SalaryReversalDialog } from "./salary-reversal-dialog";
import { formatCalendarDate, formatPeriodMonth } from "./employment-formatters";
import type {
  AccountBalance,
  SalaryAdjustment,
  SalaryPeriodComponent,
  SalaryPeriodSummary,
} from "@/src/types/database.types";
import {
  Banknote,
  Calendar,
  CheckCircle2,
  Coins,
  Edit3,
  FileText,
  History,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

interface PayslipDetailSheetProps {
  period: SalaryPeriodSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: AccountBalance[];
  onChanged?: () => void;
}

export function PayslipDetailSheet({
  period,
  open,
  onOpenChange,
  accounts,
  onChanged,
}: PayslipDetailSheetProps) {
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [components, setComponents] = useState<SalaryPeriodComponent[]>([]);
  const [adjustments, setAdjustments] = useState<SalaryAdjustment[]>([]);
  const [payments, setPayments] = useState<SalaryPaymentWithAccount[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const activeKey =
    open && period ? `${period.salary_period_id}:${refreshTick}` : null;
  const loading = Boolean(activeKey && loadedKey !== activeKey);

  useEffect(() => {
    if (!open || !period || !activeKey) return;
    let cancelled = false;
    getSalaryPeriodByIdAction(period.salary_period_id)
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setComponents(res.data.components);
          setAdjustments(res.data.adjustments);
          setPayments(res.data.payments);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(activeKey);
      });

    return () => {
      cancelled = true;
    };
  }, [open, period, activeKey]);

  if (!period) return null;

  const earnings = components.filter((c) => c.component_type === "earning");
  const deductions = components.filter((c) => c.component_type === "deduction");
  const benefits = components.filter(
    (c) => c.component_type === "employer_benefit"
  );

  const handleChildSuccess = () => {
    setRefreshTick((t) => t + 1);
    onChanged?.();
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto border-l border-border bg-background p-0 data-[side=right]:sm:max-w-lg"
      >
        <SheetHeader className="border-b border-border/70 bg-card/60 px-6 py-5">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <FileText className="size-4 text-primary" />
            <SheetTitle className="text-base font-bold">
              {formatPeriodMonth(period.period_month)} Payslip
            </SheetTitle>
            <SalaryPeriodStatusBadge
              status={period.status}
              isOverdue={period.is_overdue}
            />
          </div>
          <SheetDescription className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-foreground">
              {period.company_name}
            </span>
            <span>•</span>
            <span>{period.designation}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3" />
              Payday {formatCalendarDate(period.expected_payday)}
            </span>
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 p-6">
          {/* Summary Totals Card */}
          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-3">
            <div className="flex items-end justify-between">
              <div>
                <span className="block text-[11px] text-muted-foreground">
                  Net Payable Salary
                </span>
                <span className="font-mono text-2xl font-bold text-foreground tabular-nums">
                  {formatPaiseToRupees(period.net_salary_paise)}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[11px] text-muted-foreground">
                  Remaining Due
                </span>
                <span
                  className={`font-mono text-sm font-bold tabular-nums ${
                    period.outstanding_paise > 0
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {period.outstanding_paise > 0
                    ? formatPaiseToRupees(period.outstanding_paise)
                    : "Settled"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-2.5 text-xs">
              <div>
                <span className="block text-[10px] text-muted-foreground">
                  Gross Pay
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatPaiseToRupees(period.gross_salary_paise)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-muted-foreground">
                  Deductions
                </span>
                <span className="font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                  -{formatPaiseToRupees(period.total_deductions_paise)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-muted-foreground">
                  Deposited
                </span>
                <span className="font-mono font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {formatPaiseToRupees(period.total_paid_paise)}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Actions Row */}
          <div className="flex flex-wrap items-center gap-2">
            {period.status !== "paid" &&
              period.status !== "skipped" &&
              period.status !== "cancelled" && (
                <SalaryPaymentDialog
                  period={period}
                  accounts={accounts}
                  onSuccess={handleChildSuccess}
                />
              )}

            {!loading &&
              components.length > 0 &&
              period.status !== "skipped" &&
              period.status !== "cancelled" && (
                <SalaryOverrideDialog
                  period={period}
                  components={components}
                  onSuccess={handleChildSuccess}
                  trigger={
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-xs"
                    >
                      <Edit3 className="size-3.5 text-primary" />
                      Adjust This Month
                    </Button>
                  }
                />
              )}
          </div>

          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-28 w-full rounded-2xl" />
              <Skeleton className="h-28 w-full rounded-2xl" />
            </div>
          ) : (
            <>
              {/* Earnings Breakdown */}
              <div className="rounded-2xl border border-border/70 bg-card/50 overflow-hidden">
                <div className="flex items-center justify-between border-b border-border/60 bg-emerald-500/6 px-4 py-2.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <span className="flex items-center gap-1.5">
                    <Coins className="size-3.5" />
                    Earnings ({earnings.length})
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatPaiseToRupees(period.gross_salary_paise)}
                  </span>
                </div>
                <div className="divide-y divide-border/50 px-4">
                  {earnings.map((item) => {
                    const delta =
                      BigInt(item.effective_amount_paise) -
                      BigInt(item.original_amount_paise);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-medium text-foreground">
                            {item.name}
                          </span>
                          {delta !== BigInt(0) && (
                            <span className="block text-[10px] text-muted-foreground">
                              Base {formatPaiseToRupees(item.original_amount_paise)}
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="font-mono font-semibold text-foreground tabular-nums">
                            {formatPaiseToRupees(item.effective_amount_paise)}
                          </span>
                          {delta !== BigInt(0) && (
                            <span
                              className={`block font-mono text-[10px] ${
                                delta > BigInt(0)
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              {delta > BigInt(0) ? "+" : ""}
                              {formatPaiseToRupees(delta)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Deductions Breakdown */}
              <div className="rounded-2xl border border-border/70 bg-card/50 overflow-hidden">
                <div className="flex items-center justify-between border-b border-border/60 bg-rose-500/6 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  <span className="flex items-center gap-1.5">
                    <Banknote className="size-3.5" />
                    Deductions ({deductions.length})
                  </span>
                  <span className="font-mono tabular-nums">
                    -{formatPaiseToRupees(period.total_deductions_paise)}
                  </span>
                </div>
                <div className="divide-y divide-border/50 px-4">
                  {deductions.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      No deductions for this month.
                    </p>
                  ) : (
                    deductions.map((item) => {
                      const delta =
                        BigInt(item.effective_amount_paise) -
                        BigInt(item.original_amount_paise);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-medium text-foreground">
                              {item.name}
                            </span>
                            {delta !== BigInt(0) && (
                              <span className="block text-[10px] text-muted-foreground">
                                Base{" "}
                                {formatPaiseToRupees(item.original_amount_paise)}
                              </span>
                            )}
                          </div>
                          <span className="font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                            -{formatPaiseToRupees(item.effective_amount_paise)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Employer Benefits (if any) */}
              {benefits.length > 0 && (
                <div className="rounded-2xl border border-border/70 bg-card/50 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border/60 bg-violet-500/6 px-4 py-2.5 text-xs font-semibold text-violet-600 dark:text-violet-400">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="size-3.5" />
                      Employer Benefits ({benefits.length})
                    </span>
                  </div>
                  <div className="divide-y divide-border/50 px-4">
                    {benefits.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between py-2.5 text-xs"
                      >
                        <span className="font-medium text-foreground">
                          {item.name}
                        </span>
                        <span className="font-mono font-semibold text-violet-600 tabular-nums dark:text-violet-400">
                          {formatPaiseToRupees(item.effective_amount_paise)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Payment History for this Period */}
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <CheckCircle2 className="size-3.5 text-emerald-500" />
                  Bank Deposits ({payments.length})
                </h4>
                {payments.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border/60 p-3.5 text-xs text-muted-foreground">
                    No bank deposits confirmed for this month yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border/60 rounded-xl border border-border/70 bg-card/40">
                    {payments.map((p) => (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-2 p-3 text-xs ${
                          p.is_reversed ? "opacity-60 line-through" : ""
                        }`}
                      >
                        <div>
                          <span className="font-medium text-foreground">
                            {p.accounts?.name || "Bank Deposit"}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            {formatCalendarDate(p.payment_date)}
                            {p.is_reversed ? " • Reversed" : ""}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                            {formatPaiseToRupees(p.amount_paise)}
                          </span>
                          {!p.is_reversed && (
                            <SalaryReversalDialog
                              payment={p}
                              onSuccess={handleChildSuccess}
                            />
                          )}
                          {p.is_reversed && (
                            <RotateCcw className="size-3.5 text-rose-500" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Audit Trail of Adjustments */}
              {adjustments.length > 0 && (
                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <History className="size-3.5 text-primary" />
                    Adjustment Audit Log
                  </h4>
                  <div className="space-y-2">
                    {adjustments.map((adj) => (
                      <div
                        key={adj.id}
                        className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">
                            {adj.component_name}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            {formatPaiseToRupees(adj.previous_amount_paise)} &rarr;{" "}
                            <strong className="text-foreground">
                              {formatPaiseToRupees(adj.new_amount_paise)}
                            </strong>
                          </span>
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          {adj.adjustment_reason}
                        </p>
                        <p className="mt-0.5 text-[10px] text-muted-foreground/80">
                          Recorded {formatCalendarDate(adj.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
