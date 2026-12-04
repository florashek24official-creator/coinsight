"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { cn } from "@/lib/utils";
import {
  backfillSalaryPeriodsAction,
  createEmploymentProfileAction,
} from "@/lib/employment/actions";
import {
  calculateSalaryTotals,
  type ComponentAmountInput,
} from "@/lib/employment/calculations";
import { formatPaiseToRupees, parseRupeesToPaise } from "@/lib/finance/money";
import {
  COMPONENT_CATEGORY_LABELS,
  EMPLOYMENT_TYPE_LABELS,
} from "./employment-formatters";
import type {
  AccountBalance,
  SalaryComponentCategory,
  SalaryComponentType,
} from "@/src/types/database.types";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Coins,
  Loader2,
  PiggyBank,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

interface ProfileFormDialogProps {
  accounts: AccountBalance[];
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

interface ComponentRow {
  id: string;
  type: "earning" | "deduction" | "employer_benefit";
  category: SalaryComponentCategory;
  name: string;
  monthlyAmountRupees: string;
  isTaxable: boolean;
}

const STANDARD_CTC_TEMPLATE: ComponentRow[] = [
  {
    id: "1",
    type: "earning",
    category: "basic",
    name: "Basic Salary",
    monthlyAmountRupees: "50000",
    isTaxable: true,
  },
  {
    id: "2",
    type: "earning",
    category: "hra",
    name: "House Rent Allowance (HRA)",
    monthlyAmountRupees: "25000",
    isTaxable: true,
  },
  {
    id: "3",
    type: "earning",
    category: "special_allowance",
    name: "Special Allowance",
    monthlyAmountRupees: "15000",
    isTaxable: true,
  },
  {
    id: "4",
    type: "deduction",
    category: "employee_epf",
    name: "Employee Provident Fund (EPF)",
    monthlyAmountRupees: "1800",
    isTaxable: false,
  },
  {
    id: "5",
    type: "deduction",
    category: "professional_tax",
    name: "Professional Tax (PT)",
    monthlyAmountRupees: "200",
    isTaxable: false,
  },
  {
    id: "6",
    type: "employer_benefit",
    category: "employer_epf",
    name: "Employer EPF Contribution",
    monthlyAmountRupees: "1800",
    isTaxable: false,
  },
];

const SIMPLE_SALARY_TEMPLATE: ComponentRow[] = [
  {
    id: "s1",
    type: "earning",
    category: "basic",
    name: "Monthly Fixed Pay",
    monthlyAmountRupees: "75000",
    isTaxable: true,
  },
  {
    id: "s2",
    type: "deduction",
    category: "tds",
    name: "Tax Deducted at Source (TDS)",
    monthlyAmountRupees: "5000",
    isTaxable: false,
  },
];

const EARNING_CATEGORIES: SalaryComponentCategory[] = [
  "basic",
  "hra",
  "special_allowance",
  "conveyance",
  "medical",
  "incentives",
  "custom_earning",
];

const DEDUCTION_CATEGORIES: SalaryComponentCategory[] = [
  "employee_epf",
  "tds",
  "professional_tax",
  "insurance",
  "custom_deduction",
];

const BENEFIT_CATEGORIES: SalaryComponentCategory[] = [
  "employer_epf",
  "employer_eps",
  "gratuity",
  "custom_benefit",
];

const PAYDAY_TYPE_LABELS: Record<"fixed_day" | "last_day", string> = {
  fixed_day: "Fixed Day of Month",
  last_day: "Last Day of Month",
};

const WEEKEND_LABELS: Record<"before" | "after" | "exact", string> = {
  before: "Friday Before Weekend",
  after: "Monday After Weekend",
  exact: "Exact Calendar Day",
};

export function ProfileFormDialog({
  accounts,
  trigger,
  onSuccess,
}: ProfileFormDialogProps) {
  const router = useRouter();
  const nextRowIdRef = useRef(100);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Step 1: Role & Payday
  const [companyName, setCompanyName] = useState("");
  const [designation, setDesignation] = useState("");
  const [employmentType, setEmploymentType] = useState<
    "full_time" | "part_time" | "contract" | "internship"
  >("full_time");
  const [startDate, setStartDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [endDate, setEndDate] = useState("");
  const [receivingAccountId, setReceivingAccountId] = useState(
    accounts[0]?.account_id || ""
  );
  const [paydayType, setPaydayType] = useState<"fixed_day" | "last_day">(
    "last_day"
  );
  const [paydayDay, setPaydayDay] = useState("1");
  const [weekendHandling, setWeekendHandling] = useState<
    "before" | "after" | "exact"
  >("before");

  // Step 2: Salary Breakdown
  const [components, setComponents] = useState<ComponentRow[]>(
    STANDARD_CTC_TEMPLATE
  );

  // Step 3: EPF & Options
  const [includeEpf, setIncludeEpf] = useState(true);
  const [epfEstablishmentName, setEpfEstablishmentName] = useState("");
  const [epfUan, setEpfUan] = useState("");
  const [epfNumber, setEpfNumber] = useState("");
  const [autoGeneratePeriods, setAutoGeneratePeriods] = useState(true);
  const [notes, setNotes] = useState("");

  const calculationInputs: ComponentAmountInput[] = components.map((c) => {
    const parsed = parseRupeesToPaise(c.monthlyAmountRupees);
    return {
      type: c.type,
      amountPaise: parsed.success ? parsed.paiseBigInt : BigInt(0),
    };
  });
  const totals = calculateSalaryTotals(calculationInputs);

  const selectedAccount = accounts.find(
    (acc) => acc.account_id === receivingAccountId
  );

  const handleAddComponent = (
    type: "earning" | "deduction" | "employer_benefit"
  ) => {
    const defaultCategory: SalaryComponentCategory =
      type === "earning"
        ? "custom_earning"
        : type === "deduction"
          ? "custom_deduction"
          : "custom_benefit";
    nextRowIdRef.current += 1;
    const newRow: ComponentRow = {
      id: `comp-${nextRowIdRef.current}`,
      type,
      category: defaultCategory,
      name:
        type === "earning"
          ? "Other Allowance"
          : type === "deduction"
            ? "Other Deduction"
            : "Other Employer Benefit",
      monthlyAmountRupees: "0",
      isTaxable: type === "earning",
    };
    setComponents([...components, newRow]);
  };

  const handleRemoveComponent = (id: string) => {
    if (components.length <= 1) {
      toast.error("At least one salary component is required.");
      return;
    }
    setComponents(components.filter((c) => c.id !== id));
  };

  const handleComponentChange = (
    id: string,
    field: keyof ComponentRow,
    value: string | boolean | SalaryComponentType | SalaryComponentCategory
  ) => {
    setComponents(
      components.map((c) => {
        if (c.id !== id) return c;
        if (field === "category") {
          const cat = value as SalaryComponentCategory;
          const autoLabel = COMPONENT_CATEGORY_LABELS[cat];
          const shouldAutoRename =
            !c.name.trim() ||
            Object.values(COMPONENT_CATEGORY_LABELS).includes(c.name) ||
            c.name.startsWith("Other ");
          return {
            ...c,
            category: cat,
            name: shouldAutoRename && autoLabel ? autoLabel : c.name,
          };
        }
        return { ...c, [field]: value };
      })
    );
  };

  const handleNextFromStep1 = () => {
    if (!companyName.trim()) {
      toast.error("Please enter your employer or company name.");
      return;
    }
    if (!designation.trim()) {
      toast.error("Please enter your job title or designation.");
      return;
    }
    setStep(2);
  };

  const handleNextFromStep2 = () => {
    if (components.length === 0) {
      toast.error("Add at least one salary component.");
      return;
    }
    const hasEmptyName = components.some((c) => !c.name.trim());
    if (hasEmptyName) {
      toast.error("Every salary component must have a name.");
      return;
    }
    setStep(3);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      handleNextFromStep1();
      return;
    }
    if (step === 2) {
      handleNextFromStep2();
      return;
    }

    if (!companyName.trim() || !designation.trim()) {
      setStep(1);
      toast.error("Company name and designation are required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createEmploymentProfileAction({
        companyName: companyName.trim(),
        designation: designation.trim(),
        employmentType,
        startDate,
        endDate: endDate || undefined,
        receivingAccountId: receivingAccountId || undefined,
        paydayType,
        paydayDay: parseInt(paydayDay, 10) || 1,
        weekendHandling,
        ctcAnnualRupees: (Number(totals.ctcAnnualPaise) / 100).toFixed(2),
        notes: notes.trim() || undefined,
        components: components.map((c) => ({
          type: c.type,
          category: c.category,
          name: c.name.trim(),
          monthlyAmountRupees: c.monthlyAmountRupees.trim() || "0",
          isTaxable: c.isTaxable,
        })),
        epfEstablishmentName:
          includeEpf && (epfEstablishmentName.trim() || companyName.trim())
            ? (epfEstablishmentName.trim() || companyName.trim())
            : undefined,
        epfUan: includeEpf && epfUan.trim() ? epfUan.trim() : undefined,
        epfNumber: includeEpf && epfNumber.trim() ? epfNumber.trim() : undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to create employment profile.");
        setIsSubmitting(false);
        return;
      }

      if (autoGeneratePeriods && res.data?.profileId) {
        const backfillRes = await backfillSalaryPeriodsAction(res.data.profileId);
        if (backfillRes.success && (backfillRes.data?.generatedCount ?? 0) > 0) {
          toast.success(
            `Employment profile saved and ${backfillRes.data?.generatedCount} monthly payslip(s) generated!`
          );
        } else {
          toast.success("Employment profile and salary structure saved!");
        }
      } else {
        toast.success("Employment profile and salary structure saved!");
      }

      setOpen(false);
      setStep(1);
      router.refresh();
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderComponentGroup = (
    groupType: "earning" | "deduction" | "employer_benefit",
    title: string,
    subtitle: string,
    accentClass: string,
    categoryOptions: SalaryComponentCategory[]
  ) => {
    const items = components.filter((c) => c.type === groupType);
    return (
      <div className="rounded-xl border border-border/70 bg-card/50 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h5 className={cn("text-xs font-semibold", accentClass)}>
              {title} ({items.length})
            </h5>
            <p className="text-[11px] text-muted-foreground">{subtitle}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleAddComponent(groupType)}
            className="h-7 gap-1 px-2.5 text-xs"
          >
            <Plus className="size-3" />
            Add
          </Button>
        </div>

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border/60 py-3 text-center text-[11px] text-muted-foreground">
            None configured — click Add if applicable.
          </p>
        ) : (
          <div className="space-y-2">
            {items.map((comp) => (
              <div
                key={comp.id}
                className="grid grid-cols-1 gap-2 rounded-lg border border-border/50 bg-background/60 p-2 sm:grid-cols-12 sm:items-center"
              >
                <div className="sm:col-span-4">
                  <Select
                    value={comp.category}
                    onValueChange={(val) => {
                      if (val) handleComponentChange(comp.id, "category", val);
                    }}
                  >
                    <SelectTrigger className="h-8 w-full text-xs">
                      <SelectValue>
                        <span className="truncate">
                          {COMPONENT_CATEGORY_LABELS[comp.category] ||
                            comp.category}
                        </span>
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {categoryOptions.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {COMPONENT_CATEGORY_LABELS[cat] || cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-4">
                  <Input
                    className="h-8 text-xs font-medium"
                    placeholder="Label on payslip"
                    value={comp.name}
                    onChange={(e) =>
                      handleComponentChange(comp.id, "name", e.target.value)
                    }
                    required
                  />
                </div>

                <div className="flex items-center gap-1.5 sm:col-span-4">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">
                      ₹
                    </span>
                    <Input
                      className="h-8 pl-6 text-right font-mono text-xs font-semibold tabular-nums"
                      placeholder="0"
                      value={comp.monthlyAmountRupees}
                      onChange={(e) =>
                        handleComponentChange(
                          comp.id,
                          "monthlyAmountRupees",
                          e.target.value
                        )
                      }
                      required
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveComponent(comp.id)}
                    aria-label={`Remove ${comp.name}`}
                    className="size-8 shrink-0 p-0 text-muted-foreground hover:text-rose-600"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setStep(1);
      }}
    >
      <DialogTrigger
        render={
          (trigger as React.ReactElement) || (
            <Button className="gap-2 font-medium shadow-2xs">
              <Plus className="size-4" />
              Add Employment Profile
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Briefcase className="size-5 text-primary" />
            Set Up Employment &amp; Salary Structure
          </DialogTitle>
          <DialogDescription>
            Step {step} of 3 —{" "}
            {step === 1
              ? "Employer details, payday calendar, and receiving bank account."
              : step === 2
                ? "Configure your monthly earnings, deductions, and employer benefits."
                : "Optional EPF passbook setup and automatic payslip generation."}
          </DialogDescription>
        </DialogHeader>

        {/* Stepper Pills */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {[
            { num: 1 as const, label: "Role & Payday" },
            { num: 2 as const, label: "Salary Breakdown" },
            { num: 3 as const, label: "EPF & Finish" },
          ].map((item) => {
            const isCurrent = step === item.num;
            const isCompleted = step > item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => {
                  if (item.num === 1) setStep(1);
                  else if (item.num === 2) handleNextFromStep1();
                  else if (item.num === 3) {
                    if (companyName.trim() && designation.trim()) {
                      handleNextFromStep2();
                    } else {
                      handleNextFromStep1();
                    }
                  }
                }}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
                  isCurrent
                    ? "border-primary/40 bg-primary/15 text-foreground"
                    : isCompleted
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-border/60 bg-muted/30 text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex size-5 items-center justify-center rounded-full text-[10px] font-bold",
                    isCurrent
                      ? "bg-primary text-primary-foreground"
                      : isCompleted
                        ? "bg-emerald-500 text-white"
                        : "bg-muted text-muted-foreground"
                  )}
                >
                  {isCompleted ? <Check className="size-3" /> : item.num}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 pt-1">
          {/* =============================================================== */}
          {/* STEP 1: EMPLOYER & PAYDAY                                       */}
          {/* =============================================================== */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="companyName">Employer / Company Name *</Label>
                  <Input
                    id="companyName"
                    placeholder="e.g. Acme Technologies Pvt Ltd"
                    value={companyName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCompanyName(val);
                      if (!epfEstablishmentName) setEpfEstablishmentName(val);
                    }}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="designation">Job Title / Role *</Label>
                  <Input
                    id="designation"
                    placeholder="e.g. Senior Product Engineer"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="employmentType">Employment Type</Label>
                  <Select
                    value={employmentType}
                    onValueChange={(val) =>
                      setEmploymentType(
                        (val ?? "full_time") as
                          | "full_time"
                          | "part_time"
                          | "contract"
                          | "internship"
                      )
                    }
                  >
                    <SelectTrigger id="employmentType" className="h-9 w-full text-xs">
                      <SelectValue>
                        {EMPLOYMENT_TYPE_LABELS[employmentType]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full_time">Full-time</SelectItem>
                      <SelectItem value="part_time">Part-time</SelectItem>
                      <SelectItem value="contract">
                        Contract / Consultant
                      </SelectItem>
                      <SelectItem value="internship">Internship</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="startDate">Joining Date *</Label>
                  <Input
                    id="startDate"
                    type="date"
                    className="h-9 text-xs"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="endDate">Last Working Day (optional)</Label>
                  <Input
                    id="endDate"
                    type="date"
                    className="h-9 text-xs"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>

              {/* Payday Schedule & Bank Account */}
              <div className="rounded-2xl border border-border/70 bg-muted/20 p-4 space-y-4">
                <div>
                  <h4 className="text-xs font-semibold text-foreground">
                    Payday Schedule &amp; Salary Account
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Used to compute expected paydays (including leap years and weekend shifts).
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="paydayType" className="text-xs">
                      Payday Schedule
                    </Label>
                    <Select
                      value={paydayType}
                      onValueChange={(val) =>
                        setPaydayType(
                          (val ?? "last_day") as "fixed_day" | "last_day"
                        )
                      }
                    >
                      <SelectTrigger id="paydayType" className="h-9 w-full text-xs">
                        <SelectValue>{PAYDAY_TYPE_LABELS[paydayType]}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="last_day">
                          Last Day of Month
                        </SelectItem>
                        <SelectItem value="fixed_day">
                          Fixed Day of Month
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {paydayType === "fixed_day" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="paydayDay" className="text-xs">
                        Day of Month (1–31)
                      </Label>
                      <Input
                        id="paydayDay"
                        type="number"
                        min="1"
                        max="31"
                        className="h-9 text-xs"
                        value={paydayDay}
                        onChange={(e) => setPaydayDay(e.target.value)}
                        required
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="weekendHandling" className="text-xs">
                      If Payday Falls on Weekend
                    </Label>
                    <Select
                      value={weekendHandling}
                      onValueChange={(val) =>
                        setWeekendHandling(
                          (val ?? "before") as "before" | "after" | "exact"
                        )
                      }
                    >
                      <SelectTrigger
                        id="weekendHandling"
                        className="h-9 w-full text-xs"
                      >
                        <SelectValue>
                          {WEEKEND_LABELS[weekendHandling]}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="before">
                          Friday Before Weekend
                        </SelectItem>
                        <SelectItem value="after">
                          Monday After Weekend
                        </SelectItem>
                        <SelectItem value="exact">Exact Calendar Day</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="receivingAccountId" className="text-xs">
                    Default Salary Bank Account
                  </Label>
                  {accounts.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                      No active bank accounts yet — you can link one later when confirming a salary deposit.
                    </p>
                  ) : (
                    <Select
                      value={receivingAccountId}
                      onValueChange={(val) => setReceivingAccountId(val ?? "")}
                    >
                      <SelectTrigger
                        id="receivingAccountId"
                        className="h-9 w-full text-xs"
                      >
                        <SelectValue placeholder="Choose bank account">
                          {selectedAccount
                            ? `${selectedAccount.account_name} (${selectedAccount.currency})`
                            : "Choose bank account"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {accounts.map((acc) => (
                          <SelectItem
                            key={acc.account_id}
                            value={acc.account_id}
                          >
                            {acc.account_name} ({acc.currency})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 2: SALARY BREAKDOWN                                        */}
          {/* =============================================================== */}
          {step === 2 && (
            <div className="space-y-4">
              {/* Quick Template Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5">
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Sparkles className="size-3.5 text-primary" />
                  Quick Templates:
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setComponents(STANDARD_CTC_TEMPLATE);
                      setIncludeEpf(true);
                    }}
                    className="h-7 text-[11px]"
                  >
                    Indian Corporate CTC
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setComponents(SIMPLE_SALARY_TEMPLATE);
                      setIncludeEpf(false);
                    }}
                    className="h-7 text-[11px]"
                  >
                    Simple Retainer / Consultant
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                {renderComponentGroup(
                  "earning",
                  "Monthly Earnings",
                  "Cash allowances included in your monthly gross pay",
                  "text-emerald-600 dark:text-emerald-400",
                  EARNING_CATEGORIES
                )}
                {renderComponentGroup(
                  "deduction",
                  "Monthly Deductions",
                  "Withheld before bank deposit (Employee EPF, TDS, PT)",
                  "text-rose-600 dark:text-rose-400",
                  DEDUCTION_CATEGORIES
                )}
                {renderComponentGroup(
                  "employer_benefit",
                  "Employer Retirement Benefits",
                  "Part of annual CTC (e.g. Employer EPF), excluded from liquid take-home",
                  "text-violet-600 dark:text-violet-400",
                  BENEFIT_CATEGORIES
                )}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* STEP 3: EPF & AUTO-GENERATION                                   */}
          {/* =============================================================== */}
          {step === 3 && (
            <div className="space-y-4">
              {/* EPF Toggle Card */}
              <div className="rounded-2xl border border-border/70 bg-muted/20 p-4 space-y-3">
                <label
                  htmlFor="includeEpf"
                  className="flex cursor-pointer items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-500">
                      <PiggyBank className="size-4" />
                    </span>
                    <div>
                      <span className="block text-xs font-semibold text-foreground">
                        Link an EPF Passbook Account
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        Track statutory Employee + Employer Provident Fund corpus separately from bank cash.
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    id="includeEpf"
                    checked={includeEpf}
                    onChange={(e) => setIncludeEpf(e.target.checked)}
                    className="mt-1 size-4 rounded border-border accent-primary"
                  />
                </label>

                {includeEpf && (
                  <div className="grid grid-cols-1 gap-3 border-t border-border/60 pt-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="epfEstablishment" className="text-xs">
                        Establishment Name
                      </Label>
                      <Input
                        id="epfEstablishment"
                        className="h-8 text-xs"
                        placeholder={companyName || "Acme EPF Trust"}
                        value={epfEstablishmentName}
                        onChange={(e) =>
                          setEpfEstablishmentName(e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="epfUan" className="text-xs">
                        UAN (12 digits, optional)
                      </Label>
                      <Input
                        id="epfUan"
                        className="h-8 font-mono text-xs"
                        maxLength={12}
                        placeholder="100XXXXXXXXX"
                        value={epfUan}
                        onChange={(e) =>
                          setEpfUan(e.target.value.replace(/\D/g, ""))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="epfNumber" className="text-xs">
                        Member ID (optional)
                      </Label>
                      <Input
                        id="epfNumber"
                        className="h-8 font-mono text-xs"
                        placeholder="MH/BAN/0000000/000"
                        value={epfNumber}
                        onChange={(e) => setEpfNumber(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Auto-generate Monthly Payslips Toggle */}
              <label
                htmlFor="autoGeneratePeriods"
                className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/6 p-4"
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/15 text-primary">
                    <Coins className="size-4" />
                  </span>
                  <div>
                    <span className="block text-xs font-semibold text-foreground">
                      Generate monthly payslips up to current month
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      Automatically creates monthly salary records from your joining date ({startDate}) so you can confirm deposits immediately.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  id="autoGeneratePeriods"
                  checked={autoGeneratePeriods}
                  onChange={(e) => setAutoGeneratePeriods(e.target.checked)}
                  className="mt-1 size-4 rounded border-border accent-primary"
                />
              </label>

              <div className="space-y-1.5">
                <Label htmlFor="profileNotes" className="text-xs">
                  Employment Notes (optional)
                </Label>
                <Input
                  id="profileNotes"
                  className="h-9 text-xs"
                  placeholder="e.g. Notice period 60 days, annual appraisal every April"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Persistent Live Compensation Summary Bar */}
          <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-primary/20 bg-primary/5 p-3.5 text-xs sm:grid-cols-4">
            <div>
              <span className="block text-[10px] text-muted-foreground">
                Monthly Gross
              </span>
              <span className="font-mono text-xs font-bold text-foreground tabular-nums sm:text-sm">
                {formatPaiseToRupees(totals.grossPaise)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-muted-foreground">
                Deductions
              </span>
              <span className="font-mono text-xs font-bold text-rose-600 tabular-nums sm:text-sm dark:text-rose-400">
                -{formatPaiseToRupees(totals.deductionsPaise)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-muted-foreground">
                Net Take-home
              </span>
              <span className="font-mono text-xs font-bold text-emerald-600 tabular-nums sm:text-sm dark:text-emerald-400">
                {formatPaiseToRupees(totals.netPaise)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-muted-foreground">
                Est. Annual CTC
              </span>
              <span className="font-mono text-xs font-bold text-primary tabular-nums sm:text-sm">
                {formatPaiseToRupees(totals.ctcAnnualPaise)}
              </span>
            </div>
          </div>

          <DialogFooter className="flex flex-row items-center justify-between gap-2 pt-1 sm:justify-between">
            <div>
              {step > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setStep((step - 1) as 1 | 2)}
                  disabled={isSubmitting}
                  className="gap-1.5 text-xs"
                >
                  <ArrowLeft className="size-3.5" />
                  Back
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setOpen(false)}
                  disabled={isSubmitting}
                  className="text-xs"
                >
                  Cancel
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {step < 3 ? (
                <Button
                  type="button"
                  onClick={() =>
                    step === 1 ? handleNextFromStep1() : handleNextFromStep2()
                  }
                  className="gap-1.5 text-xs"
                >
                  Continue
                  <ArrowRight className="size-3.5" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="gap-2 text-xs font-semibold"
                >
                  {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                  Save Employment Profile
                </Button>
              )}
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
