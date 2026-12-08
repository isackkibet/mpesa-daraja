"use client";

import { ChevronDown, ExternalLink, LogOut, Menu, Settings, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { API_URL } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

const titles: Array<{ match: string; title: string }> = [
  { match: "/dashboard/applications", title: "Applications" },
  { match: "/dashboard/payments", title: "Transactions" },
  { match: "/dashboard/tools/stk", title: "STK Push" },
  { match: "/dashboard/tools/b2c", title: "B2C Payouts" },
  { match: "/dashboard/tools/c2b", title: "C2B Collections" },
  { match: "/dashboard/logs", title: "API Request Logs" },
  { match: "/dashboard/webhooks", title: "Webhook Debugger" },
  { match: "/dashboard/analytics", title: "Analytics" },
  { match: "/dashboard/reconciliation", title: "Reconciliation" },
  { match: "/dashboard/docs", title: "Documentation" },
  { match: "/dashboard", title: "Dashboard" },
];

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const title = titles.find((t) => pathname.startsWith(t.match))?.title || "Dashboard";
  const apiDocsUrl = `${API_URL.replace(/\/api$/, "")}/api/docs/`;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={onMenu}
          className="rounded-md p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
          <p className="hidden text-xs text-slate-500 sm:block">
            {user?.company || user?.email}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <span className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20 sm:inline-flex">
          <ShieldCheck className="h-3.5 w-3.5" />
          Sandbox first
        </span>
        <a
          href={apiDocsUrl}
          target="_blank"
          rel="noreferrer"
          className="hidden items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 sm:inline-flex"
        >
          API reference
          <ExternalLink className="h-3.5 w-3.5" />
        </a>

        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-2 transition-colors hover:bg-slate-50"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
              {initials(user?.full_name || "Developer")}
            </span>
            <ChevronDown className="h-4 w-4 text-slate-400" />
          </button>

          {menuOpen ? (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
                aria-hidden
              />
              <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-pop">
                <div className="border-b border-slate-100 px-4 py-3">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {user?.full_name}
                  </p>
                  <p className="truncate text-xs text-slate-500">{user?.email}</p>
                </div>
                <div className="p-1.5">
                  <Link
                    href="/dashboard/applications"
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                    )}
                  >
                    <Settings className="h-4 w-4" />
                    Applications & credentials
                  </Link>
                  <button
                    onClick={logout}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}
