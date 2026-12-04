import type { PaydayType, PaydayWeekendHandling } from "@/src/types/database.types";

const MONTH_NAMES_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTH_NAMES_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatPeriodMonth(
  periodMonth: string | null | undefined,
  style: "short" | "long" = "long"
): string {
  if (!periodMonth) return "—";
  const match = /^(\d{4})-(\d{2})$/.exec(periodMonth.trim());
  if (!match) return periodMonth;
  const year = match[1];
  const monthIdx = parseInt(match[2], 10) - 1;
  if (monthIdx < 0 || monthIdx > 11) return periodMonth;
  const names = style === "short" ? MONTH_NAMES_SHORT : MONTH_NAMES_LONG;
  return `${names[monthIdx]} ${year}`;
}

export function formatCalendarDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) return dateStr;
  const year = match[1];
  const monthIdx = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  if (monthIdx < 0 || monthIdx > 11) return dateStr;
  return `${day} ${MONTH_NAMES_SHORT[monthIdx]} ${year}`;
}

export function formatOrdinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function formatPaydaySchedule(
  paydayType: PaydayType,
  paydayDay: number | null | undefined,
  weekendHandling: PaydayWeekendHandling
): string {
  const dayPart =
    paydayType === "last_day"
      ? "Last day of every month"
      : `${formatOrdinalDay(paydayDay || 1)} of every month`;

  const weekendPart =
    weekendHandling === "before"
      ? "Friday before weekend"
      : weekendHandling === "after"
        ? "Monday after weekend"
        : "Exact calendar day";

  return `${dayPart} • ${weekendPart}`;
}

export const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract / Consultant",
  internship: "Internship",
};

export const COMPONENT_CATEGORY_LABELS: Record<string, string> = {
  basic: "Basic Salary",
  hra: "House Rent Allowance (HRA)",
  special_allowance: "Special Allowance",
  conveyance: "Conveyance Allowance",
  medical: "Medical Allowance",
  performance_bonus: "Performance Bonus",
  festival_bonus: "Festival Bonus",
  incentives: "Incentives",
  arrears: "Salary Arrears",
  custom_earning: "Custom Allowance",
  employee_epf: "Employee EPF (12%)",
  tds: "Income Tax (TDS)",
  professional_tax: "Professional Tax (PT)",
  insurance: "Health / Group Insurance",
  custom_deduction: "Other Deduction",
  employer_epf: "Employer EPF Contribution",
  employer_eps: "Employer EPS (Pension)",
  gratuity: "Gratuity Provision",
  custom_benefit: "Other Employer Benefit",
};
