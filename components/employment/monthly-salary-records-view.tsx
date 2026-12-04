"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatPaiseToRupees } from "@/lib/finance/money";
import { SalaryPeriodStatusBadge } from "./employment-status-badge";
import { SalaryPaymentDialog } from "./salary-payment-dialog";
import { PayslipDetailSheet } from "./payslip-detail-sheet";
import { SalaryHistoryView } from "./salary-history-view";
import { DeductionsView } from "./deductions-view";
import { formatCalendarDate, formatPeriodMonth } from "./employment-formatters";
import {
  backfillSalaryPeriodsAction,
  generateSalaryPeriodAction,
  skipSalaryPeriodAction,
} from "@/lib/employment/actions";
import type {
  AccountBalance,
  EmploymentProfile,
  SalaryPayment,
  SalaryPeriodSummary,
} from "@/src/types/database.types";
import {
  Calendar,
  CalendarPlus,
  CalendarSync,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  PauseCircle,
  Search,
} from "lucide-react";
import { toast } from "sonner";

type PayrollSubView = "payslips" | "ledger" | "deductions";

interface MonthlySalaryRecordsViewProps {
  periods: SalaryPeriodSummary[];
  profiles: EmploymentProfile[];
  accounts: AccountBalance[];
  payments?: Array<
    SalaryPayment & {
      accounts: { name: string; currency: string } | null;
    }
  >;
}

const STATUS_FILTER_LABELS: Record<string, string> = {
  all: "All Statuses",
  generated: "Pending Credit",
  partially_paid: "Partially Paid",
  paid: "Paid",
  overdue: "Overdue",
  skipped: "Skipped",
};

export function MonthlySalaryRecordsView({
  periods,
  profiles,
  accounts,
  payments = [],
}: MonthlySalaryRecordsViewProps) {
  const router = useRouter();
  const [subView, setSubView] = useState<PayrollSubView>("payslips");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedProfile, setSelectedProfile] = useState("all");
  const [isGenerating, setIsGenerating] = useState(false);

  // Payslip detail drawer state
  const [inspectingPeriodId, setInspectingPeriodId] = useState<string | null>(
    null
  );

  // Generate Specific Month Dialog state
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [genProfileId, setGenProfileId] = useState(profiles[0]?.id || "");
  const [genMonth, setGenMonth] = useState(
    new Date().toISOString().substring(0, 7)
  );
  const [isGeneratingSingle, setIsGeneratingSingle] = useState(false);

  // Clean Skip Period Dialog (replaces ugly window.prompt)
  const [skippingPeriod, setSkippingPeriod] =
    useState<SalaryPeriodSummary | null>(null);
  const [skipReason, setSkipReason] = useState("");
  const [isSkipping, setIsSkipping] = useState(false);

  const inspectingPeriod = useMemo(
    () =>
      periods.find((p) => p.salary_period_id === inspectingPeriodId) || null,
    [periods, inspectingPeriodId]
  );

  const filteredPeriods = useMemo(() => {
    return periods.filter((p) => {
      if (selectedStatus !== "all") {
        if (selectedStatus === "overdue") {
          if (!p.is_overdue && p.status !== "overdue") return false;
        } else if (p.status !== selectedStatus) {
          return false;
        }
      }
      if (
        selectedProfile !== "all" &&
        p.employment_profile_id !== selectedProfile
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const prettyMonth = formatPeriodMonth(p.period_month).toLowerCase();
        return (
          p.period_month.toLowerCase().includes(q) ||
          prettyMonth.includes(q) ||
          p.company_name.toLowerCase().includes(q) ||
          p.designation.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [periods, selectedStatus, selectedProfile, searchQuery]);

  const selectedProfileObj = profiles.find((p) => p.id === selectedProfile);
  const selectedGenProfileObj = profiles.find((p) => p.id === genProfileId);

  const handleBackfill = async () => {
    if (profiles.length === 0) {
      toast.error("Please create an employment profile first.");
      return;
    }
    const profileId =
      selectedProfile !== "all" ? selectedProfile : profiles[0]?.id;
    if (!profileId) return;

    setIsGenerating(true);
    try {
      const res = await backfillSalaryPeriodsAction(profileId);
      if (!res.success) {
        toast.error(res.error || "Failed to sync salary periods.");
        return;
      }
      const count = res.data?.generatedCount || 0;
      toast.success(
        count > 0
          ? `Synced ${count} missing monthly payslip(s) up to this month.`
          : "All monthly payslips from your joining date are already generated."
      );
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to sync.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateSingleMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genProfileId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(genMonth)) {
      toast.error("Please select an employer and a valid month.");
      return;
    }

    setIsGeneratingSingle(true);
    try {
      const res = await generateSalaryPeriodAction(genProfileId, genMonth);
      if (!res.success) {
        toast.error(res.error || "Could not generate payslip.");
        return;
      }
      toast.success(`${formatPeriodMonth(genMonth)} payslip generated!`);
      setGenerateDialogOpen(false);
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to generate payslip."
      );
    } finally {
      setIsGeneratingSingle(false);
    }
  };

  const handleConfirmSkip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skippingPeriod) return;
    if (skipReason.trim().length < 3) {
      toast.error("Please enter a brief reason (at least 3 characters).");
      return;
    }

    setIsSkipping(true);
    try {
      const res = await skipSalaryPeriodAction({
        periodId: skippingPeriod.salary_period_id,
        reason: skipReason.trim(),
      });
      if (!res.success) {
        toast.error(res.error || "Failed to skip salary period.");
        return;
      }
      toast.success(
        `${formatPeriodMonth(skippingPeriod.period_month)} marked as skipped.`
      );
      setSkippingPeriod(null);
      setSkipReason("");
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to skip period."
      );
    } finally {
      setIsSkipping(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation Toggle: Payslips vs Deposit Ledger vs Deductions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/70 bg-card/70 p-1">
          {[
            {
              key: "payslips" as const,
              label: "Monthly Payslips",
              icon: FileText,
              count: periods.length,
            },
            {
              key: "ledger" as const,
              label: "Deposit Ledger",
              icon: History,
              count: payments.length,
            },
            {
              key: "deductions" as const,
              label: "Tax & Deductions",
              icon: FileSpreadsheet,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = subView === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSubView(item.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-primary/15 text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "size-3.5",
                    active ? "text-primary" : "text-muted-foreground"
                  )}
                />
                <span>{item.label}</span>
                {typeof item.count === "number" && (
                  <span className="rounded-full bg-background/80 px-1.5 py-0.2 font-mono text-[10px]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {subView === "payslips" && profiles.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setGenerateDialogOpen(true)}
              className="gap-1.5 text-xs font-medium"
            >
              <CalendarPlus className="size-3.5 text-primary" />
              Generate Month
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBackfill}
              disabled={isGenerating}
              className="gap-1.5 text-xs font-medium"
            >
              {isGenerating ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CalendarSync className="size-3.5" />
              )}
              Sync Missing Months
            </Button>
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* VIEW A: MONTHLY PAYSLIPS                                            */}
      {/* =================================================================== */}
      {subView === "payslips" && (
        <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
          {/* Filter Controls */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search month or employer..."
                  className="h-8 pl-8 text-xs"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <Select
                value={selectedStatus}
                onValueChange={(val) => setSelectedStatus(val ?? "all")}
              >
                <SelectTrigger className="h-8 w-40 text-xs">
                  <SelectValue placeholder="All Statuses">
                    {STATUS_FILTER_LABELS[selectedStatus] || "All Statuses"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="generated">Pending Credit</SelectItem>
                  <SelectItem value="partially_paid">Partially Paid</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                  <SelectItem value="skipped">Skipped</SelectItem>
                </SelectContent>
              </Select>

              {profiles.length > 1 && (
                <Select
                  value={selectedProfile}
                  onValueChange={(val) => setSelectedProfile(val ?? "all")}
                >
                  <SelectTrigger className="h-8 w-48 text-xs">
                    <SelectValue placeholder="All Employers">
                      {selectedProfile === "all"
                        ? "All Employers"
                        : selectedProfileObj?.company_name || "All Employers"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Employers</SelectItem>
                    {profiles.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.company_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <p className="text-[11px] text-muted-foreground">
              Click any month to inspect itemized payslip or override components
            </p>
          </div>

          {filteredPeriods.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 bg-background/40 p-10 text-center">
              <Calendar className="mx-auto mb-3 size-10 text-muted-foreground" />
              <h3 className="text-base font-semibold text-foreground">
                {periods.length === 0
                  ? "No Monthly Payslips Generated Yet"
                  : "No Payslips Match Your Filter"}
              </h3>
              <p className="mx-auto mt-1 mb-4 max-w-sm text-xs text-muted-foreground">
                {periods.length === 0
                  ? "Sync monthly payslips from your joining date or generate a single month to track expected salary deposits."
                  : "Try resetting your status filter or clearing the search query."}
              </p>
              {periods.length === 0 && profiles.length > 0 && (
                <Button
                  size="sm"
                  onClick={handleBackfill}
                  disabled={isGenerating}
                  className="gap-1.5 text-xs"
                >
                  {isGenerating ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <CalendarSync className="size-3.5" />
                  )}
                  Sync Monthly Payslips
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border/70 bg-background/40">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="text-xs font-semibold">
                      Salary Month
                    </TableHead>
                    <TableHead className="text-xs font-semibold">
                      Employer &amp; Payday
                    </TableHead>
                    <TableHead className="text-xs font-semibold">
                      Gross Pay
                    </TableHead>
                    <TableHead className="text-xs font-semibold">
                      Deductions
                    </TableHead>
                    <TableHead className="text-xs font-semibold">
                      Net Take-home
                    </TableHead>
                    <TableHead className="text-xs font-semibold">
                      Balance
                    </TableHead>
                    <TableHead className="text-xs font-semibold">
                      Status
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPeriods.map((period) => (
                    <TableRow
                      key={period.salary_period_id}
                      onClick={() =>
                        setInspectingPeriodId(period.salary_period_id)
                      }
                      className="cursor-pointer transition-colors hover:bg-muted/25"
                    >
                      <TableCell className="text-xs font-semibold text-foreground">
                        <span>{formatPeriodMonth(period.period_month)}</span>
                        {period.is_overridden && (
                          <span className="mt-0.5 block w-fit rounded bg-primary/10 px-1.5 py-0.2 text-[10px] font-medium text-primary">
                            Adjusted
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="block font-medium text-foreground">
                          {period.company_name}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          Payday {formatCalendarDate(period.expected_payday)}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium tabular-nums">
                        {formatPaiseToRupees(period.gross_salary_paise)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium text-rose-600 tabular-nums dark:text-rose-400">
                        -{formatPaiseToRupees(period.total_deductions_paise)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold text-foreground tabular-nums">
                        {formatPaiseToRupees(period.net_salary_paise)}
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">
                        {period.outstanding_paise > 0 &&
                        period.status !== "skipped" ? (
                          <span className="font-semibold text-amber-600 dark:text-amber-400">
                            {formatPaiseToRupees(period.outstanding_paise)} due
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            {period.status === "skipped" ? "—" : "Settled"}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <SalaryPeriodStatusBadge
                          status={period.status}
                          isOverdue={period.is_overdue}
                        />
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setInspectingPeriodId(period.salary_period_id)
                            }
                            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                          >
                            Payslip
                          </Button>

                          {period.status !== "paid" &&
                            period.status !== "skipped" &&
                            period.status !== "cancelled" && (
                              <SalaryPaymentDialog
                                period={period}
                                accounts={accounts}
                                trigger={
                                  <Button
                                    size="sm"
                                    className="h-7 px-2.5 text-xs"
                                  >
                                    Confirm
                                  </Button>
                                }
                              />
                            )}

                          {period.status !== "paid" &&
                            period.status !== "skipped" &&
                            period.total_paid_paise === 0 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                title="Skip this month"
                                onClick={() => {
                                  setSkippingPeriod(period);
                                  setSkipReason("");
                                }}
                                className="size-7 p-0 text-muted-foreground hover:text-amber-600"
                              >
                                <PauseCircle className="size-3.5" />
                              </Button>
                            )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW B: DEPOSIT LEDGER                                              */}
      {/* =================================================================== */}
      {subView === "ledger" && (
        <SalaryHistoryView payments={payments} periods={periods} />
      )}

      {/* =================================================================== */}
      {/* VIEW C: TAX & DEDUCTIONS                                            */}
      {/* =================================================================== */}
      {subView === "deductions" && <DeductionsView periods={periods} />}

      {/* Payslip Detail & Override Drawer */}
      <PayslipDetailSheet
        period={inspectingPeriod}
        open={Boolean(inspectingPeriod)}
        onOpenChange={(open) => {
          if (!open) setInspectingPeriodId(null);
        }}
        accounts={accounts}
        onChanged={() => router.refresh()}
      />

      {/* Generate Single Month Dialog */}
      <Dialog open={generateDialogOpen} onOpenChange={setGenerateDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarPlus className="size-5 text-primary" />
              Generate Monthly Payslip
            </DialogTitle>
            <DialogDescription>
              Create a salary record for a specific month using your active salary structure.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleGenerateSingleMonth} className="space-y-4 pt-1">
            {profiles.length > 1 && (
              <div className="space-y-1.5">
                <Label htmlFor="genProfile" className="text-xs">
                  Employer
                </Label>
                <Select
                  value={genProfileId}
                  onValueChange={(val) => setGenProfileId(val ?? "")}
                >
                  <SelectTrigger id="genProfile" className="h-9 w-full text-xs">
                    <SelectValue placeholder="Choose employer">
                      {selectedGenProfileObj?.company_name || "Choose employer"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {profiles.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.company_name} ({p.designation})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="genMonth" className="text-xs">
                Salary Month *
              </Label>
              <Input
                id="genMonth"
                type="month"
                className="h-9 text-xs"
                value={genMonth}
                onChange={(e) => setGenMonth(e.target.value)}
                required
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setGenerateDialogOpen(false)}
                disabled={isGeneratingSingle}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isGeneratingSingle}
                className="gap-1.5"
              >
                {isGeneratingSingle && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                Generate Payslip
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Clean Skip Month Dialog */}
      <Dialog
        open={Boolean(skippingPeriod)}
        onOpenChange={(open) => {
          if (!open) setSkippingPeriod(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PauseCircle className="size-5 text-amber-500" />
              Skip {formatPeriodMonth(skippingPeriod?.period_month)} Payslip
            </DialogTitle>
            <DialogDescription>
              Mark this salary period as skipped (for example unpaid sabbatical, career break, or notice period settlement).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmSkip} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="skipReason" className="text-xs">
                Reason for Skipping *
              </Label>
              <Input
                id="skipReason"
                className="h-9 text-xs"
                placeholder="e.g. Unpaid sabbatical month / Full & final settlement"
                value={skipReason}
                onChange={(e) => setSkipReason(e.target.value)}
                required
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSkippingPeriod(null)}
                disabled={isSkipping}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSkipping || skipReason.trim().length < 3}
                className="gap-1.5"
              >
                {isSkipping && <Loader2 className="size-4 animate-spin" />}
                Mark as Skipped
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
