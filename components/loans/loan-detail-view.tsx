"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatPaiseToRupees } from "@/lib/finance/money";
import type { InterestCalculationResult } from "@/lib/loans/interest";
import type {
  AccountBalance,
  LoanDisbursement,
  LoanPrincipalMovement,
  LoanRepayment,
  LoanSummary,
} from "@/src/types/database.types";
import { LoanStatusBadge, LoanTypeBadge } from "./loan-status-badge";
import { LoanRepaymentDialog } from "./loan-repayment-dialog";
import { LoanDisburseDialog } from "./loan-disburse-dialog";
import { LoanRepaymentHistory } from "./loan-repayment-history";
import { LoanAuditTimeline } from "./loan-audit-timeline";
import { deleteLoanAction } from "@/lib/loans/actions";
import {
  ArrowLeft,
  Banknote,
  Clock,
  Coins,
  History,
  Info,
  Percent,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

interface LoanDetailViewProps {
  loan: LoanSummary;
  disbursements: (LoanDisbursement & {
    accounts: { name: string; currency: string } | null;
  })[];
  repayments: (LoanRepayment & {
    accounts: { name: string; currency: string } | null;
  })[];
  movements: (LoanPrincipalMovement & {
    accounts: { name: string; currency: string } | null;
  })[];
  interestMetrics: InterestCalculationResult;
  accounts: AccountBalance[];
}

export function LoanDetailView({
  loan,
  disbursements,
  repayments,
  movements,
  interestMetrics,
  accounts,
}: LoanDetailViewProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);

  const canDelete = !loan.is_disbursed && movements.length === 0 && repayments.length === 0;

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this undisbursed loan?")) {
      return;
    }

    setIsDeleting(true);
    try {
      const res = await deleteLoanAction(loan.loan_id);
      if (!res.success) {
        toast.error(res.error || "Failed to delete loan.");
        setIsDeleting(false);
        return;
      }
      toast.success("Undisbursed loan deleted successfully.");
      router.push("/loans");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete loan.");
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Navigation */}
      <div className="flex items-center gap-2">
        <Link
          href="/loans"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          Back to all loans
        </Link>
      </div>

      {/* Main Header Card */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border p-6 bg-card shadow-2xs">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {loan.contact_name}
            </h1>
            <LoanTypeBadge type={loan.type} />
            <LoanStatusBadge status={loan.status} isOverdue={loan.is_overdue} />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            {loan.contact_phone && (
              <span>Phone: {loan.contact_phone}</span>
            )}
            {loan.contact_email && (
              <span>Email: {loan.contact_email}</span>
            )}
            <span>Started: {loan.start_date}</span>
            {loan.due_date && <span>Due: {loan.due_date}</span>}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {loan.is_disbursed && loan.status !== "settled" && loan.status !== "closed" && (
            <LoanRepaymentDialog loan={loan} accounts={accounts} />
          )}

          {!loan.is_disbursed && (
            <LoanDisburseDialog loan={loan} accounts={accounts} />
          )}

          {canDelete && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting}
              className="gap-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/20"
            >
              <Trash2 className="size-3.5" />
              Delete Contract
            </Button>
          )}
        </div>
      </div>

      {/* Financial Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Outstanding Principal */}
        <Card className="border-border/60 shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Outstanding Principal
            </CardTitle>
            <Coins className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {formatPaiseToRupees(loan.outstanding_principal)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Contractual:{" "}
              <span className="font-medium text-foreground">
                {formatPaiseToRupees(loan.principal_amount)}
              </span>
            </p>
          </CardContent>
        </Card>

        {/* Principal Repaid */}
        <Card className="border-border/60 shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Principal Repaid
            </CardTitle>
            <Banknote className="size-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
              {formatPaiseToRupees(loan.total_repaid_principal)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {loan.effective_repayment_count} effective payments recorded
            </p>
          </CardContent>
        </Card>

        {/* Disbursed Status */}
        <Card className="border-border/60 shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Disbursed Principal
            </CardTitle>
            <Clock className="size-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {formatPaiseToRupees(loan.disbursed_principal)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {loan.undisbursed_principal > 0 ? (
                <span className="text-amber-600 font-medium">
                  {formatPaiseToRupees(loan.undisbursed_principal)} undisbursed
                </span>
              ) : (
                <span className="text-emerald-600 font-medium">
                  Fully disbursed
                </span>
              )}
            </p>
          </CardContent>
        </Card>

        {/* Interest Summary */}
        <Card className="border-border/60 shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Interest ({loan.interest_type})
            </CardTitle>
            <Percent className="size-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {formatPaiseToRupees(loan.total_interest_paid)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {loan.interest_type === "none"
                ? "Interest-free agreement"
                : loan.interest_type === "fixed"
                ? `Agreed fixed: ${formatPaiseToRupees(loan.fixed_interest_amount)}`
                : `${loan.interest_rate}% ${loan.interest_period} (Est: ${formatPaiseToRupees(interestMetrics.expectedInterestPaise)})`}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs: Repayments vs Movements vs Agreement Details */}
      <Tabs defaultValue="repayments" className="space-y-4">
        <TabsList className="bg-muted/40 p-1">
          <TabsTrigger value="repayments" className="gap-2 text-xs">
            <History className="size-3.5" />
            Repayment History ({repayments.length})
          </TabsTrigger>
          <TabsTrigger value="movements" className="gap-2 text-xs">
            <Coins className="size-3.5" />
            Ledger Movements ({movements.length})
          </TabsTrigger>
          <TabsTrigger value="details" className="gap-2 text-xs">
            <Info className="size-3.5" />
            Agreement Terms & Notes
          </TabsTrigger>
        </TabsList>

        <TabsContent value="repayments" className="space-y-4">
          <LoanRepaymentHistory repayments={repayments} onRefresh={() => router.refresh()} />
        </TabsContent>

        <TabsContent value="movements" className="space-y-4">
          <LoanAuditTimeline movements={movements} />
        </TabsContent>

        <TabsContent value="details">
          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Agreement Specifications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <span className="text-muted-foreground block">Agreement Type</span>
                  <span className="font-semibold capitalize text-foreground">{loan.type}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Interest Model</span>
                  <span className="font-semibold capitalize text-foreground">{loan.interest_type}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Start Date</span>
                  <span className="font-semibold text-foreground">{loan.start_date}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Due Date</span>
                  <span className="font-semibold text-foreground">{loan.due_date || "Not set"}</span>
                </div>
                {disbursements.length > 0 && (
                  <div>
                    <span className="text-muted-foreground block">Disbursement Account</span>
                    <span className="font-semibold text-foreground">
                      {disbursements[0].accounts?.name || "Recorded"}
                    </span>
                  </div>
                )}
                {interestMetrics.accruedInterestPaise > BigInt(0) && (
                  <div>
                    <span className="text-muted-foreground block">Accrued Interest to Date</span>
                    <span className="font-semibold text-purple-600 dark:text-purple-400">
                      {formatPaiseToRupees(interestMetrics.accruedInterestPaise)}
                    </span>
                  </div>
                )}
              </div>

              {loan.notes && (
                <div className="pt-2 border-t">
                  <span className="text-muted-foreground block mb-1">Contract Notes</span>
                  <p className="text-sm text-foreground bg-muted/20 p-3 rounded-lg border">
                    {loan.notes}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
