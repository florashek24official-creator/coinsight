"use client";

import { Button } from "@/components/ui/button";
import { formatPaiseToRupees, parsePaiseNumericToBigInt } from "@/lib/finance/money";
import { generateCashFlowStatementCsv } from "@/lib/cash-flow/engine";
import type { CashFlowStatementData } from "@/lib/cash-flow/types";
import { CheckCircle2, Download, Printer } from "lucide-react";
import { cn } from "@/lib/utils";

interface CashFlowStatementProps {
  statement: CashFlowStatementData;
}

function StatementRow({
  label,
  amountPaise,
  isNegative = false,
  isSubtotal = false,
  isTotal = false,
}: {
  label: string;
  amountPaise: string;
  isNegative?: boolean;
  isSubtotal?: boolean;
  isTotal?: boolean;
}) {
  const val = parsePaiseNumericToBigInt(amountPaise);
  const displayNegative = isNegative && val > BigInt(0);

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 py-2 text-xs",
        isSubtotal && "border-t border-border/70 pt-2.5 font-semibold text-foreground",
        isTotal &&
          "border-t-2 border-primary/40 bg-primary/5 px-3 py-3 font-bold text-foreground rounded-xl mt-2"
      )}
    >
      <span className={cn(!isSubtotal && !isTotal && "text-muted-foreground")}>
        {label}
      </span>
      <span
        className={cn(
          "font-mono tabular-nums",
          displayNegative && "text-rose-600 dark:text-rose-400",
          (isSubtotal || isTotal) &&
            val > BigInt(0) &&
            !displayNegative &&
            "text-emerald-600 dark:text-emerald-400",
          (isSubtotal || isTotal) &&
            val < BigInt(0) &&
            "text-rose-600 dark:text-rose-400"
        )}
      >
        {displayNegative ? "-" : ""}
        {formatPaiseToRupees(amountPaise)}
      </span>
    </div>
  );
}

export function CashFlowStatement({ statement }: CashFlowStatementProps) {
  const handleDownloadCsv = () => {
    const csv = generateCashFlowStatementCsv(statement);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coinsight-cash-flow-statement-${statement.startDate}-to-${statement.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <CheckCircle2
            className={cn(
              "size-4",
              statement.reconcilesWithBalances
                ? "text-emerald-500"
                : "text-amber-500"
            )}
          />
          <span>
            {statement.reconcilesWithBalances
              ? "Statement reconciles with live account balances"
              : "Filtered view — balances reflect selected accounts"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadCsv}
            className="gap-1.5 text-xs"
          >
            <Download className="size-3.5" />
            Export CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="gap-1.5 text-xs"
          >
            <Printer className="size-3.5" />
            Print Report
          </Button>
        </div>
      </div>

      {/* Formal Statement Sheet */}
      <div className="glass-card rounded-2xl p-6 sm:p-8 space-y-6 print:border print:shadow-none">
        <div className="border-b border-border/70 pb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              Coinsight Financial Statement
            </p>
            <h2 className="font-heading text-xl font-bold text-foreground">
              Statement of Cash Flows
            </h2>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <span className="block capitalize font-medium text-foreground">
              {statement.granularity} Period
            </span>
            <span className="font-mono">
              {statement.startDate} to {statement.endDate}
            </span>
          </div>
        </div>

        <StatementRow
          label="Opening Liquid Cash Balance"
          amountPaise={statement.openingLiquidBalancePaise}
          isSubtotal
        />

        {/* Operating Activities */}
        <div className="space-y-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground pb-1">
            Cash Flows from Operating Activities
          </h3>
          <StatementRow
            label="Salary & Wages Received"
            amountPaise={statement.operating.salaryAndWagesPaise}
          />
          <StatementRow
            label="Bonuses & Incentives Received"
            amountPaise={statement.operating.bonusesAndIncentivesPaise}
          />
          <StatementRow
            label="Interest & Investment Income Received"
            amountPaise={statement.operating.interestReceivedPaise}
          />
          <StatementRow
            label="EPF Withdrawals Received in Bank"
            amountPaise={statement.operating.epfWithdrawalsReceivedPaise}
          />
          <StatementRow
            label="Other Operating Income"
            amountPaise={statement.operating.otherOperatingIncomePaise}
          />
          <StatementRow
            label="Ordinary Living & Operating Expenses"
            amountPaise={statement.operating.ordinaryExpensesPaise}
            isNegative
          />
          <StatementRow
            label="Subscription Payments"
            amountPaise={statement.operating.subscriptionPaymentsPaise}
            isNegative
          />
          <StatementRow
            label="Interest Paid on Debt"
            amountPaise={statement.operating.interestPaidPaise}
            isNegative
          />
          <StatementRow
            label="Net Cash Provided by Operating Activities"
            amountPaise={statement.operating.netOperatingCashFlowPaise}
            isSubtotal
          />
        </div>

        {/* Financing Activities */}
        <div className="space-y-1">
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground pb-1">
            Cash Flows from Financing Activities
          </h3>
          <StatementRow
            label="Loan Principal Received (Borrowed)"
            amountPaise={statement.financing.loanPrincipalReceivedPaise}
          />
          <StatementRow
            label="Principal Recovered from Borrowers"
            amountPaise={statement.financing.principalRecoveredFromBorrowersPaise}
          />
          <StatementRow
            label="Loan Principal Repaid"
            amountPaise={statement.financing.loanPrincipalRepaidPaise}
            isNegative
          />
          <StatementRow
            label="Money Lent to Counterparties"
            amountPaise={statement.financing.moneyLentOutPaise}
            isNegative
          />
          <StatementRow
            label="Net Cash from Financing Activities"
            amountPaise={statement.financing.netFinancingCashFlowPaise}
            isSubtotal
          />
        </div>

        {/* Other / Boundary Movements if non-zero */}
        {(parsePaiseNumericToBigInt(statement.other.boundaryTransfersNetPaise) !==
          BigInt(0) ||
          parsePaiseNumericToBigInt(statement.other.reversalAdjustmentsPaise) !==
            BigInt(0)) && (
          <div className="space-y-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground pb-1">
              Other Cash Movements &amp; Adjustments
            </h3>
            {parsePaiseNumericToBigInt(
              statement.other.boundaryTransfersNetPaise
            ) !== BigInt(0) && (
              <StatementRow
                label="Transfers Crossing Selected Account Boundary (Net)"
                amountPaise={statement.other.boundaryTransfersNetPaise}
              />
            )}
            {parsePaiseNumericToBigInt(
              statement.other.reversalAdjustmentsPaise
            ) !== BigInt(0) && (
              <StatementRow
                label="Cross-Period Reversal Adjustments"
                amountPaise={statement.other.reversalAdjustmentsPaise}
              />
            )}
          </div>
        )}

        {/* Reconciliation Footer */}
        <div className="space-y-1 pt-2">
          <StatementRow
            label="Net Increase / (Decrease) in Liquid Cash"
            amountPaise={statement.netChangeInCashPaise}
            isSubtotal
          />
          <StatementRow
            label="Closing Liquid Cash Balance"
            amountPaise={statement.closingLiquidBalancePaise}
            isTotal
          />
        </div>

        <p className="text-[11px] text-muted-foreground">
          Note: Internal transfers between your own selected accounts and non-liquid EPF employer/employee retirement contributions are excluded from consolidated liquid cash flows.
        </p>
      </div>
    </div>
  );
}
