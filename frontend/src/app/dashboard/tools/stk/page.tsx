"use client";

import { FlaskConical, Search, Send, Smartphone } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";

import { AppEnvPicker } from "@/components/tools/app-env-picker";
import { DarajaResult, ResultPlaceholder } from "@/components/tools/daraja-result";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { Field, Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Spinner } from "@/components/ui/spinner";
import { ApiError, api } from "@/lib/api";
import { useApplications } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import type { DarajaResponse } from "@/lib/types";

function STKPushContent() {
  const searchParams = useSearchParams();
  const toast = useToast();
  const { applications } = useApplications();

  const [appId, setAppId] = useState(searchParams.get("application") || "");
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");
  const [form, setForm] = useState({
    phone_number: "",
    amount: "",
    account_reference: "Payment",
    transaction_desc: "Payment",
  });
  const [submitting, setSubmitting] = useState(false);
  const [response, setResponse] = useState<DarajaResponse | null>(null);
  const [error, setError] = useState("");

  const [checkoutId, setCheckoutId] = useState("");
  const [querying, setQuerying] = useState(false);
  const [queryResult, setQueryResult] = useState<DarajaResponse | null>(null);
  const [queryError, setQueryError] = useState("");

  const selectedApp = useMemo(
    () => applications.find((app) => app.id === appId),
    [applications, appId]
  );

  const update =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setResponse(null);
    if (!appId) {
      setError("Select an application first.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await api.post<DarajaResponse>("/payments/stk-push/", {
        application: appId,
        environment,
        phone_number: form.phone_number,
        amount: Number(form.amount),
        account_reference: form.account_reference || "Payment",
        transaction_desc: form.transaction_desc || "Payment",
      });
      setResponse(result);
      if (result.transaction?.checkout_request_id) {
        setCheckoutId(result.transaction.checkout_request_id);
      }
      toast.success("STK Push submitted", "The customer should receive a prompt on their phone.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "STK Push failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const onQuery = async (event: React.FormEvent) => {
    event.preventDefault();
    setQueryError("");
    setQueryResult(null);
    if (!appId) {
      setQueryError("Select an application first.");
      return;
    }
    setQuerying(true);
    try {
      const result = await api.post<DarajaResponse>("/payments/stk-query/", {
        application: appId,
        environment,
        checkout_request_id: checkoutId,
      });
      setQueryResult(result);
    } catch (err) {
      setQueryError(err instanceof ApiError ? err.message : "Query failed.");
    } finally {
      setQuerying(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="STK Push"
        description="Trigger a Lipa na M-Pesa online prompt on a customer's phone and track the result."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="New STK Push request"
            subtitle="Creates a transaction and registers a callback automatically."
          />
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <AppEnvPicker
                applications={applications}
                appId={appId}
                environment={environment}
                onAppChange={setAppId}
                onEnvChange={setEnvironment}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Phone number"
                  required
                  hint="Format: 2547XXXXXXXX or +2547XXXXXXXX"
                >
                  <div className="relative">
                    <Smartphone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      className="pl-9"
                      value={form.phone_number}
                      onChange={update("phone_number")}
                      placeholder="254708374149"
                      inputMode="tel"
                      required
                    />
                  </div>
                </Field>
                <Field label="Amount (KES)" required hint="Minimum 1.00">
                  <Input
                    type="number"
                    min={1}
                    step="0.01"
                    value={form.amount}
                    onChange={update("amount")}
                    placeholder="10"
                    required
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Account reference"
                  hint="Max 12 characters, appears on the statement."
                >
                  <Input
                    value={form.account_reference}
                    onChange={update("account_reference")}
                    placeholder="INV-1042"
                    maxLength={12}
                  />
                </Field>
                <Field label="Description">
                  <Input
                    value={form.transaction_desc}
                    onChange={update("transaction_desc")}
                    placeholder="Payment for order"
                    maxLength={100}
                  />
                </Field>
              </div>

              {selectedApp && !selectedApp.environments[environment].has_passkey ? (
                <Alert variant="warning" title="Passkey required">
                  STK Push needs a Lipa na M-Pesa passkey for this environment. Add it in the
                  application credentials.
                </Alert>
              ) : null}

              {error ? <Alert variant="error">{error}</Alert> : null}

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <Button type="submit" loading={submitting} icon={<Send className="h-4 w-4" />}>
                  Send STK Push
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  icon={<FlaskConical className="h-4 w-4" />}
                  onClick={() => setForm((prev) => ({ ...prev, phone_number: "254708374149" }))}
                >
                  Use test number
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title="Result" subtitle="Live Daraja response for your request." />
            <CardContent>
              {response ? (
                <DarajaResult response={response} />
              ) : (
                <ResultPlaceholder text="Submit the form to send a real STK Push request and see the full Daraja response here." />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Sandbox tips" />
            <CardContent className="space-y-2 text-sm text-slate-600">
              <p>
                Use <span className="font-mono text-xs">254708374149</span> as the test MSISDN in the
                sandbox.
              </p>
              <p>Enter the PIN on the simulated prompt to complete the payment.</p>
              <p>If the callback is delayed, query the request below or check the Webhook Debugger.</p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Query an STK Push"
          subtitle="Check the status of a checkout request by its CheckoutRequestID."
        />
        <CardContent className="space-y-4">
          <form onSubmit={onQuery} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Checkout request ID" className="flex-1">
              <Input
                value={checkoutId}
                onChange={(e) => setCheckoutId(e.target.value)}
                placeholder="ws_CO_191220191020363925"
                required
              />
            </Field>
            <Button type="submit" loading={querying} icon={<Search className="h-4 w-4" />}>
              Query status
            </Button>
          </form>
          {queryError ? <Alert variant="error">{queryError}</Alert> : null}
          {queryResult ? <DarajaResult response={queryResult} /> : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Example request" subtitle="What the toolkit sends to Daraja for you." />
        <CardContent>
          <CodeBlock
            title="POST /mpesa/stkpush/v1/processrequest"
            code={JSON.stringify(
              {
                BusinessShortCode: selectedApp?.short_code || "174379",
                Password: "<generated from short code + passkey + timestamp>",
                Timestamp: "20240101120000",
                TransactionType: "CustomerPayBillOnline",
                Amount: Number(form.amount) || 10,
                PartyA: form.phone_number || "254708374149",
                PartyB: selectedApp?.short_code || "174379",
                PhoneNumber: form.phone_number || "254708374149",
                CallBackURL: "<toolkit callback URL>",
                AccountReference: form.account_reference || "Payment",
                TransactionDesc: form.transaction_desc || "Payment",
              },
              null,
              2
            )}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default function STKPushPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-20"><Spinner /></div>}>
      <STKPushContent />
    </Suspense>
  );
}
