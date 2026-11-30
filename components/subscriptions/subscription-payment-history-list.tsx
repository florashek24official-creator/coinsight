"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  History,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { SubscriptionPaymentItem } from "@/lib/subscriptions/actions";
import type { AccountType } from "@/src/types/database.types";

interface SubscriptionPaymentHistoryListProps {
  payments: SubscriptionPaymentItem[];
  showSubscriptionBadge?: boolean;
  page?: number;
  totalPages?: number;
  totalCount?: number;
  onPageChange?: (nextPage: number) => void;
  isLoading?: boolean;
  emptyMessage?: string;
}

function AccountIcon({ type }: { type: AccountType }) {
  switch (type) {
    case "bank":
      return <Building2 className="size-3 text-primary" />;
    case "credit_card":
      return <CreditCard className="size-3 text-amber-500" />;
    default:
      return <Wallet className="size-3 text-emerald-500" />;
  }
}

export function SubscriptionPaymentHistoryList({
  payments,
  showSubscriptionBadge = false,
  page = 1,
  totalPages = 1,
  totalCount,
  onPageChange,
  isLoading = false,
  emptyMessage = "No linked subscription payments recorded yet.",
}: SubscriptionPaymentHistoryListProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <History className="size-4 text-primary" />
          <span>Verified Subscription Payment History</span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3.5 text-emerald-500" />
          <span>
            1:1 linked to actual expense transactions in your financial ledger
          </span>
        </div>
      </div>

      {payments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-background/35 p-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl border border-border/60 bg-muted/40 text-muted-foreground">
            <History className="size-5" />
          </span>
          <p className="mt-3 text-sm font-semibold text-foreground">
            No Recorded Payments
          </p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border/50 overflow-hidden rounded-2xl border border-border/60 bg-background/45">
          {payments.map((payment) => {
            const formattedPaidDate = new Date(
              `${payment.paidDate}T00:00:00Z`
            ).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            });

            const formattedPeriodDate = new Date(
              `${payment.billingPeriodDate}T00:00:00Z`
            ).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            });

            return (
              <div
                key={payment.id}
                className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
                    <ArrowUpRight className="size-4" />
                  </span>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        Subscription Payment
                      </span>

                      {showSubscriptionBadge && (
                        <Link
                          href={`/subscriptions/${payment.subscriptionId}`}
                          className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[10px] font-medium text-foreground transition-colors hover:border-primary/40"
                        >
                          {payment.subscriptionName}
                        </Link>
                      )}

                      {payment.transaction && (
                        <Badge
                          variant="outline"
                          className="border-primary/30 bg-primary/10 text-primary text-[10px] gap-1"
                        >
                          <AccountIcon type={payment.transaction.accountType} />
                          <span>
                            Paid via {payment.transaction.accountName}
                          </span>
                        </Badge>
                      )}

                      {payment.transaction?.categoryName && (
                        <Badge variant="secondary" className="text-[10px] font-normal">
                          {payment.transaction.categoryName}
                        </Badge>
                      )}
                    </div>

                    {payment.note && (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <FileText className="size-3 shrink-0 text-muted-foreground/70" />
                        <span className="break-words">{payment.note}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3" />
                        Paid: {formattedPaidDate}
                      </span>
                      <span>•</span>
                      <span>Billing cycle: {formattedPeriodDate}</span>
                      <span>•</span>
                      <Link
                        href={`/transactions?startDate=${payment.paidDate}&endDate=${payment.paidDate}`}
                        className="font-medium text-primary hover:underline"
                      >
                        View in Transactions Ledger
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:flex-col sm:items-end sm:justify-center shrink-0">
                  <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                    {formatPaiseToRupees(payment.amountPaise)}
                  </span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                    Linked Expense Tx
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {onPageChange && totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
          <span>
            Page <strong className="text-foreground">{page}</strong> of{" "}
            <strong className="text-foreground">{totalPages}</strong>
            {typeof totalCount === "number" ? ` (${totalCount} payments)` : ""}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => onPageChange(page - 1)}
              className="h-7 gap-1 px-2.5 text-xs"
            >
              <ChevronLeft className="size-3.5" />
              Prev
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => onPageChange(page + 1)}
              className="h-7 gap-1 px-2.5 text-xs"
            >
              Next
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
