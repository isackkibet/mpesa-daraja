"use client";

import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  BookOpen,
  Building2,
  Download,
  LayoutDashboard,
  Scale,
  ScrollText,
  Send,
  Webhook,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const sections: NavSection[] = [
  {
    title: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/dashboard/applications", label: "Applications", icon: Building2 },
    ],
  },
  {
    title: "Payments",
    items: [
      { href: "/dashboard/payments", label: "Transactions", icon: ArrowDownToLine },
      { href: "/dashboard/tools/stk", label: "STK Push", icon: Send },
      { href: "/dashboard/tools/b2c", label: "B2C Payouts", icon: ArrowUpFromLine },
      { href: "/dashboard/tools/c2b", label: "C2B", icon: Building2 },
    ],
  },
  {
    title: "Monitoring",
    items: [
      { href: "/dashboard/logs", label: "Request Logs", icon: ScrollText },
      { href: "/dashboard/webhooks", label: "Webhook Debugger", icon: Webhook },
    ],
  },
  {
    title: "Insights",
    items: [
      { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/dashboard/reconciliation", label: "Reconciliation", icon: Scale },
      { href: "/dashboard/docs", label: "Documentation", icon: BookOpen },
    ],
  },
];

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4 scrollbar-thin">
      {sections.map((section) => (
        <div key={section.title}>
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {section.title}
          </p>
          <div className="space-y-0.5">
            {section.items.map((item) => {
              const active = isActive(pathname, item);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-white/10 text-white"
                      : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-brand-400" : "text-slate-500 group-hover:text-slate-300"
                    )}
                  />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 px-5 py-5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white shadow-sm">
        <Activity className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <p className="text-sm font-semibold text-white">M-Pesa Toolkit</p>
        <p className="text-[11px] text-slate-400">Developer Console</p>
      </div>
    </Link>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-950 lg:flex">
      <Brand />
      <NavContent onNavigate={onNavigate} />
      <div className="border-t border-slate-800 p-4">
        <Link
          href="/dashboard/docs"
          className="flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2.5 text-xs text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
        >
          <Download className="h-4 w-4 text-brand-400" />
          <span>
            <span className="block font-medium text-slate-200">Sandbox first</span>
            Start in sandbox, go live when ready
          </span>
        </Link>
      </div>
    </aside>
  );
}

export function MobileSidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-slate-900/60" onClick={onClose} aria-hidden />
      <div className="absolute inset-y-0 left-0 flex w-64 flex-col bg-slate-950">
        <div className="flex items-center justify-between pr-3">
          <Brand />
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <NavContent onNavigate={onClose} />
      </div>
    </div>
  );
}
