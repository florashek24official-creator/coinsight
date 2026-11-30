/**
 * Monetary Arithmetic & Formatting Utilities for Coinsight
 *
 * CRITICAL RULE:
 * Never use JavaScript floating-point multiplication or division (e.g. `amount * 100`
 * or `paise / 100`) for currency conversions, as it causes binary floating-point
 * rounding errors (e.g., 19.99 * 100 = 1998.9999999999998) and loses precision
 * for large NUMERIC aggregates exceeding Number.MAX_SAFE_INTEGER.
 * All conversions between Rupee strings, PostgreSQL NUMERIC aggregates, and integer
 * paise minor currency units must use strict string decomposition and BigInt arithmetic.
 */

export interface MoneyParseSuccess {
  success: true;
  paise: number;
  paiseBigInt: bigint;
}

export interface MoneyParseError {
  success: false;
  error: string;
}

export type MoneyParseResult = MoneyParseSuccess | MoneyParseError;

const MAX_PAISE_LIMIT = BigInt("1000000000000"); // 10^12 paise = ₹10 billion per single entry/balance
const MIN_PAISE_LIMIT = BigInt("-1000000000000");

/**
 * Safely converts an integer-paise value (from PostgreSQL BIGINT or NUMERIC aggregate,
 * passed as bigint, string, or integer number) into an exact BigInt without floating-point math.
 */
export function parsePaiseNumericToBigInt(
  value: string | number | bigint | null | undefined
): bigint {
  if (value === null || value === undefined) {
    return BigInt(0);
  }

  if (typeof value === "bigint") {
    return value;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return BigInt(0);
    }
    return BigInt(Math.trunc(value));
  }

  const trimmed = String(value).trim();
  if (trimmed === "") {
    return BigInt(0);
  }

  // Handle integer or PostgreSQL NUMERIC string representation (e.g. "1250000" or "1250000.00")
  const match = /^(-?\d+)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) {
    return BigInt(0);
  }

  try {
    return BigInt(match[1]!);
  } catch {
    return BigInt(0);
  }
}

/**
 * Converts an integer-paise value (bigint, numeric string, or integer number) into
 * an exact plain Rupee decimal string (e.g., "1250.50") using pure BigInt division
 * and modulo — zero JavaScript Number arithmetic.
 */
export function formatPaiseToRupeeInput(
  paise: string | number | bigint | null | undefined
): string {
  const paiseBig = parsePaiseNumericToBigInt(paise);
  const isNegative = paiseBig < BigInt(0);
  const absPaise = isNegative ? -paiseBig : paiseBig;

  const wholeRupees = absPaise / BigInt(100);
  const fracPaise = absPaise % BigInt(100);
  const fracStr = fracPaise.toString().padStart(2, "0");

  return `${isNegative ? "-" : ""}${wholeRupees.toString()}.${fracStr}`;
}

/**
 * Parses user input in Rupees (e.g., "10000", "1,250.50", "₹500") into integer paise.
 *
 * For credit cards:
 * - Users enter outstanding debt as a positive number.
 * - Server stores it as negative paise (e.g., ₹10,000 -> -1000000 paise).
 * - Zero outstanding balance -> 0 paise.
 */
export function parseRupeesToPaise(
  rawInput: string | number,
  isCreditCard = false
): MoneyParseResult {
  if (rawInput === undefined || rawInput === null) {
    return { success: false, error: "Amount is required." };
  }

  const str = String(rawInput).trim();
  if (str === "") {
    return { success: false, error: "Please enter a valid amount." };
  }

  // Remove currency symbols, rupee abbreviations, and formatting commas
  const sanitized = str
    .replace(/[₹$€£,]/g, "")
    .replace(/\s+/g, "")
    .replace(/^rs\.?/i, "")
    .replace(/^inr/i, "");

  if (sanitized === "") {
    return { success: false, error: "Please enter a valid monetary amount." };
  }

  // Validate decimal structure: allows optional leading minus, digits, and at most 2 decimal digits
  const decimalRegex = /^-?\d+(\.\d{1,2})?$/;
  if (!decimalRegex.test(sanitized)) {
    if (/^-?\d+\.\d{3,}$/.test(sanitized)) {
      return {
        success: false,
        error: "Amounts cannot have more than 2 decimal places (paise).",
      };
    }
    return {
      success: false,
      error: "Invalid amount format. Please enter a valid number (e.g., 1500.50).",
    };
  }

  const isNegative = sanitized.startsWith("-");
  const unsignedStr = isNegative ? sanitized.slice(1) : sanitized;

  const [wholeStr, fractionalStr = ""] = unsignedStr.split(".");
  const fractionalPadded = fractionalStr.padEnd(2, "0");

  let parsedPaise: bigint;
  try {
    const wholeBig = BigInt(wholeStr);
    const fracBig = BigInt(fractionalPadded);
    parsedPaise = wholeBig * BigInt(100) + fracBig;
    if (isNegative) {
      parsedPaise = -parsedPaise;
    }
  } catch {
    return { success: false, error: "Amount value is invalid or too large." };
  }

  if (isCreditCard) {
    // For credit cards, user enters positive number representing outstanding debt
    if (parsedPaise < BigInt(0)) {
      return {
        success: false,
        error:
          "Please enter outstanding credit balance as a positive number. It will be stored as an outstanding obligation.",
      };
    }
    // Negate positive outstanding debt to represent liability
    parsedPaise = -parsedPaise;
  }

  if (parsedPaise > MAX_PAISE_LIMIT || parsedPaise < MIN_PAISE_LIMIT) {
    return {
      success: false,
      error: "Amount exceeds permissible account limits (₹10,00,00,00,000 max).",
    };
  }

  return {
    success: true,
    paise: Number(parsedPaise),
    paiseBigInt: parsedPaise,
  };
}

/**
 * Formats an integer minor unit (paise, as number, NUMERIC string, or bigint)
 * into standard Indian Rupee format (e.g. ₹1,23,456.78) using pure BigInt
 * integer division and modulo so arbitrarily large NUMERIC totals never lose precision.
 */
export function formatPaiseToRupees(
  paise: number | string | bigint | null | undefined,
  options?: {
    showCurrencySymbol?: boolean;
    absolute?: boolean;
    decimals?: number;
  }
): string {
  const decimals = options?.decimals ?? 2;
  const symbol = options?.showCurrencySymbol !== false ? "₹" : "";

  if (paise === null || paise === undefined) {
    const zeroDecimals = decimals > 0 ? `.${"0".repeat(decimals)}` : "";
    return `${symbol}0${zeroDecimals}`;
  }

  const paiseBig = parsePaiseNumericToBigInt(paise);
  const isNegative = paiseBig < BigInt(0);
  const absPaise = isNegative ? -paiseBig : paiseBig;

  const wholeRupees = absPaise / BigInt(100);
  const remPaise = absPaise % BigInt(100);

  // Intl.NumberFormat.format natively accepts bigint without float conversion
  const formattedWhole = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(wholeRupees);

  let formattedAbs: string;
  if (decimals <= 0) {
    const roundedWhole =
      remPaise >= BigInt(50) ? wholeRupees + BigInt(1) : wholeRupees;
    formattedAbs = new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 0,
    }).format(roundedWhole);
  } else if (decimals === 2) {
    const fracStr = remPaise.toString().padStart(2, "0");
    formattedAbs = `${formattedWhole}.${fracStr}`;
  } else {
    const fracStr = remPaise
      .toString()
      .padStart(2, "0")
      .slice(0, decimals)
      .padEnd(decimals, "0");
    formattedAbs = `${formattedWhole}.${fracStr}`;
  }

  if (options?.absolute) {
    return `${symbol}${formattedAbs}`;
  }

  if (isNegative) {
    return `-${symbol}${formattedAbs}`;
  }

  return `${symbol}${formattedAbs}`;
}

/**
 * Formats a raw numeric string returned from PostgreSQL aggregations.
 */
export function formatSqlNumericToRupees(
  numericText: string | null | undefined,
  options?: {
    showCurrencySymbol?: boolean;
    absolute?: boolean;
  }
): string {
  return formatPaiseToRupees(numericText, options);
}
