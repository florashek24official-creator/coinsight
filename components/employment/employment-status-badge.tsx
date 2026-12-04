"use client";

import { Badge } from "@/components/ui/badge";
import type {
  EmploymentStatus,
  SalaryPeriodStatus,
  SalaryComponentType,
  BonusStatus,
  EpfContributionStatus,
} from "@/src/types/database.types";
import { AlertCircle, CheckCircle2, Clock, PauseCircle, XCircle } from "lucide-react";

export function SalaryPeriodStatusBadge({
  status,
  isOverdue,
}: {
  status: SalaryPeriodStatus;
  isOverdue?: boolean;
}) {
  if (isOverdue && status !== "paid" && status !== "skipped" && status !== "cancelled") {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold text-xs"
      >
        <AlertCircle className="size-3" />
        Overdue
      </Badge>
    );
  }

  switch (status) {
    case "paid":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium text-xs"
        >
          <CheckCircle2 className="size-3" />
          Paid
        </Badge>
      );
    case "partially_paid":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium text-xs"
        >
          <Clock className="size-3" />
          Partially Paid
        </Badge>
      );
    case "pending_confirmation":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium text-xs"
        >
          <Clock className="size-3" />
          Pending Credit
        </Badge>
      );
    case "generated":
    case "scheduled":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-muted bg-muted/30 text-muted-foreground font-medium text-xs"
        >
          <Clock className="size-3" />
          Generated
        </Badge>
      );
    case "skipped":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-border bg-muted/40 text-muted-foreground line-through font-medium text-xs"
        >
          <PauseCircle className="size-3" />
          Skipped
        </Badge>
      );
    case "cancelled":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-rose-500/30 bg-rose-500/10 text-rose-600 font-medium text-xs"
        >
          <XCircle className="size-3" />
          Cancelled
        </Badge>
      );
    case "overdue":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold text-xs"
        >
          <AlertCircle className="size-3" />
          Overdue
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="capitalize text-xs font-medium">
          {status}
        </Badge>
      );
  }
}

export function ComponentTypeBadge({ type }: { type: SalaryComponentType }) {
  switch (type) {
    case "earning":
      return (
        <span className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          Earning
        </span>
      );
    case "deduction":
      return (
        <span className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
          Deduction
        </span>
      );
    case "employer_benefit":
      return (
        <span className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
          Employer Benefit
        </span>
      );
  }
}

export function BonusStatusBadge({ status }: { status: BonusStatus }) {
  switch (status) {
    case "paid":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium text-xs"
        >
          <CheckCircle2 className="size-3" />
          Paid
        </Badge>
      );
    case "pending":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium text-xs"
        >
          <Clock className="size-3" />
          Pending
        </Badge>
      );
    case "cancelled":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-muted bg-muted/40 text-muted-foreground line-through font-medium text-xs"
        >
          <XCircle className="size-3" />
          Cancelled
        </Badge>
      );
  }
}

export function EpfContributionStatusBadge({ status }: { status: EpfContributionStatus }) {
  switch (status) {
    case "verified":
    case "deposited":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium text-xs"
        >
          <CheckCircle2 className="size-3" />
          Verified
        </Badge>
      );
    case "expected":
      return (
        <Badge
          variant="outline"
          className="gap-1 border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium text-xs"
        >
          <Clock className="size-3" />
          Expected
        </Badge>
      );
  }
}

export function EmploymentStatusBadge({ status }: { status: EmploymentStatus }) {
  switch (status) {
    case "active":
      return (
        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          Active
        </span>
      );
    case "resigned":
    case "terminated":
      return (
        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-muted text-muted-foreground border border-border">
          Past Employment
        </span>
      );
    case "on_leave":
      return (
        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-blue-500/10 text-blue-600 border border-blue-500/20">
          On Leave
        </span>
      );
  }
}
