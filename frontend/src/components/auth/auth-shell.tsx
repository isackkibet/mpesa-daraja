import { Activity, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const bullets = [
  "Encrypted Daraja credential vault",
  "STK Push, C2B and B2C in one console",
  "Callback debugger with replay",
  "Reconciliation and CSV exports",
];

export function AuthShell({
  children,
  heading,
  subheading,
}: {
  children: ReactNode;
  heading: string;
  subheading: string;
}) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-12 lg:flex">
        <div className="absolute inset-0 opacity-[0.04]" aria-hidden>
          <div className="h-full w-full bg-[radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]" />
        </div>
        <Link href="/" className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white">
            <Activity className="h-5 w-5" />
          </span>
          <span className="text-sm font-semibold text-white">M-Pesa Developer Toolkit</span>
        </Link>

        <div className="relative">
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight text-white">
            One console for your entire M-Pesa integration.
          </h2>
          <p className="mt-4 max-w-md text-slate-400">
            Integrate, test, monitor and reconcile Safaricom Daraja payments without leaving your
            development workflow.
          </p>
          <ul className="mt-8 space-y-3">
            {bullets.map((bullet) => (
              <li key={bullet} className="flex items-center gap-2.5 text-sm text-slate-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-400" />
                {bullet}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">
          Independent tooling for the official Safaricom Daraja API. Not affiliated with Safaricom
          PLC.
        </p>
      </aside>

      <div className="flex min-h-screen flex-col justify-center px-5 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Activity className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-slate-900">M-Pesa Developer Toolkit</span>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{heading}</h1>
          <p className="mt-1.5 text-sm text-slate-500">{subheading}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
