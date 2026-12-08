export function formatCurrency(value: string | number, currency = "KES") {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (Number.isNaN(num)) return `${currency} 0.00`;
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("en-KE").format(value);
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return date.toLocaleDateString("en-KE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return date.toLocaleString("en-KE", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatPhone(value: string) {
  if (!value) return "—";
  const digits = value.replace(/\D/g, "");
  if (digits.length >= 12 && digits.startsWith("254")) {
    return `+${digits}`;
  }
  return value;
}

export function relativeTime(value: string) {
  const date = new Date(value).getTime();
  const diff = Date.now() - date;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

export function shortId(value: string, length = 8) {
  if (!value) return "—";
  return value.length > length ? value.slice(0, length) : value;
}

export function truncate(value: string, max = 40) {
  if (!value) return "—";
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

export const statusStyles: Record<string, string> = {
  success: "bg-brand-50 text-brand-700 ring-brand-600/20",
  failed: "bg-red-50 text-red-700 ring-red-600/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export const typeStyles: Record<string, string> = {
  stk_push: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  c2b: "bg-sky-50 text-sky-700 ring-sky-600/20",
  b2c: "bg-purple-50 text-purple-700 ring-purple-600/20",
  query: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export const typeLabels: Record<string, string> = {
  stk_push: "STK Push",
  c2b: "C2B",
  b2c: "B2C",
  query: "Query",
};

export const callbackLabels: Record<string, string> = {
  stk: "STK Push",
  c2b_validation: "C2B Validation",
  c2b_confirmation: "C2B Confirmation",
  b2c_result: "B2C Result",
  b2c_timeout: "B2C Timeout",
  transaction_result: "Transaction Status",
};
