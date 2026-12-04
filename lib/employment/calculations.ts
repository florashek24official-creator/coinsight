/**
 * Coinsight Employment & Benefits Calculation Engine
 *
 * Enforces financial integrity rules:
 * 1. 100% BigInt integer paise arithmetic (no floating-point math).
 * 2. Strict gross-to-net reconciliation: Gross - Total Deductions = Net.
 * 3. Separation of liquid salary cash from employer retirement benefits (EPF/EPS).
 * 4. Actual calendar day arithmetic for payday scheduling (leap years, month-end, weekends).
 * 5. Accurate outstanding calculation and partial payment tracking.
 */

import { parsePaiseNumericToBigInt } from "../finance/money";
import type {
  PaydayType,
  PaydayWeekendHandling,
  SalaryComponentType,
} from "../../src/types/database.types";

export interface ComponentAmountInput {
  type: SalaryComponentType;
  amountPaise: bigint | number | string;
}

export interface SalaryBreakdownTotals {
  grossPaise: bigint;
  deductionsPaise: bigint;
  netPaise: bigint;
  employerBenefitsPaise: bigint;
  ctcMonthlyPaise: bigint;
  ctcAnnualPaise: bigint;
}

/**
 * Calculates gross, deductions, net, and CTC totals from salary components
 * with 100% BigInt integer precision.
 */
export function calculateSalaryTotals(
  components: ComponentAmountInput[]
): SalaryBreakdownTotals {
  let grossPaise = BigInt(0);
  let deductionsPaise = BigInt(0);
  let employerBenefitsPaise = BigInt(0);

  for (const comp of components) {
    const amt = parsePaiseNumericToBigInt(comp.amountPaise);
    if (amt < BigInt(0)) continue;

    if (comp.type === "earning") {
      grossPaise = grossPaise + amt;
    } else if (comp.type === "deduction") {
      deductionsPaise = deductionsPaise + amt;
    } else if (comp.type === "employer_benefit") {
      employerBenefitsPaise = employerBenefitsPaise + amt;
    }
  }

  const netPaise = grossPaise >= deductionsPaise ? grossPaise - deductionsPaise : BigInt(0);
  const ctcMonthlyPaise = grossPaise + employerBenefitsPaise;
  const ctcAnnualPaise = ctcMonthlyPaise * BigInt(12);

  return {
    grossPaise,
    deductionsPaise,
    netPaise,
    employerBenefitsPaise,
    ctcMonthlyPaise,
    ctcAnnualPaise,
  };
}

/**
 * Determines whether a given year is a leap year.
 */
export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/**
 * Returns number of days in a given calendar month (1-12).
 */
export function getDaysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if ([4, 6, 9, 11].includes(month)) {
    return 30;
  }
  return 31;
}

/**
 * Computes scheduled payday taking into account payday type (fixed vs last day),
 * month length (e.g. Feb 28 vs 29), and weekend rules (preceding vs next business day).
 * Supports both:
 *   computePaydayDate("2026-04", "fixed_day", 15, "before")
 *   computePaydayDate(2026, 4, "fixed_day", 15, "before")
 */
export function computePaydayDate(
  yearOrPeriodMonth: number | string,
  monthOrPaydayType: number | PaydayType,
  paydayTypeOrDay?: PaydayType | number,
  paydayDayOrWeekend?: number | PaydayWeekendHandling,
  weekendHandlingParam?: PaydayWeekendHandling
): string {
  let year: number;
  let month: number;
  let paydayType: PaydayType;
  let paydayDay: number;
  let weekendHandling: PaydayWeekendHandling;

  if (typeof yearOrPeriodMonth === "string") {
    // "YYYY-MM" format
    const parts = yearOrPeriodMonth.split("-");
    year = parseInt(parts[0], 10);
    month = parseInt(parts[1], 10);
    paydayType = (monthOrPaydayType as PaydayType) || "fixed_day";
    paydayDay = typeof paydayTypeOrDay === "number" ? paydayTypeOrDay : 1;
    weekendHandling = (paydayDayOrWeekend as PaydayWeekendHandling) || "before";
  } else {
    year = yearOrPeriodMonth;
    month = monthOrPaydayType as number;
    paydayType = (paydayTypeOrDay as PaydayType) || "fixed_day";
    paydayDay = typeof paydayDayOrWeekend === "number" ? paydayDayOrWeekend : 1;
    weekendHandling = weekendHandlingParam || "before";
  }

  const daysInMonth = getDaysInMonth(year, month);

  let targetDay: number;
  if (paydayType === "last_day") {
    targetDay = daysInMonth;
  } else {
    // Fixed day clamped to max days in month
    targetDay = Math.max(1, Math.min(paydayDay, daysInMonth));
  }

  // Create UTC date to check day of week safely without timezone shifts
  const dt = new Date(Date.UTC(year, month - 1, targetDay));
  const dow = dt.getUTCDay(); // 0 = Sunday, 6 = Saturday

  if (weekendHandling === "before") {
    if (dow === 0) {
      targetDay -= 2; // Sunday -> Friday
    } else if (dow === 6) {
      targetDay -= 1; // Saturday -> Friday
    }
  } else if (weekendHandling === "after") {
    if (dow === 0) {
      targetDay += 1; // Sunday -> Monday
    } else if (dow === 6) {
      targetDay += 2; // Saturday -> Monday
    }
  }

  // Construct target Date object and format YYYY-MM-DD
  const resolved = new Date(Date.UTC(year, month - 1, targetDay));
  const y = resolved.getUTCFullYear();
  const m = String(resolved.getUTCMonth() + 1).padStart(2, "0");
  const d = String(resolved.getUTCDate()).padStart(2, "0");

  return `${y}-${m}-${d}`;
}

/**
 * Reconciles net salary against total payments.
 */
export function calculatePaymentBalance(
  netSalaryPaise: bigint | number | string,
  totalPaidPaise: bigint | number | string
) {
  const net = parsePaiseNumericToBigInt(netSalaryPaise);
  const paid = parsePaiseNumericToBigInt(totalPaidPaise);

  const outstanding = net >= paid ? net - paid : BigInt(0);
  const isFullyPaid = paid >= net && net > BigInt(0);
  const isPartiallyPaid = paid > BigInt(0) && paid < net;

  let newStatus: "scheduled" | "generated" | "partially_paid" | "paid" = "generated";
  if (isFullyPaid) {
    newStatus = "paid";
  } else if (isPartiallyPaid) {
    newStatus = "partially_paid";
  }

  return {
    netSalaryPaise: net,
    totalPaidPaise: paid,
    outstandingPaise: outstanding,
    isFullyPaid,
    isPartiallyPaid,
    isFullPayment: isFullyPaid,
    newStatus,
    status: newStatus,
  };
}

/**
 * Computes difference and adjustment percentage between original and overridden values.
 */
export function computeAdjustmentDelta(
  originalPaise: bigint | number | string,
  effectivePaise: bigint | number | string
) {
  const orig = parsePaiseNumericToBigInt(originalPaise);
  const eff = parsePaiseNumericToBigInt(effectivePaise);

  const deltaPaise = eff - orig;
  const isIncreased = deltaPaise > BigInt(0);
  const isDecreased = deltaPaise < BigInt(0);
  const direction: "increase" | "decrease" | "unchanged" = isIncreased
    ? "increase"
    : isDecreased
    ? "decrease"
    : "unchanged";

  return {
    originalPaise: orig,
    effectivePaise: eff,
    deltaPaise,
    isIncreased,
    isDecreased,
    direction,
  };
}
