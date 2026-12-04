"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { generateEventsCsv } from "@/lib/cash-flow/engine";
import type { NormalizedCashFlowEvent } from "@/lib/cash-flow/types";
import { Download, FileSpreadsheet } from "lucide-react";

interface TransactionDrilldownSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  events: NormalizedCashFlowEvent[];
}

export function TransactionDrilldownSheet({
  open,
  onOpenChange,
  title,
  subtitle,
  events,
}: TransactionDrilldownSheetProps) {
  const handleExportCsv = () => {
    const csv = generateEventsCsv(events);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coinsight-cash-flow-drilldown.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto border-l border-border bg-background p-0 data-[side=right]:sm:max-w-2xl"
      >
        <SheetHeader className="border-b border-border/70 bg-card/60 px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="size-4 text-primary" />
              <SheetTitle className="text-base font-bold">{title}</SheetTitle>
            </div>
            {events.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportCsv}
                className="h-7 gap-1.5 text-xs"
              >
                <Download className="size-3.5" />
                Export CSV
              </Button>
            )}
          </div>
          {subtitle && (
            <SheetDescription className="text-xs">{subtitle}</SheetDescription>
          )}
        </SheetHeader>

        <div className="p-6">
          {events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 bg-card/40 p-10 text-center text-xs text-muted-foreground">
              No underlying cash flow records match this selection.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border/70 bg-card/40">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="text-xs font-semibold">Date</TableHead>
                    <TableHead className="text-xs font-semibold">
                      Description
                    </TableHead>
                    <TableHead className="text-xs font-semibold">
                      Class / Source
                    </TableHead>
                    <TableHead className="text-xs font-semibold">
                      Account
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold">
                      Amount
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((ev) => (
                    <TableRow key={ev.id} className="hover:bg-muted/20">
                      <TableCell className="font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {ev.eventDate}
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="block font-medium text-foreground">
                          {ev.description}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {ev.categoryName}
                        </span>
                      </TableCell>
                      <TableCell className="text-[11px] capitalize text-muted-foreground">
                        {ev.cashFlowClass} • {ev.eventSource.replace(/_/g, " ")}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {ev.accountName}
                      </TableCell>
                      <TableCell
                        className={`text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                          ev.cashFlowClass === "transfer" && !ev.isBoundaryTransfer
                            ? "text-sky-600 dark:text-sky-400"
                            : ev.direction === "inflow"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {ev.direction === "inflow" ? "+" : "-"}
                        {formatPaiseToRupees(ev.amountPaise)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
