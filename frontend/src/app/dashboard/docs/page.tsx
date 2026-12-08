import {
  BookOpen,
  CheckCircle2,
  Code2,
  KeyRound,
  Lock,
  Send,
  ShieldCheck,
  Webhook,
} from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { PageHeader } from "@/components/ui/page-header";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { API_URL } from "@/lib/api";

const sections = [
  { id: "getting-started", label: "Getting started" },
  { id: "authentication", label: "Authentication" },
  { id: "applications", label: "Applications" },
  { id: "payments", label: "Payments" },
  { id: "callbacks", label: "Callbacks" },
  { id: "errors", label: "Errors & limits" },
];

const endpoints = [
  { method: "POST", path: "/api/auth/register/", description: "Create a developer account" },
  { method: "POST", path: "/api/auth/login/", description: "Obtain access & refresh tokens" },
  { method: "POST", path: "/api/auth/refresh/", description: "Refresh an access token" },
  { method: "GET", path: "/api/auth/me/", description: "Current developer profile" },
  { method: "GET", path: "/api/applications/", description: "List applications" },
  { method: "POST", path: "/api/applications/", description: "Create an application" },
  { method: "GET", path: "/api/applications/{id}/credentials/{env}/", description: "Get credential status" },
  { method: "PUT", path: "/api/applications/{id}/credentials/{env}/", description: "Save credentials" },
  { method: "POST", path: "/api/applications/{id}/credentials/{env}/test/", description: "Test Daraja OAuth" },
  { method: "GET", path: "/api/applications/{id}/callback-urls/", description: "Environment callback URLs" },
  { method: "POST", path: "/api/payments/stk-push/", description: "Initiate STK Push" },
  { method: "POST", path: "/api/payments/stk-query/", description: "Query STK Push status" },
  { method: "POST", path: "/api/payments/c2b/register-url/", description: "Register C2B URLs" },
  { method: "POST", path: "/api/payments/c2b/simulate/", description: "Simulate C2B payment" },
  { method: "POST", path: "/api/payments/b2c/", description: "Send B2C payout" },
  { method: "POST", path: "/api/payments/transaction-status/", description: "Transaction status query" },
  { method: "POST", path: "/api/payments/account-balance/", description: "Account balance query" },
  { method: "GET", path: "/api/payments/transactions/", description: "List transactions" },
  { method: "POST", path: "/api/payments/transactions/{id}/reconcile/", description: "Reconcile a transaction" },
  { method: "POST", path: "/api/payments/callbacks/simulate/", description: "Replay a callback" },
  { method: "GET", path: "/api/monitoring/logs/", description: "API request logs" },
  { method: "GET", path: "/api/monitoring/webhooks/", description: "Callback logs" },
  { method: "GET", path: "/api/analytics/summary/", description: "Analytics summary" },
  { method: "GET", path: "/api/analytics/timeseries/", description: "Daily time series" },
  { method: "GET", path: "/api/analytics/by-type/", description: "Breakdown by type" },
  { method: "POST", path: "/api/analytics/reconciliation/", description: "Run reconciliation" },
  { method: "GET", path: "/api/analytics/export/", description: "Export transactions as CSV" },
];

const methodStyles: Record<string, string> = {
  GET: "bg-sky-50 text-sky-700 ring-sky-600/20",
  POST: "bg-brand-50 text-brand-700 ring-brand-600/20",
  PUT: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

export default function DocsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Documentation"
        description="Integrate your systems with the toolkit API and the Safaricom Daraja API."
      >
        <a
          href={`${API_URL.replace(/\/api$/, "")}/api/docs/`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          <BookOpen className="h-4 w-4" />
          Open Swagger
        </a>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            {section.label}
          </a>
        ))}
      </div>

      <Card id="getting-started">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-600" /> Getting started
            </span>
          }
          subtitle="From account to first payment in a few minutes."
        />
        <CardContent>
          <ol className="space-y-4">
            {[
              {
                title: "Create your account",
                body: "Register at /register. You receive a JWT access token and refresh token on success.",
              },
              {
                title: "Create an application",
                body: "Add a name, description and your Paybill/Till short code. Each application is isolated.",
              },
              {
                title: "Add Daraja credentials",
                body: "Open the application and save your consumer key, secret, passkey and short code for sandbox and/or production. Use Test connection to verify OAuth.",
              },
              {
                title: "Send a test payment",
                body: "Use the STK Push tool with the sandbox test MSISDN 254708374149, or call the API directly.",
              },
              {
                title: "Watch callbacks and logs",
                body: "The Webhook Debugger shows inbound callbacks; Request Logs capture every outbound Daraja call.",
              },
            ].map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-900">{step.title}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card id="authentication">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-brand-600" /> Authentication
            </span>
          }
          subtitle="All protected endpoints require a Bearer access token."
        />
        <CardContent className="space-y-4">
          <p className="text-sm text-slate-600">
            Obtain a token pair with your email and password. Access tokens expire after a short
            window; use the refresh token to get a new one.
          </p>
          <CodeBlock
            title="Login"
            code={`curl -X POST ${API_URL}/auth/login/ \\
  -H "Content-Type: application/json" \\
  -d '{
    "email": "demo@mpesatoolkit.dev",
    "password": "DemoPass123!"
  }'`}
          />
          <CodeBlock
            title="Authenticated request"
            code={`curl ${API_URL}/applications/ \\
  -H "Authorization: Bearer <ACCESS_TOKEN>"`}
          />
          <Alert variant="info" title="Token storage in the console">
            The web console stores tokens in your browser and refreshes them automatically. Never
            embed long-lived credentials in client-side code.
          </Alert>
        </CardContent>
      </Card>

      <Card id="applications">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-brand-600" /> Applications & credentials
            </span>
          }
          subtitle="Credentials are encrypted at rest and scoped per environment."
        />
        <CardContent className="space-y-4">
          <p className="text-sm text-slate-600">
            Every application has a unique callback token used to build environment-specific
            callback URLs. Credentials are write-only: the API returns flags such as{" "}
            <code className="rounded bg-slate-100 px-1">has_consumer_key</code> but never the
            secret values.
          </p>
          <CodeBlock
            title="Save sandbox credentials"
            code={`curl -X PUT ${API_URL}/applications/<APP_ID>/credentials/sandbox/ \\
  -H "Authorization: Bearer <ACCESS_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "consumer_key": "your-consumer-key",
    "consumer_secret": "your-consumer-secret",
    "passkey": "your-lipa-na-mpesa-passkey",
    "security_credential": "encrypted-initiator-password",
    "short_code": "174379",
    "initiator_name": "testapi",
    "is_active": true
  }'`}
          />
          <Alert variant="warning" title="Security credential">
            The security credential is created by encrypting your initiator password with the
            Safaricom public certificate. The toolkit stores and uses it as-is.
          </Alert>
        </CardContent>
      </Card>

      <Card id="payments">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <Send className="h-4 w-4 text-brand-600" /> Payments
            </span>
          }
          subtitle="STK Push, C2B, B2C and queries."
        />
        <CardContent className="space-y-4">
          <CodeBlock
            title="STK Push"
            code={`curl -X POST ${API_URL}/payments/stk-push/ \\
  -H "Authorization: Bearer <ACCESS_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "application": "<APP_ID>",
    "environment": "sandbox",
    "phone_number": "254708374149",
    "amount": 10,
    "account_reference": "INV-1042",
    "transaction_desc": "Payment for order"
  }'`}
          />
          <CodeBlock
            title="B2C payout"
            code={`curl -X POST ${API_URL}/payments/b2c/ \\
  -H "Authorization: Bearer <ACCESS_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "application": "<APP_ID>",
    "environment": "sandbox",
    "phone_number": "254708374149",
    "amount": 500,
    "command_id": "BusinessPayment",
    "remarks": "Payout",
    "occasion": "PAYOUT-220"
  }'`}
          />
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <Table className="min-w-full">
              <thead>
                <tr>
                  <Th>Method</Th>
                  <Th>Endpoint</Th>
                  <Th>Description</Th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map((endpoint) => (
                  <Tr key={`${endpoint.method}-${endpoint.path}`}>
                    <Td>
                      <span
                        className={`inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          methodStyles[endpoint.method] || methodStyles.GET
                        }`}
                      >
                        {endpoint.method}
                      </span>
                    </Td>
                    <Td className="font-mono text-xs text-slate-700">{endpoint.path}</Td>
                    <Td className="text-slate-600">{endpoint.description}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card id="callbacks">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-brand-600" /> Callbacks
            </span>
          }
          subtitle="Environment-scoped, idempotent and fully logged."
        />
        <CardContent className="space-y-4">
          <p className="text-sm text-slate-600">
            Daraja posts results to toolkit-hosted URLs scoped to the application and environment.
            Each inbound callback is fingerprinted; duplicate deliveries are acknowledged but not
            reprocessed.
          </p>
          <CodeBlock
            title="Callback URL patterns"
            code={`/api/callbacks/sandbox/stk/<callback_token>/
/api/callbacks/sandbox/c2b/validation/<callback_token>/
/api/callbacks/sandbox/c2b/confirmation/<callback_token>/
/api/callbacks/sandbox/b2c/result/<callback_token>/
/api/callbacks/sandbox/b2c/timeout/<callback_token>/
/api/callbacks/sandbox/transaction/result/<callback_token>/`}
          />
          <Alert variant="info" title="Real callbacks need a public URL">
            Sandbox callbacks can only reach a publicly accessible HTTPS host. For local
            development, use a tunnel and set <code>CALLBACK_BASE_URL</code> in the backend
            environment.
          </Alert>
        </CardContent>
      </Card>

      <Card id="errors">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-brand-600" /> Errors & rate limits
            </span>
          }
          subtitle="A consistent error envelope across every endpoint."
        />
        <CardContent className="space-y-4">
          <CodeBlock
            title="Error envelope"
            code={`{
  "success": false,
  "message": "A human readable explanation.",
  "errors": {
    "phone_number": ["Enter a valid Safaricom number."]
  }
}`}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                <Lock className="h-4 w-4 text-brand-600" /> Throttling
              </p>
              <ul className="mt-2 space-y-1 text-sm text-slate-600">
                <li>Auth endpoints: 20 requests/min</li>
                <li>Payment operations: 60 requests/min</li>
                <li>Callbacks: 1200 requests/min</li>
              </ul>
            </div>
            <div className="rounded-lg border border-slate-200 p-4">
              <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                <Code2 className="h-4 w-4 text-brand-600" /> Status codes
              </p>
              <ul className="mt-2 space-y-1 text-sm text-slate-600">
                <li>400 — validation or Daraja error</li>
                <li>401 — missing or expired token</li>
                <li>403 — not your resource</li>
                <li>404 — not found</li>
                <li>429 — throttled</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
