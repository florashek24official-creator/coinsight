/**
 * Coinsight Loans & Debts — Pure BigInt Interest Calculation Engine
 * File: lib/loans/interest.ts
 *
 * CRITICAL FINANCIAL RULES:
 * 1. Zero floating-point arithmetic. All interest calculations use pure integer paise
 *    and exact BigInt arithmetic with half-up integer rounding.
 * 2. Day-count convention: Actual/Actual (handling leap years 366/365 per calendar day).
 * 3. Historical principal intervals: When partial repayments occur, interest accrues
 *    on the actual outstanding principal active during each calendar interval.
 * 4. Reversed repayments are excluded from historical principal reduction.
 * 5. Strict separation of Expected/Accrued interest vs Actual Paid interest.
 */

import { parsePaiseNumericToBigInt } from "../finance/money";
import type { LoanInterestPeriod, LoanInterestType } from "@/src/types/database.types";

export interface RepaymentIntervalEntry {
  date: string; // YYYY-MM-DD
  principalPaidPaise: bigint;
  isReversed: boolean;
}

export interface InterestCalculationParams {
  principalPaise: bigint | number | string;
  interestType: LoanInterestType;
  interestRatePercent: number | string; // e.g. 10.5 for 10.5%
  interestPeriod: LoanInterestPeriod; // 'annual' | 'monthly'
  fixedInterestAmountPaise: bigint | number | string;
  startDate: string; // YYYY-MM-DD
  targetDate?: string; // Defaults to CURRENT_DATE or dueDate
  dueDate?: string | null;
  repayments?: RepaymentIntervalEntry[];
  totalInterestPaidPaise?: bigint | number | string;
}

export interface InterestCalculationResult {
  expectedInterestPaise: bigint;
  accruedInterestPaise: bigint;
  paidInterestPaise: bigint;
  remainingPayableInterestPaise: bigint;
  effectivePrincipalPaise: bigint;
  elapsedDays: number;
}

/**
 * Checks whether a given year is a leap year (Gregorian calendar).
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Parses YYYY-MM-DD to UTC Date object at 00:00:00.
 */
function parseDateUtc(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

/**
 * Calculates exact calendar days between two YYYY-MM-DD dates (inclusive of start, exclusive of end).
 * If end < start, returns 0.
 */
export function getCalendarDaysElapsed(startDateStr: string, endDateStr: string): number {
  const start = parseDateUtc(startDateStr);
  const end = parseDateUtc(endDateStr);
  const diffMs = end.getTime() - start.getTime();
  if (diffMs <= 0) return 0;
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Computes exact simple interest accrued on a given principal over a date range [fromStr, toStr).
 * Handles leap years on a daily basis (Actual/Actual: 366 days in leap year, 365 days otherwise).
 *
 * Formula:
 * For each day d in range:
 * - if annual: daily_rate = (rateBasisPoints) / (daysInYear * 10000)
 * - if monthly: daily_rate = (rateBasisPoints) / (30 * 10000)
 * Daily interest in paise = round(principal * rateBasisPoints / (periodDays * 10000))
 */
export function calculateSimpleInterestForInterval(
  principalPaise: bigint,
  ratePercent: number,
  period: LoanInterestPeriod,
  fromDateStr: string,
  toDateStr: string
): bigint {
  if (principalPaise <= BigInt(0) || ratePercent <= 0) {
    return BigInt(0);
  }

  const start = parseDateUtc(fromDateStr);
  const end = parseDateUtc(toDateStr);
  if (end.getTime() <= start.getTime()) {
    return BigInt(0);
  }

  // Rate in basis points * 100 for high precision (e.g. 10.5% -> 105000 basis units)
  const rateScaled = BigInt(Math.round(ratePercent * 10000));

  if (period === "monthly") {
    const totalDays = BigInt(getCalendarDaysElapsed(fromDateStr, toDateStr));
    const divisor = BigInt(30) * BigInt(1000000);
    const numerator = principalPaise * rateScaled * totalDays;
    return (numerator + divisor / BigInt(2)) / divisor;
  }

  // For annual period: partition calendar days by year to accurately handle leap years (366 vs 365)
  // without incurring daily integer truncation drift.
  const daysByYear = new Map<number, bigint>();
  const curr = new Date(start.getTime());

  while (curr.getTime() < end.getTime()) {
    const year = curr.getUTCFullYear();
    daysByYear.set(year, (daysByYear.get(year) || BigInt(0)) + BigInt(1));
    curr.setUTCDate(curr.getUTCDate() + 1);
  }

  let totalInterestPaise = BigInt(0);
  for (const [year, daysInYearSlice] of daysByYear.entries()) {
    const periodDays = BigInt(isLeapYear(year) ? 366 : 365);
    const divisor = periodDays * BigInt(1000000);
    const numerator = principalPaise * rateScaled * daysInYearSlice;
    const sliceInterest = (numerator + divisor / BigInt(2)) / divisor;
    totalInterestPaise += sliceInterest;
  }

  return totalInterestPaise;
}

/**
 * Calculates comprehensive loan interest metrics taking into account
 * historical repayments, interval time slices, and fixed/simple/none rules.
 */
export function calculateLoanInterest(params: InterestCalculationParams): InterestCalculationResult {
  const principalPaise = parsePaiseNumericToBigInt(params.principalPaise);
  const fixedInterestPaise = parsePaiseNumericToBigInt(params.fixedInterestAmountPaise);
  const paidInterestPaise = parsePaiseNumericToBigInt(params.totalInterestPaidPaise);

  const rateNum = typeof params.interestRatePercent === "number"
    ? params.interestRatePercent
    : parseFloat(params.interestRatePercent || "0") || 0;

  const todayStr = new Date().toISOString().slice(0, 10);
  const targetDateStr = params.targetDate || todayStr;
  const elapsedDays = getCalendarDaysElapsed(params.startDate, targetDateStr);

  // 1. Interest-Free Loan
  if (params.interestType === "none" || principalPaise <= BigInt(0)) {
    return {
      expectedInterestPaise: BigInt(0),
      accruedInterestPaise: BigInt(0),
      paidInterestPaise: BigInt(0),
      remainingPayableInterestPaise: BigInt(0),
      effectivePrincipalPaise: principalPaise,
      elapsedDays,
    };
  }

  // 2. Fixed-Interest Loan
  if (params.interestType === "fixed") {
    const remaining = fixedInterestPaise > paidInterestPaise
      ? fixedInterestPaise - paidInterestPaise
      : BigInt(0);

    return {
      expectedInterestPaise: fixedInterestPaise,
      accruedInterestPaise: fixedInterestPaise,
      paidInterestPaise,
      remainingPayableInterestPaise: remaining,
      effectivePrincipalPaise: principalPaise,
      elapsedDays,
    };
  }

  // 3. Simple-Interest Loan with Historical Repayment Intervals
  const validRepayments = (params.repayments || [])
    .filter((r) => !r.isReversed && r.principalPaidPaise > BigInt(0))
    .sort((a, b) => a.date.localeCompare(b.date));

  // If there are no repayments, calculate across single interval [startDate, targetDate]
  if (validRepayments.length === 0) {
    const accrued = calculateSimpleInterestForInterval(
      principalPaise,
      rateNum,
      params.interestPeriod,
      params.startDate,
      targetDateStr
    );

    // Projected expected interest to due date if due date exists, else accrued
    let expected = accrued;
    if (params.dueDate && params.dueDate > params.startDate) {
      expected = calculateSimpleInterestForInterval(
        principalPaise,
        rateNum,
        params.interestPeriod,
        params.startDate,
        params.dueDate
      );
    }

    const remaining = expected > paidInterestPaise ? expected - paidInterestPaise : BigInt(0);

    return {
      expectedInterestPaise: expected,
      accruedInterestPaise: accrued,
      paidInterestPaise,
      remainingPayableInterestPaise: remaining,
      effectivePrincipalPaise: principalPaise,
      elapsedDays,
    };
  }

  // Multi-interval calculation
  let runningPrincipal = principalPaise;
  let intervalStart = params.startDate;
  let totalAccrued = BigInt(0);

  for (const repay of validRepayments) {
    if (repay.date > intervalStart && intervalStart < targetDateStr) {
      const sliceEnd = repay.date < targetDateStr ? repay.date : targetDateStr;
      const sliceInterest = calculateSimpleInterestForInterval(
        runningPrincipal,
        rateNum,
        params.interestPeriod,
        intervalStart,
        sliceEnd
      );
      totalAccrued += sliceInterest;
      intervalStart = sliceEnd;
    }

    runningPrincipal = runningPrincipal > repay.principalPaidPaise
      ? runningPrincipal - repay.principalPaidPaise
      : BigInt(0);

    if (intervalStart >= targetDateStr || runningPrincipal === BigInt(0)) {
      break;
    }
  }

  // Final interval from last repayment up to targetDate
  if (intervalStart < targetDateStr && runningPrincipal > BigInt(0)) {
    const finalSlice = calculateSimpleInterestForInterval(
      runningPrincipal,
      rateNum,
      params.interestPeriod,
      intervalStart,
      targetDateStr
    );
    totalAccrued += finalSlice;
  }

  const remaining = totalAccrued > paidInterestPaise ? totalAccrued - paidInterestPaise : BigInt(0);

  return {
    expectedInterestPaise: totalAccrued,
    accruedInterestPaise: totalAccrued,
    paidInterestPaise,
    remainingPayableInterestPaise: remaining,
    effectivePrincipalPaise: runningPrincipal,
    elapsedDays,
  };
}
