"use client";

import { ArrowUpFromLine, Smartphone } from "lucide-react";
import { useMemo, useState } from "react";

import { AppEnvPicker } from "@/components/tools/app-env-picker";
import { DarajaResult, ResultPlaceholder } from "@/components/tools/daraja-result";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { Field, Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { ApiError, api } from "@/lib/api";
import { useApplications } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import type { DarajaResponse } from "@/lib/types";

export default function B2CPage() {
  const toast = useToast();
  const { applications } = useApplications();
  const [appId, setAppId] = useState("");
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");
  const [form, setForm] = useState({
    phone_number: "",
    amount: "",
    command_id: "BusinessPayment",
    remarks: "Payment",
    occasion: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [response, setResponse] = useState<DarajaResponse | null>(null);
  const [error, setError] = useState("");

  const selectedApp = useMemo(
    () => applications.find((app) => app.id === appId),
    [applications, appId]
  );
  const status = selectedApp?.environments[environment];
  const missingB2C = selectedApp && (!status?.has_security_credential || false);

  const update =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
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
      const result = await api.post<DarajaResponse>("/payments/b2c/", {
        application: appId,
        environment,
        phone_number: form.phone_number,
        amount: Number(form.amount),
        command_id: form.command_id,
        remarks: form.remarks || "Payment",
        occasion: form.occasion,
      });
      setResponse(result);
      toast.success("B2C request submitted", "Funds are being disbursed to the recipient.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "B2C payment failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="B2C Payouts"
        description="Send money from your business short code to customer or staff numbers."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="New B2C payment"
            subtitle="Requires an initiator name and security credential for the environment."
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
                <Field label="Recipient phone" required hint="2547XXXXXXXX">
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
                    placeholder="500"
                    required
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Command ID" hint="Payment category for the payout.">
                  <Select value={form.command_id} onChange={update("command_id")}>
                    <option value="BusinessPayment">Business Payment</option>
                    <option value="SalaryPayment">Salary Payment</option>
                    <option value="PromotionPayment">Promotion Payment</option>
                  </Select>
                </Field>
                <Field label="Occasion / reference">
                  <Input
                    value={form.occasion}
                    onChange={update("occasion")}
                    placeholder="PAYOUT-220"
                    maxLength={100}
                  />
                </Field>
              </div>

              <Field label="Remarks">
                <Input
                  value={form.remarks}
                  onChange={update("remarks")}
                  placeholder="Payment to customer"
                  maxLength={100}
                />
              </Field>

              {missingB2C ? (
                <Alert variant="warning" title="Security credential required">
                  B2C requires an initiator name and security credential. Add them in the
                  application credentials for this environment.
                </Alert>
              ) : null}

              {error ? <Alert variant="error">{error}</Alert> : null}

              <div className="border-t border-slate-100 pt-4">
                <Button
                  type="submit"
                  loading={submitting}
                  icon={<ArrowUpFromLine className="h-4 w-4" />}
                >
                  Send B2C payment
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title="Result" subtitle="Daraja response for this payout." />
            <CardContent>
              {response ? (
                <DarajaResult response={response} />
              ) : (
                <ResultPlaceholder text="Submit the form to disburse funds and see the Daraja response, ConversationID and transaction record." />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Requirements" />
            <CardContent className="space-y-2 text-sm text-slate-600">
              <p>B2C requires an initiator name and security credential.</p>
              <p>Sandbox payouts need a funded test short code.</p>
              <p>The B2C result callback is processed automatically by the toolkit.</p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader title="Example request" subtitle="What the toolkit sends to Daraja for you." />
        <CardContent>
          <CodeBlock
            title="POST /mpesa/b2c/v1/paymentrequest"
            code={JSON.stringify(
              {
                InitiatorName: "testapi",
                SecurityCredential: "<encrypted initiator password>",
                CommandID: form.command_id,
                Amount: Number(form.amount) || 500,
                PartyA: selectedApp?.short_code || "600000",
                PartyB: form.phone_number || "254708374149",
                Remarks: form.remarks || "Payment",
                QueueTimeOutURL: "<toolkit timeout callback URL>",
                ResultURL: "<toolkit result callback URL>",
                Occasion: form.occasion || "",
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
