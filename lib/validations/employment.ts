import { z } from "zod";
import { parseRupeesToPaise } from "../finance/money";

// ----------------------------------------------------------------------------
// Component Schema
// ----------------------------------------------------------------------------

export const salaryComponentInputSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(["earning", "deduction", "employer_benefit"]),
  category: z.enum([
    "basic",
    "hra",
    "special_allowance",
    "conveyance",
    "medical",
    "performance_bonus",
    "festival_bonus",
    "incentives",
    "arrears",
    "custom_earning",
    "employee_epf",
    "tds",
    "professional_tax",
    "insurance",
    "custom_deduction",
    "employer_epf",
    "employer_eps",
    "gratuity",
    "custom_benefit",
  ]),
  name: z.string().trim().min(1, "Component name is required").max(100),
  monthlyAmountRupees: z.string().trim().refine(
    (val) => {
      const parsed = parseRupeesToPaise(val);
      return parsed.success && parsed.paiseBigInt >= BigInt(0);
    },
    { message: "Monthly amount must be a valid non-negative rupee value" }
  ),
  isTaxable: z.boolean().default(true),
});

export type SalaryComponentInput = z.infer<typeof salaryComponentInputSchema>;

// ----------------------------------------------------------------------------
// Employment Profile & Initial Salary Structure Form Schema
// ----------------------------------------------------------------------------

export const employmentProfileFormSchema = z
  .object({
    companyName: z.string().trim().min(1, "Company name is required").max(120),
    designation: z.string().trim().min(1, "Designation is required").max(120),
    employmentType: z.enum(["full_time", "part_time", "contract", "internship"]).default("full_time"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)")
      .optional()
      .or(z.literal("")),
    receivingAccountId: z.string().uuid("Invalid receiving account").optional().or(z.literal("")),
    paydayType: z.enum(["fixed_day", "last_day"]).default("fixed_day"),
    paydayDay: z.coerce.number().int().min(1).max(31).default(1),
    weekendHandling: z.enum(["exact", "before", "after"]).default("before"),
    ctcAnnualRupees: z.string().trim().refine(
      (val) => {
        if (!val) return true;
        const parsed = parseRupeesToPaise(val);
        return parsed.success && parsed.paiseBigInt >= BigInt(0);
      },
      { message: "Annual CTC must be a valid non-negative rupee value" }
    ).optional().or(z.literal("")),
    notes: z.string().trim().max(1000).optional().or(z.literal("")),
    components: z.array(salaryComponentInputSchema).min(1, "At least one salary component is required"),
    
    // Optional EPF Account details
    epfEstablishmentName: z.string().trim().max(120).optional().or(z.literal("")),
    epfUan: z
      .string()
      .trim()
      .refine((val) => !val || /^\d{12}$/.test(val), {
        message: "UAN must be a 12-digit number",
      })
      .optional()
      .or(z.literal("")),
    epfNumber: z.string().trim().max(50).optional().or(z.literal("")),
  })
  .refine(
    (data) => {
      if (data.endDate && data.startDate) {
        return new Date(data.endDate) >= new Date(data.startDate);
      }
      return true;
    },
    {
      message: "End date must be on or after start date",
      path: ["endDate"],
    }
  );

export type EmploymentProfileFormValues = z.infer<typeof employmentProfileFormSchema>;

// ----------------------------------------------------------------------------
// Salary Structure Revision Schema
// ----------------------------------------------------------------------------

export const salaryStructureRevisionSchema = z.object({
  profileId: z.string().uuid("Invalid employment profile"),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  paydayType: z.enum(["fixed_day", "last_day"]).default("fixed_day"),
  paydayDay: z.coerce.number().int().min(1).max(31).default(1),
  weekendHandling: z.enum(["exact", "before", "after"]).default("before"),
  receivingAccountId: z.string().uuid("Invalid receiving account").optional().or(z.literal("")),
  ctcAnnualRupees: z.string().trim().refine(
    (val) => {
      if (!val) return true;
      const parsed = parseRupeesToPaise(val);
      return parsed.success && parsed.paiseBigInt >= BigInt(0);
    },
    { message: "Annual CTC must be a valid non-negative rupee value" }
  ).optional().or(z.literal("")),
  components: z.array(salaryComponentInputSchema).min(1, "At least one salary component is required"),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export type SalaryStructureRevisionValues = z.infer<typeof salaryStructureRevisionSchema>;

// ----------------------------------------------------------------------------
// Monthly Salary Override Schema
// ----------------------------------------------------------------------------

export const salaryPeriodOverrideSchema = z.object({
  periodId: z.string().uuid("Invalid salary period"),
  components: z.array(
    z.object({
      id: z.string().uuid("Invalid component ID"),
      effectiveAmountRupees: z.string().trim().refine(
        (val) => {
          const parsed = parseRupeesToPaise(val);
          return parsed.success && parsed.paiseBigInt >= BigInt(0);
        },
        { message: "Component amount must be non-negative" }
      ),
    })
  ).min(1, "At least one component must be specified"),
  reason: z.string().trim().min(3, "Adjustment reason is mandatory (minimum 3 characters)").max(500),
});

export type SalaryPeriodOverrideValues = z.infer<typeof salaryPeriodOverrideSchema>;

// ----------------------------------------------------------------------------
// Salary Payment Confirmation Schema
// ----------------------------------------------------------------------------

export const salaryPaymentFormSchema = z.object({
  periodId: z.string().uuid("Invalid salary period"),
  accountId: z.string().uuid("Select receiving bank account"),
  amountRupees: z.string().trim().refine(
    (val) => {
      const parsed = parseRupeesToPaise(val);
      return parsed.success && parsed.paiseBigInt > BigInt(0);
    },
    { message: "Payment amount must be greater than zero" }
  ),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  paymentMethod: z.string().trim().default("bank_transfer"),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  idempotencyKey: z.string().trim().optional(),
});

export type SalaryPaymentFormValues = z.infer<typeof salaryPaymentFormSchema>;

// ----------------------------------------------------------------------------
// Salary Payment Reversal Schema
// ----------------------------------------------------------------------------

export const salaryPaymentReversalSchema = z.object({
  paymentId: z.string().uuid("Invalid salary payment"),
  reason: z.string().trim().min(5, "Reversal reason is mandatory (minimum 5 characters)").max(500),
});

export type SalaryPaymentReversalValues = z.infer<typeof salaryPaymentReversalSchema>;

// ----------------------------------------------------------------------------
// Salary Period Skip Schema
// ----------------------------------------------------------------------------

export const salaryPeriodSkipSchema = z.object({
  periodId: z.string().uuid("Invalid salary period"),
  reason: z.string().trim().min(3, "Skip reason is mandatory").max(500),
});

export type SalaryPeriodSkipValues = z.infer<typeof salaryPeriodSkipSchema>;

// ----------------------------------------------------------------------------
// Standalone Bonus Schema
// ----------------------------------------------------------------------------

export const salaryBonusFormSchema = z.object({
  profileId: z.string().uuid("Invalid employment profile"),
  salaryPeriodId: z.string().uuid().optional().or(z.literal("")),
  bonusType: z.enum([
    "annual",
    "performance",
    "festival",
    "joining",
    "retention",
    "commission",
    "incentive",
    "arrears",
    "custom",
  ]),
  title: z.string().trim().min(1, "Title is required").max(120),
  amountRupees: z.string().trim().refine(
    (val) => {
      const parsed = parseRupeesToPaise(val);
      return parsed.success && parsed.paiseBigInt > BigInt(0);
    },
    { message: "Bonus amount must be greater than zero" }
  ),
  expectedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export type SalaryBonusFormValues = z.infer<typeof salaryBonusFormSchema>;

// ----------------------------------------------------------------------------
// EPF Contribution Schema
// ----------------------------------------------------------------------------

export const epfContributionFormSchema = z.object({
  epfAccountId: z.string().uuid("Invalid EPF account"),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Invalid month format (YYYY-MM)"),
  employeeShareRupees: z.string().trim().refine(
    (val) => {
      const parsed = parseRupeesToPaise(val);
      return parsed.success && parsed.paiseBigInt >= BigInt(0);
    },
    { message: "Employee share must be non-negative" }
  ),
  employerShareRupees: z.string().trim().refine(
    (val) => {
      const parsed = parseRupeesToPaise(val);
      return parsed.success && parsed.paiseBigInt >= BigInt(0);
    },
    { message: "Employer share must be non-negative" }
  ),
  vpfShareRupees: z.string().trim().refine(
    (val) => {
      if (!val) return true;
      const parsed = parseRupeesToPaise(val);
      return parsed.success && parsed.paiseBigInt >= BigInt(0);
    },
    { message: "VPF share must be non-negative" }
  ).optional().or(z.literal("")),
  depositDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)")
    .optional()
    .or(z.literal("")),
  status: z.enum(["expected", "verified", "deposited"]).default("verified"),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export type EpfContributionFormValues = z.infer<typeof epfContributionFormSchema>;

// ----------------------------------------------------------------------------
// EPF Withdrawal Schema
// ----------------------------------------------------------------------------

export const epfWithdrawalFormSchema = z.object({
  epfAccountId: z.string().uuid("Invalid EPF account"),
  withdrawalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  amountRupees: z.string().trim().refine(
    (val) => {
      const parsed = parseRupeesToPaise(val);
      return parsed.success && parsed.paiseBigInt > BigInt(0);
    },
    { message: "Withdrawal amount must be greater than zero" }
  ),
  purpose: z.string().trim().min(3, "Withdrawal purpose is required").max(120),
  creditedToAccountId: z.string().uuid().optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export type EpfWithdrawalFormValues = z.infer<typeof epfWithdrawalFormSchema>;
