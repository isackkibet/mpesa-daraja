import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { statusStyles, typeStyles, typeLabels } from "@/lib/format";

export function Badge({
  children,
  className,
  dot,
}: {
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        "bg-slate-100 text-slate-600 ring-slate-500/20",
        className
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge className={statusStyles[status] || statusStyles.cancelled} dot>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
}

export function TypeBadge({ type }: { type: string }) {
  return (
    <Badge className={typeStyles[type] || typeStyles.query}>
      {typeLabels[type] || type}
    </Badge>
  );
}

export function EnvBadge({ environment }: { environment: string }) {
  const sandbox = environment === "sandbox";
  return (
    <Badge
      className={
        sandbox
          ? "bg-amber-50 text-amber-700 ring-amber-600/20"
          : "bg-brand-50 text-brand-700 ring-brand-600/20"
      }
      dot
    >
      {sandbox ? "Sandbox" : "Production"}
    </Badge>
  );
}
