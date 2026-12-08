"use client";

import { Building2, Link2, Smartphone } from "lucide-react";
import { useState } from "react";

import { AppEnvPicker } from "@/components/tools/app-env-picker";
import { DarajaResult } from "@/components/tools/daraja-result";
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

export default function C2BPage() {
  const toast = useToast();
  const { applications } = useApplications();
  const [appId, setAppId] = useState("");
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");

  const [responseType, setResponseType] = useState("Completed");
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState("");
  const [registerResult, setRegisterResult] = useState<DarajaResponse | null>(null);

  const [simForm, setSimForm] = useState({
    phone_number: "",
    amount: "",
    command_id: "CustomerPayBillOnline",
    account_reference: "test",
  });
  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState("");
  const [simResult, setSimResult] = useState<DarajaResponse | null>(null);

  const updateSim =
    (key: keyof typeof simForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setSimForm((prev) => ({ ...prev, [key]: e.target.value }));

  const register = async (event: React.FormEvent) => {
    event.preventDefault();
    setRegisterError("");
    setRegisterResult(null);
    if (!appId) {
      setRegisterError("Select an application first.");
      return;
    }
    setRegistering(true);
    try {
      const result = await api.post<DarajaResponse>("/payments/c2b/register-url/", {
        application: appId,
        environment,
        response_type: responseType,
      });
      setRegisterResult(result);
      toast.success("C2B URLs registered", "Daraja will now post payments to your toolkit callbacks.");
    } catch (err) {
      setRegisterError(err instanceof ApiError ? err.message : "Registration failed.");
    } finally {
      setRegistering(false);
    }
  };

  const simulate = async (event: React.FormEvent) => {
    event.preventDefault();
    setSimError("");
    setSimResult(null);
    if (!appId) {
      setSimError("Select an application first.");
      return;
    }
    setSimulating(true);
    try {
      const result = await api.post<DarajaResponse>("/payments/c2b/simulate/", {
        application: appId,
        environment,
        phone_number: simForm.phone_number,
        amount: Number(simForm.amount),
        command_id: simForm.command_id,
        account_reference: simForm.account_reference || "test",
      });
      setSimResult(result);
      toast.success("Simulation submitted", "A confirmation callback should arrive shortly.");
    } catch (err) {
      setSimError(err instanceof ApiError ? err.message : "Simulation failed.");
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="C2B Collections"
        description="Register customer-to-business callbacks and simulate Paybill or Till payments."
      />

      <Card>
        <CardContent>
          <AppEnvPicker
            applications={applications}
            appId={appId}
            environment={environment}
            onAppChange={setAppId}
            onEnvChange={setEnvironment}
          />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-brand-600" /> Register callback URLs
              </span>
            }
            subtitle="Register your validation and confirmation endpoints with Daraja."
          />
          <CardContent>
            <form onSubmit={register} className="space-y-4">
              <Field
                label="Response type"
                hint="How validation responds when a payment is received."
              >
                <Select value={responseType} onChange={(e) => setResponseType(e.target.value)}>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </Select>
              </Field>
              {registerError ? <Alert variant="error">{registerError}</Alert> : null}
              <Button
                type="submit"
                loading={registering}
                icon={<Building2 className="h-4 w-4" />}
              >
                Register URLs
              </Button>
            </form>
            {registerResult ? (
              <div className="mt-4">
                <DarajaResult response={registerResult} />
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-brand-600" /> Simulate a payment
              </span>
            }
            subtitle="Sandbox only: trigger a customer payment to your short code."
          />
          <CardContent>
            <form onSubmit={simulate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Customer phone" required>
                  <div className="relative">
                    <Smartphone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      className="pl-9"
                      value={simForm.phone_number}
                      onChange={updateSim("phone_number")}
                      placeholder="254708374149"
                      inputMode="tel"
                      required
                    />
                  </div>
                </Field>
                <Field label="Amount (KES)" required>
                  <Input
                    type="number"
                    min={1}
                    step="0.01"
                    value={simForm.amount}
                    onChange={updateSim("amount")}
                    placeholder="100"
                    required
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Command ID">
                  <Select value={simForm.command_id} onChange={updateSim("command_id")}>
                    <option value="CustomerPayBillOnline">Paybill</option>
                    <option value="CustomerBuyGoodsOnline">Buy Goods (Till)</option>
                  </Select>
                </Field>
                <Field label="Account reference">
                  <Input
                    value={simForm.account_reference}
                    onChange={updateSim("account_reference")}
                    placeholder="INV-1042"
                    maxLength={20}
                  />
                </Field>
              </div>
              {simError ? <Alert variant="error">{simError}</Alert> : null}
              <Button type="submit" loading={simulating} icon={<Building2 className="h-4 w-4" />}>
                Simulate payment
              </Button>
            </form>
            {simResult ? (
              <div className="mt-4">
                <DarajaResult response={simResult} />
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="How C2B works"
          subtitle="Register once per short code, then receive confirmations automatically."
        />
        <CardContent>
          <CodeBlock
            title="POST /mpesa/c2b/v1/registerurl"
            code={JSON.stringify(
              {
                ShortCode: "<your short code>",
                ResponseType: responseType,
                ConfirmationURL: "<toolkit c2b confirmation callback>",
                ValidationURL: "<toolkit c2b validation callback>",
              },
              null,
              2
            )}
          />
          <p className="mt-3 text-sm text-slate-600">
            The toolkit automatically matches confirmation callbacks to a pending transaction by
            account reference and amount, attaches the M-Pesa receipt and marks it successful.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
