/**
 * Coinsight Loans & Debts — Zod Validation Schemas
 * File: lib/validations/loans.ts
 */

import { z } from "zod";
import { parseRupeesToPaise } from "../finance/money";

export const loanContactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Contact name is required.")
    .max(100, "Contact name cannot exceed 100 characters."),
  email: z
    .string()
    .trim()
    .email("Please provide a valid email address.")
    .max(255, "Email cannot exceed 255 characters.")
    .optional()
    .or(z.literal("")),
  phone: z
    .string()
    .trim()
    .max(20, "Phone number cannot exceed 20 characters.")
    .optional()
    .or(z.literal("")),
  notes: z
    .string()
    .trim()
    .max(500, "Notes cannot exceed 500 characters.")
    .optional()
    .or(z.literal("")),
});

export const loanFormSchema = z
  .object({
    contactId: z.string().uuid("Invalid contact selected.").optional().or(z.literal("")),
    newContactName: z.string().trim().max(100).optional().or(z.literal("")),
    newContactEmail: z.string().trim().email().optional().or(z.literal("")),
    newContactPhone: z.string().trim().max(20).optional().or(z.literal("")),
    type: z.enum(["lent", "borrowed"]),
    principal: z
      .string()
      .trim()
      .min(1, "Principal amount is required.")
      .refine((val) => {
        const res = parseRupeesToPaise(val);
        return res.success && res.paise > 0;
      }, "Principal amount must be greater than zero and within ₹10,00,00,00,000."),
    interestType: z.enum(["none", "fixed", "simple"]).default("none"),
    interestRate: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine((val) => {
        if (!val || val.trim() === "") return true;
        const num = parseFloat(val);
        return !isNaN(num) && num >= 0 && num <= 1000;
      }, "Interest rate must be between 0% and 1000%."),
    interestPeriod: z.enum(["annual", "monthly"]).default("annual"),
    fixedInterestAmount: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine((val) => {
        if (!val || val.trim() === "") return true;
        const res = parseRupeesToPaise(val);
        return res.success && res.paise >= 0;
      }, "Fixed interest must be a valid non-negative rupee amount."),
    startDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be in YYYY-MM-DD format."),
    dueDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must be in YYYY-MM-DD format.")
      .optional()
      .or(z.literal("")),
    disburseNow: z.boolean().default(true),
    accountId: z
      .string()
      .uuid("Invalid account selected.")
      .optional()
      .or(z.literal("")),
    notes: z
      .string()
      .trim()
      .max(1000, "Notes cannot exceed 1000 characters.")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    // 1. Must select either existing contact or enter new contact name
    if (!data.contactId && (!data.newContactName || data.newContactName.trim() === "")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please select an existing contact or enter a new contact name.",
        path: ["contactId"],
      });
    }

    // 2. Due date cannot be earlier than start date
    if (data.dueDate && data.dueDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Due date cannot be earlier than loan start date.",
        path: ["dueDate"],
      });
    }

    // 3. Simple interest requires positive rate
    if (data.interestType === "simple") {
      const rate = data.interestRate ? parseFloat(data.interestRate) : 0;
      if (rate <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please specify a positive interest rate for simple interest.",
          path: ["interestRate"],
        });
      }
    }

    // 4. Fixed interest requires positive fixed interest amount
    if (data.interestType === "fixed") {
      const parsed = data.fixedInterestAmount ? parseRupeesToPaise(data.fixedInterestAmount) : null;
      if (!parsed || !parsed.success || parsed.paise <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please specify a positive agreed fixed interest amount.",
          path: ["fixedInterestAmount"],
        });
      }
    }

    // 5. If disbursing now, an account must be selected
    if (data.disburseNow && (!data.accountId || data.accountId.trim() === "")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "An account must be selected when disbursing a loan.",
        path: ["accountId"],
      });
    }
  });

export const loanRepaymentFormSchema = z
  .object({
    loanId: z.string().uuid("Invalid loan selected."),
    principalAmount: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine((val) => {
        if (!val || val.trim() === "") return true;
        const res = parseRupeesToPaise(val);
        return res.success && res.paise >= 0;
      }, "Principal repayment must be a valid non-negative rupee amount."),
    interestAmount: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine((val) => {
        if (!val || val.trim() === "") return true;
        const res = parseRupeesToPaise(val);
        return res.success && res.paise >= 0;
      }, "Interest amount must be a valid non-negative rupee amount."),
    repaymentDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Repayment date must be in YYYY-MM-DD format."),
    accountId: z
      .string()
      .trim()
      .min(1, "Account selection is mandatory.")
      .uuid("Invalid account selected."),
    notes: z
      .string()
      .trim()
      .max(1000, "Notes cannot exceed 1000 characters.")
      .optional()
      .or(z.literal("")),
    idempotencyKey: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    const pParsed = data.principalAmount ? parseRupeesToPaise(data.principalAmount) : null;
    const iParsed = data.interestAmount ? parseRupeesToPaise(data.interestAmount) : null;

    const pPaise = pParsed && pParsed.success ? pParsed.paise : 0;
    const iPaise = iParsed && iParsed.success ? iParsed.paise : 0;

    if (pPaise <= 0 && iPaise <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Repayment must include either a positive principal or positive interest amount.",
        path: ["principalAmount"],
      });
    }
  });

export const loanReversalFormSchema = z.object({
  repaymentId: z.string().uuid("Invalid repayment record selected."),
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a clear reason for reversing this repayment (minimum 3 characters).")
    .max(500, "Reason cannot exceed 500 characters."),
});

export const loanDisburseFormSchema = z.object({
  loanId: z.string().uuid("Invalid loan selected."),
  accountId: z
    .string()
    .trim()
    .min(1, "Please select an account for disbursement.")
    .uuid("Invalid account selected."),
  disbursementDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Disbursement date must be in YYYY-MM-DD format."),
  notes: z
    .string()
    .trim()
    .max(500, "Notes cannot exceed 500 characters.")
    .optional()
    .or(z.literal("")),
});

export const loanMetadataUpdateSchema = z.object({
  loanId: z.string().uuid("Invalid loan selected."),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must be in YYYY-MM-DD format.")
    .optional()
    .or(z.literal("")),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes cannot exceed 1000 characters.")
    .optional()
    .or(z.literal("")),
});

export type LoanContactFormData = z.infer<typeof loanContactSchema>;
export type LoanFormData = z.infer<typeof loanFormSchema>;
export type LoanRepaymentFormData = z.infer<typeof loanRepaymentFormSchema>;
export type LoanReversalFormData = z.infer<typeof loanReversalFormSchema>;
export type LoanDisburseFormData = z.infer<typeof loanDisburseFormSchema>;
export type LoanMetadataUpdateFormData = z.infer<typeof loanMetadataUpdateSchema>;
