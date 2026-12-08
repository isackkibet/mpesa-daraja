import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

const styles = {
  success: {
    wrapper: "border-brand-200 bg-brand-50 text-brand-800",
    icon: CheckCircle2,
    iconClass: "text-brand-600",
  },
  error: {
    wrapper: "border-red-200 bg-red-50 text-red-800",
    icon: XCircle,
    iconClass: "text-red-500",
  },
  warning: {
    wrapper: "border-amber-200 bg-amber-50 text-amber-800",
    icon: AlertTriangle,
    iconClass: "text-amber-500",
  },
  info: {
    wrapper: "border-sky-200 bg-sky-50 text-sky-800",
    icon: Info,
    iconClass: "text-sky-500",
  },
};

export function Alert({
  variant = "info",
  title,
  children,
  className,
}: {
  variant?: keyof typeof styles;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  const style = styles[variant];
  const Icon = style.icon;
  return (
    <div className={cn("flex gap-2.5 rounded-lg border px-3.5 py-3 text-sm", style.wrapper, className)}>
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", style.iconClass)} />
      <div className="min-w-0">
        {title ? <p className="font-medium">{title}</p> : null}
        {children ? <div className={cn(title && "mt-0.5", "leading-relaxed")}>{children}</div> : null}
      </div>
    </div>
  );
}
