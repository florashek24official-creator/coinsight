import { z } from "zod";
import { amountStringSchema } from "./transactions";

export const parseTransactionRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2, "Please enter a transaction description (at least 2 characters).")
    .max(1000, "Description cannot exceed 1000 characters."),
});

export const aiExtractedTransactionSchema = z.object({
  transaction_type: z.enum(["income", "expense", "transfer", "unknown"]),
  amount_rupees: z.string().nullable(),
  currency: z.string().min(3).max(3).default("INR"),
  merchant: z.string().max(100).nullable(),
  description: z.string().max(255).nullable(),
  transaction_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  category_suggestion: z.string().max(100).nullable(),
  account_hint: z.string().max(120).nullable(),
  from_account_hint: z.string().max(120).nullable(),
  to_account_hint: z.string().max(120).nullable(),
  confidence: z.number().min(0).max(1),
  missing_fields: z.array(z.string()),
  requires_clarification: z.boolean(),
  clarification_question: z.string().max(300).nullable(),
});

export const aiExtractionResponseSchema = z.object({
  transactions: z.array(aiExtractedTransactionSchema).min(1).max(10),
});

export type AiExtractedTransaction = z.infer<
  typeof aiExtractedTransactionSchema
>;
export type AiExtractionResponse = z.infer<typeof aiExtractionResponseSchema>;

export const confirmIncomeExpenseItemSchema = z.object({
  clientItemId: z.string().min(1).max(80),
  transactionType: z.enum(["income", "expense"]),
  amountRupees: amountStringSchema,
  accountId: z.string().uuid("Please select a valid account."),
  categoryId: z
    .string()
    .uuid("Please select a valid category.")
    .nullable()
    .optional(),
  merchant: z
    .string()
    .trim()
    .max(100, "Merchant cannot exceed 100 characters.")
    .nullable()
    .optional(),
  description: z
    .string()
    .trim()
    .max(255, "Description cannot exceed 255 characters.")
    .nullable()
    .optional(),
  transactionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please select a valid date (YYYY-MM-DD)."),
  notes: z
    .string()
    .trim()
    .max(500, "Notes cannot exceed 500 characters.")
    .nullable()
    .optional(),
});

export const confirmTransferItemSchema = z
  .object({
    clientItemId: z.string().min(1).max(80),
    transactionType: z.literal("transfer"),
    amountRupees: amountStringSchema,
    fromAccountId: z.string().uuid("Please select a valid source account."),
    toAccountId: z.string().uuid("Please select a valid destination account."),
    description: z
      .string()
      .trim()
      .max(255, "Description cannot exceed 255 characters.")
      .nullable()
      .optional(),
    transactionDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Please select a valid date (YYYY-MM-DD)."),
    notes: z
      .string()
      .trim()
      .max(500, "Notes cannot exceed 500 characters.")
      .nullable()
      .optional(),
  })
  .refine((item) => item.fromAccountId !== item.toAccountId, {
    message: "Source and destination accounts must be different.",
    path: ["toAccountId"],
  });

export const confirmAiTransactionItemSchema = z.discriminatedUnion(
  "transactionType",
  [confirmIncomeExpenseItemSchema, confirmTransferItemSchema]
);

export const confirmAiTransactionsRequestSchema = z.object({
  idempotencyKey: z
    .string()
    .trim()
    .min(8, "Idempotency key is required.")
    .max(128),
  items: z
    .array(confirmAiTransactionItemSchema)
    .min(1, "At least one transaction is required.")
    .max(10, "At most 10 transactions can be saved in one batch."),
});

export type ConfirmAiTransactionItem = z.infer<
  typeof confirmAiTransactionItemSchema
>;
export type ConfirmAiTransactionsRequest = z.infer<
  typeof confirmAiTransactionsRequestSchema
>;
