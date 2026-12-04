"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { LoanStatus, LoanType } from "@/src/types/database.types";
import { AlertCircle, ArrowDownLeft, ArrowUpRight, CheckCircle2, Clock } from "lucide-react";

interface LoanStatusBadgeProps {
  status: LoanStatus;
  isOverdue?: boolean;
  className?: string;
}

export function LoanStatusBadge({
  status,
  isOverdue,
  className,
}: LoanStatusBadgeProps) {
  if (isOverdue && (status === "active" || status === "partially_paid")) {
    return (
      <Badge
        variant="destructive"
        className={cn("gap-1 font-medium shadow-2xs", className)}
      >
        <AlertCircle className="size-3" />
        Overdue
      </Badge>
    );
  }

  switch (status) {
    case "active":
      return (
        <Badge
          variant="outline"
          className={cn(
            "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400 gap-1 font-medium",
            className
          )}
        >
          <Clock className="size-3" />
          Active
        </Badge>
      );
    case "partially_paid":
      return (
        <Badge
          variant="outline"
          className={cn(
            "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 gap-1 font-medium",
            className
          )}
        >
          <Clock className="size-3" />
          Partially Paid
        </Badge>
      );
    case "settled":
      return (
        <Badge
          variant="outline"
          className={cn(
            "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 gap-1 font-medium",
            className
          )}
        >
          <CheckCircle2 className="size-3" />
          Settled
        </Badge>
      );
    case "closed":
      return (
        <Badge
          variant="secondary"
          className={cn("text-muted-foreground gap-1 font-medium", className)}
        >
          Closed
        </Badge>
      );
    case "cancelled":
      return (
        <Badge
          variant="secondary"
          className={cn("text-muted-foreground line-through font-medium", className)}
        >
          Cancelled
        </Badge>
      );
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

export function LoanTypeBadge({
  type,
  className,
}: {
  type: LoanType;
  className?: string;
}) {
  if (type === "lent") {
    return (
      <Badge
        variant="outline"
        className={cn(
          "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 gap-1 font-medium",
          className
        )}
      >
        <ArrowUpRight className="size-3" />
        Lent (Asset)
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className={cn(
        "border-purple-500/30 bg-purple-500/10 text-purple-600 dark:text-purple-400 gap-1 font-medium",
        className
      )}
    >
      <ArrowDownLeft className="size-3" />
      Borrowed (Debt)
    </Badge>
  );
}
