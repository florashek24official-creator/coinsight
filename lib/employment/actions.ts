"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseRupeesToPaise } from "@/lib/finance/money";
import {
  employmentProfileFormSchema,
  salaryStructureRevisionSchema,
  salaryPeriodOverrideSchema,
  salaryPaymentFormSchema,
  salaryPaymentReversalSchema,
  salaryPeriodSkipSchema,
  salaryBonusFormSchema,
  epfContributionFormSchema,
  epfWithdrawalFormSchema,
  type EmploymentProfileFormValues,
  type SalaryStructureRevisionValues,
  type SalaryPeriodOverrideValues,
  type SalaryPaymentFormValues,
  type SalaryPaymentReversalValues,
  type SalaryPeriodSkipValues,
  type SalaryBonusFormValues,
  type EpfContributionFormValues,
  type EpfWithdrawalFormValues,
} from "@/lib/validations/employment";
import type {
  EmploymentProfile,
  SalaryStructure,
  SalaryStructureComponent,
  SalaryPeriodComponent,
  SalaryAdjustment,
  SalaryPayment,
  SalaryBonus,
  EpfAccount,
  EpfContribution,
  EpfWithdrawal,
  EpfInterest,
  EpfAccountSummary,
  SalaryPeriodSummary,
  SalaryPeriodStatus,
  Json,
} from "@/src/types/database.types";

interface StructureWithComponentsRow extends SalaryStructure {
  salary_structure_components: SalaryStructureComponent[] | null;
}

export type SalaryPaymentWithAccount = SalaryPayment & {
  accounts: { name: string; currency: string } | null;
  salary_periods?: { period_month: string } | null;
};

interface RpcGenericResponse {
  success?: boolean;
  error?: string;
  period_id?: string;
  payment_id?: string;
  transaction_id?: string;
  contribution_id?: string;
  withdrawal_id?: string;
  [key: string]: unknown;
}

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

export interface EmploymentDashboardMetrics {
  currentMonthlyGrossPaise: bigint;
  expectedMonthlyNetPaise: bigint;
  totalSalaryReceivedYtdPaise: bigint;
  outstandingSalaryPaise: bigint;
  totalBonusReceivedYtdPaise: bigint;
  employeeEpfContributionTotalPaise: bigint;
  employerEpfContributionTotalPaise: bigint;
  activeProfilesCount: number;
}

// ----------------------------------------------------------------------------
// 1. Employment Profiles Actions
// ----------------------------------------------------------------------------

export async function getEmploymentProfilesAction(): Promise<
  ActionResult<
    Array<
      EmploymentProfile & {
        activeStructure:
          | (SalaryStructure & { components: SalaryStructureComponent[] })
          | null;
      }
    >
  >
> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { data: profiles, error: profError } = await supabase
      .from("employment_profiles")
      .select("*")
      .eq("user_id", user.id)
      .order("status", { ascending: true }) // active first
      .order("start_date", { ascending: false });

    if (profError) {
      return { success: false, error: profError.message };
    }

    if (!profiles || profiles.length === 0) {
      return { success: true, data: [] };
    }

    // Fetch active structures and components for each profile
    const profileIds = profiles.map((p) => p.id);
    const { data: structures } = await supabase
      .from("salary_structures")
      .select("*, salary_structure_components(*)")
      .in("employment_profile_id", profileIds)
      .eq("is_active", true);

    const structureMap = new Map<
      string,
      SalaryStructure & { components: SalaryStructureComponent[] }
    >();

    if (structures) {
      for (const s of structures) {
        const { salary_structure_components, ...struct } =
          s as unknown as StructureWithComponentsRow;
        structureMap.set(struct.employment_profile_id, {
          ...struct,
          components: salary_structure_components || [],
        });
      }
    }

    const result = profiles.map((p) => ({
      ...p,
      activeStructure: structureMap.get(p.id) || null,
    }));

    return { success: true, data: result };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load employment profiles.",
    };
  }
}

export async function getEmploymentProfileByIdAction(id: string): Promise<
  ActionResult<{
    profile: EmploymentProfile;
    activeStructure:
      | (SalaryStructure & { components: SalaryStructureComponent[] })
      | null;
    structures: Array<SalaryStructure & { components: SalaryStructureComponent[] }>;
    epfAccount: EpfAccount | null;
  }>
> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { data: profile, error: profErr } = await supabase
      .from("employment_profiles")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (profErr || !profile) {
      return { success: false, error: "Employment profile not found." };
    }

    const { data: structuresData } = await supabase
      .from("salary_structures")
      .select("*, salary_structure_components(*)")
      .eq("employment_profile_id", id)
      .eq("user_id", user.id)
      .order("effective_from", { ascending: false });

    const structures = (
      (structuresData || []) as unknown as StructureWithComponentsRow[]
    ).map((s) => {
      const { salary_structure_components, ...rest } = s;
      return {
        ...rest,
        components: (salary_structure_components || []).sort(
          (a, b) => a.display_order - b.display_order
        ),
      };
    });

    const activeStructure = structures.find((s) => s.is_active) || structures[0] || null;

    const { data: epfAccount } = await supabase
      .from("epf_accounts")
      .select("*")
      .eq("employment_profile_id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    return {
      success: true,
      data: {
        profile,
        activeStructure,
        structures,
        epfAccount: epfAccount || null,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load profile details.",
    };
  }
}

export async function createEmploymentProfileAction(
  rawValues: EmploymentProfileFormValues
): Promise<ActionResult<{ profileId: string }>> {
  try {
    const validation = employmentProfileFormSchema.safeParse(rawValues);
    if (!validation.success) {
      return {
        success: false,
        error: "Validation failed. Please correct the highlighted errors.",
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const {
      companyName,
      designation,
      employmentType,
      startDate,
      endDate,
      receivingAccountId,
      paydayType,
      paydayDay,
      weekendHandling,
      ctcAnnualRupees,
      notes,
      components,
      epfEstablishmentName,
      epfUan,
      epfNumber,
    } = validation.data;

    let ctcPaise = 0;
    if (ctcAnnualRupees) {
      const parsedCtc = parseRupeesToPaise(ctcAnnualRupees);
      if (parsedCtc.success) {
        ctcPaise = Number(parsedCtc.paiseBigInt);
      }
    }

    const transformedComponents = components.map((c) => {
      const parsedAmt = parseRupeesToPaise(c.monthlyAmountRupees);
      return {
        type: c.type,
        category: c.category,
        name: c.name.trim(),
        monthly_amount_paise: parsedAmt.success ? Number(parsedAmt.paiseBigInt) : 0,
        is_taxable: c.isTaxable,
      };
    });

    const { data: rpcRes, error: rpcErr } = await supabase.rpc(
      "rpc_create_employment_profile",
      {
        p_company_name: companyName,
        p_designation: designation,
        p_employment_type: employmentType,
        p_start_date: startDate,
        p_end_date: endDate || null,
        p_receiving_account_id: receivingAccountId || null,
        p_payday_type: paydayType,
        p_payday_day: paydayDay,
        p_weekend_handling: weekendHandling,
        p_ctc_annual_paise: ctcPaise,
        p_components: transformedComponents as unknown as Json,
        p_epf_establishment_name: epfEstablishmentName || null,
        p_epf_uan: epfUan || null,
        p_epf_number: epfNumber || null,
        p_notes: notes || null,
      }
    );

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const res = rpcRes as Record<string, unknown> | null;
    if (!res || !res.success) {
      return {
        success: false,
        error: (res?.error as string) || "Failed to create employment profile.",
      };
    }

    revalidatePath("/employment");
    return { success: true, data: { profileId: res.profile_id as string } };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create employment profile.",
    };
  }
}

export async function reviseSalaryStructureAction(
  rawValues: SalaryStructureRevisionValues
): Promise<ActionResult<{ structureId: string }>> {
  try {
    const validation = salaryStructureRevisionSchema.safeParse(rawValues);
    if (!validation.success) {
      return {
        success: false,
        error: "Validation failed.",
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const {
      profileId,
      effectiveFrom,
      paydayType,
      paydayDay,
      weekendHandling,
      receivingAccountId,
      ctcAnnualRupees,
      components,
      notes,
    } = validation.data;

    let ctcPaise = 0;
    if (ctcAnnualRupees) {
      const parsedCtc = parseRupeesToPaise(ctcAnnualRupees);
      if (parsedCtc.success) {
        ctcPaise = Number(parsedCtc.paiseBigInt);
      }
    }

    const transformedComponents = components.map((c) => {
      const parsedAmt = parseRupeesToPaise(c.monthlyAmountRupees);
      return {
        type: c.type,
        category: c.category,
        name: c.name.trim(),
        monthly_amount_paise: parsedAmt.success ? Number(parsedAmt.paiseBigInt) : 0,
        is_taxable: c.isTaxable,
      };
    });

    const { data: rpcRes, error: rpcErr } = await supabase.rpc(
      "rpc_revise_salary_structure",
      {
        p_profile_id: profileId,
        p_effective_from: effectiveFrom,
        p_payday_type: paydayType,
        p_payday_day: paydayDay,
        p_weekend_handling: weekendHandling,
        p_receiving_account_id: receivingAccountId || null,
        p_ctc_annual_paise: ctcPaise,
        p_components: transformedComponents as unknown as Json,
        p_notes: notes || null,
      }
    );

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const res = rpcRes as Record<string, unknown> | null;
    if (!res || !res.success) {
      return {
        success: false,
        error: (res?.error as string) || "Failed to revise salary structure.",
      };
    }

    revalidatePath("/employment");
    return { success: true, data: { structureId: res.structure_id as string } };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to revise salary structure.",
    };
  }
}

// ----------------------------------------------------------------------------
// 2. Salary Periods Actions
// ----------------------------------------------------------------------------

export async function getSalaryPeriodsAction(options?: {
  profileId?: string;
  year?: string;
  status?: string;
}): Promise<ActionResult<SalaryPeriodSummary[]>> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    let query = supabase
      .from("salary_period_summaries")
      .select("*")
      .eq("user_id", user.id)
      .order("period_month", { ascending: false });

    if (options?.profileId) {
      query = query.eq("employment_profile_id", options.profileId);
    }

    if (options?.year) {
      query = query.like("period_month", `${options.year}-%`);
    }

    if (options?.status && options.status !== "all") {
      query = query.eq("status", options.status as SalaryPeriodStatus);
    }

    const { data, error } = await query;
    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: (data || []) as SalaryPeriodSummary[] };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load salary periods.",
    };
  }
}

export async function getSalaryPeriodByIdAction(periodId: string): Promise<
  ActionResult<{
    period: SalaryPeriodSummary;
    components: SalaryPeriodComponent[];
    adjustments: SalaryAdjustment[];
    payments: SalaryPaymentWithAccount[];
  }>
> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { data: period, error: pErr } = await supabase
      .from("salary_period_summaries")
      .select("*")
      .eq("salary_period_id", periodId)
      .eq("user_id", user.id)
      .single();

    if (pErr || !period) {
      return { success: false, error: "Salary period not found." };
    }

    const [componentsRes, adjustmentsRes, paymentsRes] = await Promise.all([
      supabase
        .from("salary_period_components")
        .select("*")
        .eq("salary_period_id", periodId)
        .order("display_order", { ascending: true }),
      supabase
        .from("salary_adjustments")
        .select("*")
        .eq("salary_period_id", periodId)
        .order("created_at", { ascending: false }),
      supabase
        .from("salary_payments")
        .select("*, accounts(name, currency)")
        .eq("salary_period_id", periodId)
        .order("payment_date", { ascending: false }),
    ]);

    return {
      success: true,
      data: {
        period: period as SalaryPeriodSummary,
        components: (componentsRes.data || []) as SalaryPeriodComponent[],
        adjustments: (adjustmentsRes.data || []) as SalaryAdjustment[],
        payments: (paymentsRes.data || []) as unknown as SalaryPaymentWithAccount[],
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load salary period details.",
    };
  }
}

export async function generateSalaryPeriodAction(
  profileId: string,
  periodMonth: string
): Promise<ActionResult<{ periodId: string }>> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { data: rpcRes, error: rpcErr } = await supabase.rpc(
      "rpc_generate_salary_period",
      {
        p_profile_id: profileId,
        p_period_month: periodMonth,
      }
    );

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const res = rpcRes as RpcGenericResponse | null;
    if (!res || !res.success) {
      return { success: false, error: res?.error || "Failed to generate salary period." };
    }

    revalidatePath("/employment");
    return { success: true, data: { periodId: res.period_id || "" } };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to generate salary period.",
    };
  }
}

export async function backfillSalaryPeriodsAction(
  profileId: string
): Promise<ActionResult<{ generatedCount: number }>> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { data: profile } = await supabase
      .from("employment_profiles")
      .select("*")
      .eq("id", profileId)
      .eq("user_id", user.id)
      .single();

    if (!profile) {
      return { success: false, error: "Profile not found." };
    }

    const startYear = parseInt(profile.start_date.substring(0, 4), 10);
    const startMonth = parseInt(profile.start_date.substring(5, 7), 10);

    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth() + 1;

    let curY = startYear;
    let curM = startMonth;
    let count = 0;

    while (curY < currentYear || (curY === currentYear && curM <= currentMonth)) {
      const monthStr = `${curY}-${String(curM).padStart(2, "0")}`;
      const { data: rpcRes } = await supabase.rpc("rpc_generate_salary_period", {
        p_profile_id: profileId,
        p_period_month: monthStr,
      });

      const res = rpcRes as RpcGenericResponse | null;
      if (res?.success) {
        count++;
      }

      curM++;
      if (curM > 12) {
        curM = 1;
        curY++;
      }
    }

    revalidatePath("/employment");
    return { success: true, data: { generatedCount: count } };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to backfill salary periods.",
    };
  }
}

export async function overrideSalaryPeriodAction(
  rawValues: SalaryPeriodOverrideValues
): Promise<ActionResult<void>> {
  try {
    const validation = salaryPeriodOverrideSchema.safeParse(rawValues);
    if (!validation.success) {
      return {
        success: false,
        error: "Validation failed.",
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { periodId, components, reason } = validation.data;

    const transformedComponents = components.map((c) => {
      const parsedAmt = parseRupeesToPaise(c.effectiveAmountRupees);
      return {
        id: c.id,
        effective_amount_paise: parsedAmt.success ? Number(parsedAmt.paiseBigInt) : 0,
      };
    });

    const { data: rpcRes, error: rpcErr } = await supabase.rpc(
      "rpc_override_salary_period",
      {
        p_period_id: periodId,
        p_components: transformedComponents as unknown as Json,
        p_reason: reason,
      }
    );

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const res = rpcRes as RpcGenericResponse | null;
    if (!res || !res.success) {
      return { success: false, error: res?.error || "Failed to override salary period." };
    }

    revalidatePath("/employment");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to override salary period.",
    };
  }
}

// ----------------------------------------------------------------------------
// 3. Salary Payment Actions
// ----------------------------------------------------------------------------

export async function recordSalaryPaymentAction(
  rawValues: SalaryPaymentFormValues
): Promise<ActionResult<{ paymentId: string; transactionId: string }>> {
  try {
    const validation = salaryPaymentFormSchema.safeParse(rawValues);
    if (!validation.success) {
      return {
        success: false,
        error: "Validation failed.",
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const {
      periodId,
      accountId,
      amountRupees,
      paymentDate,
      paymentMethod,
      notes,
      idempotencyKey,
    } = validation.data;

    const parsedAmt = parseRupeesToPaise(amountRupees);
    if (!parsedAmt.success || parsedAmt.paiseBigInt <= BigInt(0)) {
      return { success: false, error: "Invalid payment amount." };
    }

    const resolvedIdempotencyKey =
      idempotencyKey?.trim() ||
      `sal_pay_${periodId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    const { data: rpcRes, error: rpcErr } = await supabase.rpc(
      "rpc_record_salary_payment",
      {
        p_period_id: periodId,
        p_account_id: accountId,
        p_amount_paise: Number(parsedAmt.paiseBigInt),
        p_payment_date: paymentDate,
        p_payment_method: paymentMethod,
        p_idempotency_key: resolvedIdempotencyKey,
        p_notes: notes?.trim() || null,
      }
    );

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const res = rpcRes as RpcGenericResponse | null;
    if (!res || !res.success) {
      return { success: false, error: res?.error || "Failed to record payment." };
    }

    revalidatePath("/employment");
    revalidatePath("/accounts");
    revalidatePath("/transactions");
    return {
      success: true,
      data: {
        paymentId: res.payment_id || "",
        transactionId: res.transaction_id || "",
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record salary payment.",
    };
  }
}

export async function reverseSalaryPaymentAction(
  rawValues: SalaryPaymentReversalValues
): Promise<ActionResult<void>> {
  try {
    const validation = salaryPaymentReversalSchema.safeParse(rawValues);
    if (!validation.success) {
      return {
        success: false,
        error: "Validation failed.",
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { paymentId, reason } = validation.data;

    const { data: rpcRes, error: rpcErr } = await supabase.rpc(
      "rpc_reverse_salary_payment",
      {
        p_payment_id: paymentId,
        p_reason: reason.trim(),
      }
    );

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const res = rpcRes as RpcGenericResponse | null;
    if (!res || !res.success) {
      return { success: false, error: res?.error || "Failed to reverse salary payment." };
    }

    revalidatePath("/employment");
    revalidatePath("/accounts");
    revalidatePath("/transactions");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to reverse payment.",
    };
  }
}

export async function skipSalaryPeriodAction(
  rawValues: SalaryPeriodSkipValues
): Promise<ActionResult<void>> {
  try {
    const validation = salaryPeriodSkipSchema.safeParse(rawValues);
    if (!validation.success) {
      return {
        success: false,
        error: "Validation failed.",
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { periodId, reason } = validation.data;

    const { data: rpcRes, error: rpcErr } = await supabase.rpc(
      "rpc_skip_salary_period",
      {
        p_period_id: periodId,
        p_reason: reason.trim(),
      }
    );

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const res = rpcRes as RpcGenericResponse | null;
    if (!res || !res.success) {
      return { success: false, error: res?.error || "Failed to skip salary period." };
    }

    revalidatePath("/employment");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to skip salary period.",
    };
  }
}

// ----------------------------------------------------------------------------
// 4. Bonuses & Deductions Actions
// ----------------------------------------------------------------------------

export async function getSalaryBonusesAction(profileId?: string): Promise<
  ActionResult<SalaryBonus[]>
> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    let query = supabase
      .from("salary_bonuses")
      .select("*")
      .eq("user_id", user.id)
      .order("expected_date", { ascending: false });

    if (profileId) {
      query = query.eq("employment_profile_id", profileId);
    }

    const { data, error } = await query;
    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: (data || []) as SalaryBonus[] };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load bonus records.",
    };
  }
}

export async function createSalaryBonusAction(
  rawValues: SalaryBonusFormValues
): Promise<ActionResult<{ bonusId: string }>> {
  try {
    const validation = salaryBonusFormSchema.safeParse(rawValues);
    if (!validation.success) {
      return {
        success: false,
        error: "Validation failed.",
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { profileId, salaryPeriodId, bonusType, title, amountRupees, expectedDate, notes } =
      validation.data;

    const parsedAmt = parseRupeesToPaise(amountRupees);
    if (!parsedAmt.success || parsedAmt.paiseBigInt <= BigInt(0)) {
      return { success: false, error: "Invalid bonus amount." };
    }

    const { data, error } = await supabase
      .from("salary_bonuses")
      .insert({
        employment_profile_id: profileId,
        user_id: user.id,
        salary_period_id: salaryPeriodId || null,
        bonus_type: bonusType,
        title: title.trim(),
        amount_paise: Number(parsedAmt.paiseBigInt),
        expected_date: expectedDate,
        notes: notes?.trim() || null,
        status: "pending",
      })
      .select("id")
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/employment");
    return { success: true, data: { bonusId: data.id } };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create bonus record.",
    };
  }
}

export async function recordBonusPaymentAction(params: {
  bonusId: string;
  accountId: string;
  paymentDate: string;
  notes?: string;
}): Promise<ActionResult<{ transactionId: string }>> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { data: rpcRes, error: rpcErr } = await supabase.rpc(
      "rpc_record_bonus_payment",
      {
        p_bonus_id: params.bonusId,
        p_account_id: params.accountId,
        p_payment_date: params.paymentDate,
        p_notes: params.notes?.trim() || null,
      }
    );

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const res = rpcRes as RpcGenericResponse | null;
    if (!res || !res.success) {
      return { success: false, error: res?.error || "Failed to record bonus payment." };
    }

    revalidatePath("/employment");
    revalidatePath("/accounts");
    revalidatePath("/transactions");
    return { success: true, data: { transactionId: res.transaction_id || "" } };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record bonus payment.",
    };
  }
}

// ----------------------------------------------------------------------------
// 5. EPF Actions
// ----------------------------------------------------------------------------

export async function getEpfDashboardDataAction(profileId?: string): Promise<
  ActionResult<{
    accounts: EpfAccountSummary[];
    contributions: EpfContribution[];
    withdrawals: EpfWithdrawal[];
    interestList: EpfInterest[];
  }>
> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    let accountsQuery = supabase
      .from("epf_account_summaries")
      .select("*")
      .eq("user_id", user.id);

    if (profileId) {
      accountsQuery = accountsQuery.eq("employment_profile_id", profileId);
    }

    const { data: accounts, error: accErr } = await accountsQuery;
    if (accErr) {
      return { success: false, error: accErr.message };
    }

    const epfAccountIds = (accounts || []).map((a) => a.epf_account_id);

    const [contribRes, withdrawRes, interestRes] = await Promise.all([
      supabase
        .from("epf_contributions")
        .select("*")
        .in("epf_account_id", epfAccountIds.length > 0 ? epfAccountIds : ["00000000-0000-0000-0000-000000000000"])
        .order("contribution_month", { ascending: false }),
      supabase
        .from("epf_withdrawals")
        .select("*")
        .in("epf_account_id", epfAccountIds.length > 0 ? epfAccountIds : ["00000000-0000-0000-0000-000000000000"])
        .order("withdrawal_date", { ascending: false }),
      supabase
        .from("epf_interest")
        .select("*")
        .in("epf_account_id", epfAccountIds.length > 0 ? epfAccountIds : ["00000000-0000-0000-0000-000000000000"])
        .order("financial_year", { ascending: false }),
    ]);

    return {
      success: true,
      data: {
        accounts: (accounts || []) as EpfAccountSummary[],
        contributions: (contribRes.data || []) as EpfContribution[],
        withdrawals: (withdrawRes.data || []) as EpfWithdrawal[],
        interestList: (interestRes.data || []) as EpfInterest[],
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load EPF data.",
    };
  }
}

export async function recordEpfContributionAction(
  rawValues: EpfContributionFormValues
): Promise<ActionResult<{ contributionId: string }>> {
  try {
    const validation = epfContributionFormSchema.safeParse(rawValues);
    if (!validation.success) {
      return {
        success: false,
        error: "Validation failed.",
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const {
      epfAccountId,
      month,
      employeeShareRupees,
      employerShareRupees,
      vpfShareRupees,
      depositDate,
      status,
      notes,
    } = validation.data;

    const parsedEmp = parseRupeesToPaise(employeeShareRupees);
    const parsedEmpr = parseRupeesToPaise(employerShareRupees);
    const parsedVpf = vpfShareRupees ? parseRupeesToPaise(vpfShareRupees) : null;

    const { data: rpcRes, error: rpcErr } = await supabase.rpc(
      "rpc_record_epf_contribution",
      {
        p_epf_account_id: epfAccountId,
        p_month: month,
        p_employee_share_paise: parsedEmp.success ? Number(parsedEmp.paiseBigInt) : 0,
        p_employer_share_paise: parsedEmpr.success ? Number(parsedEmpr.paiseBigInt) : 0,
        p_vpf_share_paise: parsedVpf?.success ? Number(parsedVpf.paiseBigInt) : 0,
        p_eps_share_paise: 0,
        p_deposit_date: depositDate || null,
        p_status: status,
        p_notes: notes?.trim() || null,
      }
    );

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const res = rpcRes as RpcGenericResponse | null;
    if (!res || !res.success) {
      return { success: false, error: res?.error || "Failed to record EPF contribution." };
    }

    revalidatePath("/employment");
    return { success: true, data: { contributionId: res.contribution_id || "" } };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record EPF contribution.",
    };
  }
}

export async function recordEpfWithdrawalAction(
  rawValues: EpfWithdrawalFormValues
): Promise<ActionResult<{ withdrawalId: string }>> {
  try {
    const validation = epfWithdrawalFormSchema.safeParse(rawValues);
    if (!validation.success) {
      return {
        success: false,
        error: "Validation failed.",
        fieldErrors: validation.error.flatten().fieldErrors,
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const { epfAccountId, withdrawalDate, amountRupees, purpose, creditedToAccountId, notes } =
      validation.data;

    const parsedAmt = parseRupeesToPaise(amountRupees);
    if (!parsedAmt.success || parsedAmt.paiseBigInt <= BigInt(0)) {
      return { success: false, error: "Invalid withdrawal amount." };
    }

    const { data: rpcRes, error: rpcErr } = await supabase.rpc(
      "rpc_record_epf_withdrawal",
      {
        p_epf_account_id: epfAccountId,
        p_withdrawal_date: withdrawalDate,
        p_amount_paise: Number(parsedAmt.paiseBigInt),
        p_purpose: purpose.trim(),
        p_credited_to_account_id: creditedToAccountId || null,
        p_notes: notes?.trim() || null,
      }
    );

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }

    const res = rpcRes as RpcGenericResponse | null;
    if (!res || !res.success) {
      return { success: false, error: res?.error || "Failed to record EPF withdrawal." };
    }

    revalidatePath("/employment");
    revalidatePath("/accounts");
    revalidatePath("/transactions");
    return { success: true, data: { withdrawalId: res.withdrawal_id || "" } };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record EPF withdrawal.",
    };
  }
}

// ----------------------------------------------------------------------------
// 6. Overall Dashboard Metrics Action
// ----------------------------------------------------------------------------

export async function getEmploymentDashboardMetricsAction(): Promise<
  ActionResult<EmploymentDashboardMetrics>
> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Authentication required." };
    }

    const currentYear = new Date().getUTCFullYear();

    const [structuresRes, periodsRes, bonusesRes, epfRes] = await Promise.all([
      supabase
        .from("salary_structures")
        .select("gross_monthly_paise, net_monthly_paise, is_active")
        .eq("user_id", user.id)
        .eq("is_active", true),
      supabase
        .from("salary_periods")
        .select("gross_salary_paise, net_salary_paise, total_paid_paise, outstanding_paise, period_month")
        .eq("user_id", user.id)
        .like("period_month", `${currentYear}-%`),
      supabase
        .from("salary_bonuses")
        .select("amount_paise, status, expected_date")
        .eq("user_id", user.id)
        .eq("status", "paid")
        .gte("expected_date", `${currentYear}-01-01`),
      supabase
        .from("epf_account_summaries")
        .select("total_employee_contributions_paise, total_employer_contributions_paise")
        .eq("user_id", user.id),
    ]);

    let currentMonthlyGrossPaise = BigInt(0);
    let expectedMonthlyNetPaise = BigInt(0);
    let activeProfilesCount = 0;

    if (structuresRes.data) {
      for (const s of structuresRes.data) {
        activeProfilesCount++;
        currentMonthlyGrossPaise += BigInt(s.gross_monthly_paise || 0);
        expectedMonthlyNetPaise += BigInt(s.net_monthly_paise || 0);
      }
    }

    let totalSalaryReceivedYtdPaise = BigInt(0);
    let outstandingSalaryPaise = BigInt(0);

    if (periodsRes.data) {
      for (const period of periodsRes.data) {
        totalSalaryReceivedYtdPaise += BigInt(period.total_paid_paise || 0);
        outstandingSalaryPaise += BigInt(period.outstanding_paise || 0);
      }
    }

    let totalBonusReceivedYtdPaise = BigInt(0);
    if (bonusesRes.data) {
      for (const b of bonusesRes.data) {
        totalBonusReceivedYtdPaise += BigInt(b.amount_paise || 0);
      }
    }

    let employeeEpfContributionTotalPaise = BigInt(0);
    let employerEpfContributionTotalPaise = BigInt(0);
    if (epfRes.data) {
      for (const e of epfRes.data) {
        employeeEpfContributionTotalPaise += BigInt(e.total_employee_contributions_paise || 0);
        employerEpfContributionTotalPaise += BigInt(e.total_employer_contributions_paise || 0);
      }
    }

    return {
      success: true,
      data: {
        currentMonthlyGrossPaise,
        expectedMonthlyNetPaise,
        totalSalaryReceivedYtdPaise,
        outstandingSalaryPaise,
        totalBonusReceivedYtdPaise,
        employeeEpfContributionTotalPaise,
        employerEpfContributionTotalPaise,
        activeProfilesCount,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load dashboard metrics.",
    };
  }
}
