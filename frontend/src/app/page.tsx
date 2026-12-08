import {
  Activity,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Code2,
  Gauge,
  KeyRound,
  Lock,
  ScrollText,
  Send,
  ShieldCheck,
  Webhook,
  Zap,
} from "lucide-react";
import Link from "next/link";

const features = [
  {
    icon: KeyRound,
    title: "Encrypted credential vault",
    description:
      "Store consumer keys, secrets, passkeys and security credentials encrypted at rest with per-application isolation.",
  },
  {
    icon: Send,
    title: "STK Push, C2B & B2C tools",
    description:
      "Trigger Lipa na M-Pesa requests, register C2B URLs and send B2C payouts directly against the Daraja sandbox or production.",
  },
  {
    icon: Webhook,
    title: "Callback & webhook debugger",
    description:
      "Inspect every inbound callback, replay payloads and verify idempotent processing without exposing your server.",
  },
  {
    icon: ScrollText,
    title: "Full request logs",
    description:
      "Every Daraja call is captured with status code, latency, request and response bodies so failures are never a mystery.",
  },
  {
    icon: BarChart3,
    title: "Analytics & reconciliation",
    description:
      "Track success rates and volumes, reconcile successful payments and export CSVs for finance with a single click.",
  },
  {
    icon: ShieldCheck,
    title: "Auth, validation & rate limits",
    description:
      "JWT authentication, per-user authorization, strict input validation and throttling protect your integration from day one.",
  },
];

const steps = [
  {
    number: "01",
    title: "Create an account",
    description: "Register your developer profile and spin up your first application.",
  },
  {
    number: "02",
    title: "Add Daraja credentials",
    description:
      "Paste your sandbox consumer key, secret, short code and passkey. Test the OAuth handshake instantly.",
  },
  {
    number: "03",
    title: "Test real payment flows",
    description:
      "Fire STK Push, C2B and B2C requests, then watch callbacks land in the debugger in real time.",
  },
  {
    number: "04",
    title: "Monitor & reconcile",
    description:
      "Follow every transaction, debug failures with full logs and export reconciled records for finance.",
  },
];

const sampleTransactions = [
  { ref: "INV-1042", amount: "KES 1,250.00", status: "Success", type: "STK Push" },
  { ref: "INV-1041", amount: "KES 850.00", status: "Success", type: "C2B" },
  { ref: "PAYOUT-220", amount: "KES 4,000.00", status: "Pending", type: "B2C" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Activity className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-slate-900">
              M-Pesa Developer Toolkit
            </span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-slate-600 md:flex">
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#workflow" className="hover:text-slate-900">
              How it works
            </a>
            <a href="#security" className="hover:text-slate-900">
              Security
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <section className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 lg:grid-cols-2 lg:items-center lg:py-24">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
              <Zap className="h-3.5 w-3.5" />
              Built for the Safaricom Daraja API
            </span>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
              Build, test and operate M-Pesa payments with confidence
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
              A professional console for Kenyan developers to integrate STK Push, C2B and B2C,
              monitor transactions, debug callbacks and reconcile payments — sandbox first,
              production ready.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-700"
              >
                Create free account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sign in to console
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand-600" />
                Encrypted credentials
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand-600" />
                Idempotent callbacks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand-600" />
                Real reconciliation
              </span>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-pop">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Payment volume
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-slate-900">KES 1.84M</p>
                </div>
                <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
                  +18.2%
                </span>
              </div>
              <div className="mt-4 flex h-24 items-end gap-1.5">
                {[38, 52, 44, 63, 58, 71, 66, 82, 74, 88, 80, 96].map((height, index) => (
                  <div
                    key={index}
                    className="flex-1 rounded-t bg-brand-500/80"
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>
              <div className="mt-5 space-y-2.5">
                {sampleTransactions.map((txn) => (
                  <div
                    key={txn.ref}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-slate-500 ring-1 ring-slate-200">
                        {txn.type === "B2C" ? (
                          <ArrowRight className="h-4 w-4 rotate-90" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </span>
                      <div>
                        <p className="text-xs font-medium text-slate-800">{txn.ref}</p>
                        <p className="text-[11px] text-slate-500">{txn.type}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-slate-800">{txn.amount}</p>
                      <p
                        className={
                          txn.status === "Success"
                            ? "text-[11px] text-brand-600"
                            : "text-[11px] text-amber-600"
                        }
                      >
                        {txn.status}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute -bottom-5 -left-5 hidden rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-pop sm:block">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                  <Webhook className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-slate-800">Callback received</p>
                  <p className="text-[11px] text-slate-500">Processed in 118ms</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-4 px-5 py-8 text-xs font-medium uppercase tracking-wider text-slate-400">
          <span>Daraja sandbox</span>
          <span className="text-slate-300">•</span>
          <span>STK Push</span>
          <span className="text-slate-300">•</span>
          <span>C2B</span>
          <span className="text-slate-300">•</span>
          <span>B2C</span>
          <span className="text-slate-300">•</span>
          <span>Transaction status</span>
          <span className="text-slate-300">•</span>
          <span>Account balance</span>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-5 py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            Everything in one console
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
            The tooling your M-Pesa integration deserves
          </h2>
          <p className="mt-3 text-slate-600">
            Stop stitching together Postman collections, spreadsheets and console logs. The
            toolkit gives your team a single, auditable workflow for every payment.
          </p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-card"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-sm font-semibold text-slate-900">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="workflow" className="border-y border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              From zero to production
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              A workflow that scales with your integration
            </h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <div key={step.number} className="relative">
                <p className="text-sm font-semibold text-brand-600">{step.number}</p>
                <h3 className="mt-2 text-base font-semibold text-slate-900">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="security" className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              Built for trust
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              Security is not an afterthought
            </h2>
            <p className="mt-3 text-slate-600">
              Credentials are encrypted with Fernet before they ever touch the database. Access is
              scoped to your account, callbacks are deduplicated with idempotency keys, and every
              request is validated before it reaches Safaricom.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                { icon: Lock, text: "AES-based symmetric encryption for all Daraja secrets" },
                { icon: ShieldCheck, text: "JWT auth with per-developer authorization" },
                { icon: Gauge, text: "Rate limiting on auth, payments and callbacks" },
                { icon: Code2, text: "Consistent, validated API requests and error envelopes" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.text} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-sm text-slate-700">{item.text}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-950 p-6 text-slate-200 shadow-pop">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-brand-400" />
              <span className="ml-2">payment_callback.json</span>
            </div>
            <pre className="mt-4 overflow-x-auto text-xs leading-relaxed text-slate-300">
{`{
  "Body": {
    "stkCallback": {
      "MerchantRequestID": "29115-34620561-1",
      "CheckoutRequestID": "ws_CO_191220191020363925",
      "ResultCode": 0,
      "ResultDesc": "The service request is processed successfully.",
      "CallbackMetadata": {
        "Item": [
          { "Name": "Amount", "Value": 1.00 },
          { "Name": "MpesaReceiptNumber", "Value": "NLJ7RT61SV" },
          { "Name": "PhoneNumber", "Value": 254708374149 }
        ]
      }
    }
  }
}`}
            </pre>
            <div className="mt-4 flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs">
              <span className="text-slate-400">Idempotency</span>
              <span className="font-medium text-brand-400">verified · 1 delivery processed</span>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-slate-200 bg-slate-900">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-5 py-16 text-center">
          <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-white">
            Ship your M-Pesa integration with a real safety net
          </h2>
          <p className="max-w-xl text-slate-400">
            Start in the sandbox today. Test every flow, inspect every callback and go live with
            evidence — not guesswork.
          </p>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-600"
          >
            Create your account
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-6 text-xs text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-600" />
            <span>M-Pesa Developer Toolkit</span>
          </div>
          <p>
            An independent developer tool. Not affiliated with Safaricom PLC. Uses the official
            Daraja API.
          </p>
        </div>
      </footer>
    </div>
  );
}
