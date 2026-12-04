"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  CalendarSync,
  CreditCard,
  Landmark,
  LayoutDashboard,
  PieChart,
  PiggyBank,
  Tags,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CoinsightLogo } from "@/components/brand/coinsight-logo";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "Money",
    items: [
      {
        label: "Transactions",
        href: "/transactions",
        icon: ArrowLeftRight,
      },
      {
        label: "Accounts",
        href: "/accounts",
        icon: CreditCard,
      },
    ],
  },
  {
    title: "Planning",
    items: [
      {
        label: "Budgets",
        href: "/budgets",
        icon: PieChart,
      },
      {
        label: "Savings Goals",
        href: "/savings-goals",
        icon: PiggyBank,
      },
      {
        label: "Subscriptions",
        href: "/subscriptions",
        icon: CalendarSync,
      },
      {
        label: "Loans & Debts",
        href: "/loans",
        icon: Landmark,
      },
    ],
  },
  {
    title: "Financial Life",
    items: [
      {
        label: "Income & Benefits",
        href: "/employment",
        icon: Briefcase,
      },
    ],
  },
  {
    title: "Insights",
    items: [
      {
        label: "Cash Flow",
        href: "/cash-flow",
        icon: BarChart3,
      },
    ],
  },
  {
    title: "Settings",
    items: [
      {
        label: "Categories",
        href: "/categories",
        icon: Tags,
      },
      {
        label: "Profile & Preferences",
        href: "/settings/profile",
        icon: User,
      },
    ],
  },
];

interface DashboardSidebarContentProps {
  onNavigate?: () => void;
}

export function DashboardSidebarContent({
  onNavigate,
}: DashboardSidebarContentProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col justify-between overflow-y-auto bg-sidebar text-sidebar-foreground">
      <div className="space-y-5 p-5">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="inline-flex items-center rounded-lg text-sidebar-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-sidebar-ring/50"
        >
          <CoinsightLogo
            size="md"
            subtitle="Personal Finance"
            wordmarkClassName="text-sm"
          />
        </Link>

        <nav aria-label="Main navigation" className="space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-2.5 pb-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/dashboard"
                      ? pathname === "/dashboard"
                      : pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);

                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/50",
                        isActive
                          ? "border border-primary/25 bg-sidebar-accent text-foreground shadow-2xs"
                          : "border border-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-4 shrink-0 transition-colors",
                          isActive
                            ? "text-primary"
                            : "text-muted-foreground group-hover:text-foreground"
                        )}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}

export function DashboardSidebar() {
  return (
    <aside
      aria-label="Sidebar"
      className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar shadow-[1px_0_12px_rgba(15,23,42,0.03)] dark:shadow-none lg:block"
    >
      <div className="sticky top-0 h-svh">
        <DashboardSidebarContent />
      </div>
    </aside>
  );
}
