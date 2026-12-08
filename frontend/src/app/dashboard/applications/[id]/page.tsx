"use client";

import {
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  Webhook,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import useSWR from "swr";

import { Alert } from "@/components/ui/alert";
import { EnvBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CodeBlock, CopyValue } from "@/components/ui/code-block";
import { Field, Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingBlock } from "@/components/ui/spinner";
import { Tabs } from "@/components/ui/tabs";
import { ApiError, api, swrFetcher } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/format";
import { useApplication } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import type { CallbackUrls, Credential } from "@/lib/types";

type Environment = "sandbox" | "production";

function CredentialPanel({ appId }: { appId: string }) {
  const [environment, setEnvironment] = useState<Environment>("sandbox");
  return (
    <div className="space-y-4">
      <Tabs
        items={[
          { key: "sandbox", label: "Sandbox" },
          { key: "production", label: "Production" },
        ]}
        value={environment}
        onChange={(value) => setEnvironment(value as Environment)}
        className="w-fit"
      />
      <CredentialForm key={environment} appId={appId} environment={environment} />
    </div>
  );
}

interface CredentialFormState {
  consumer_key: string;
  consumer_secret: string;
  passkey: string;
  security_credential: string;
  short_code: string;
  initiator_name: string;
  callback_url: string;
  is_active: boolean;
}

function CredentialForm({ appId, environment }: { appId: string; environment: Environment }) {
  const toast = useToast();
  const { data, isLoading, mutate } = useSWR<Credential>(
    `/applications/${appId}/credentials/${environment}/`,
    swrFetcher
  );
  const [form, setForm] = useState<CredentialFormState>({
    consumer_key: "",
    consumer_secret: "",
    passkey: "",
    security_credential: "",
    short_code: "",
    initiator_name: "",
    callback_url: "",
    is_active: true,
  });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!data) return;
    setForm({
      consumer_key: "",
      consumer_secret: "",
      passkey: "",
      security_credential: "",
      short_code: data.short_code || "",
      initiator_name: data.initiator_name || "",
      callback_url: data.callback_url || "",
      is_active: data.is_active ?? true,
    });
  }, [data]);

  const update =
    (key: keyof CredentialFormState) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({
        ...prev,
        [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
      }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setFieldErrors({});
    setSaving(true);
    try {
      await api.put(`/applications/${appId}/credentials/${environment}/`, form);
      await mutate();
      setForm((prev) => ({
        ...prev,
        consumer_key: "",
        consumer_secret: "",
        passkey: "",
        security_credential: "",
      }));
      toast.success("Credentials saved", `${environment} environment updated.`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors) {
          const mapped: Record<string, string> = {};
          Object.entries(err.errors).forEach(([key, value]) => {
            mapped[key] = Array.isArray(value) ? value[0] : value;
          });
          setFieldErrors(mapped);
        }
        toast.error("Could not save credentials", err.message);
      } else {
        toast.error("Could not save credentials");
      }
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    try {
      const result = await api.post<{ success: boolean; message: string; duration_ms?: number }>(
        `/applications/${appId}/credentials/${environment}/test/`
      );
      toast.success(result.message, `${result.duration_ms ?? "—"}ms OAuth round-trip`);
    } catch (err) {
      toast.error(
        "Daraja connection failed",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setTesting(false);
    }
  };

  if (isLoading && !data) return <LoadingBlock label="Loading credentials…" />;

  const secrets = [
    { key: "consumer_key" as const, label: "Consumer key", configured: data?.has_consumer_key },
    {
      key: "consumer_secret" as const,
      label: "Consumer secret",
      configured: data?.has_consumer_secret,
    },
    { key: "passkey" as const, label: "Lipa na M-Pesa passkey", configured: data?.has_passkey },
    {
      key: "security_credential" as const,
      label: "Security credential",
      configured: data?.has_security_credential,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <EnvBadge environment={environment} />
        {data?.is_configured ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Configured
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
            <XCircle className="h-3.5 w-3.5" /> Not configured
          </span>
        )}
        {data?.exists === false ? (
          <span className="text-xs text-slate-500">No credentials stored yet.</span>
        ) : null}
      </div>

      <Card>
        <CardHeader
          title="Daraja credentials"
          subtitle="Secrets are encrypted at rest. Leave a secret blank to keep the existing value."
        />
        <CardContent>
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {secrets.map((secret) => (
                <Field
                  key={secret.key}
                  label={secret.label}
                  htmlFor={secret.key}
                  error={fieldErrors[secret.key]}
                  hint={
                    secret.configured
                      ? "A value is saved. Enter a new value to replace it."
                      : undefined
                  }
                >
                  <Input
                    id={secret.key}
                    type="password"
                    autoComplete="off"
                    value={form[secret.key]}
                    onChange={update(secret.key)}
                    placeholder={secret.configured ? "•••••••• (saved)" : "Not set"}
                  />
                </Field>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Short code"
                htmlFor="short_code"
                error={fieldErrors.short_code}
                hint="Paybill / Till number for this environment."
              >
                <Input
                  id="short_code"
                  value={form.short_code}
                  onChange={update("short_code")}
                  placeholder="174379"
                  inputMode="numeric"
                />
              </Field>
              <Field
                label="Initiator name"
                htmlFor="initiator_name"
                error={fieldErrors.initiator_name}
                hint="Required for B2C, balance and status queries."
              >
                <Input
                  id="initiator_name"
                  value={form.initiator_name}
                  onChange={update("initiator_name")}
                  placeholder="testapi"
                />
              </Field>
            </div>

            <Field
              label="Callback URL override"
              htmlFor="callback_url"
              error={fieldErrors.callback_url}
              hint="Optional. The toolkit uses its own callback URLs by default."
            >
              <Input
                id="callback_url"
                value={form.callback_url}
                onChange={update("callback_url")}
                placeholder="https://example.com/callback"
              />
            </Field>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={update("is_active")}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Enable this environment for payment requests
            </label>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
              <Button type="submit" loading={saving} icon={<Save className="h-4 w-4" />}>
                Save credentials
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={testConnection}
                loading={testing}
                icon={testing ? undefined : <FlaskConical className="h-4 w-4" />}
              >
                Test connection
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function CallbackUrlsPanel({ appId }: { appId: string }) {
  const { data, isLoading, error, mutate } = useSWR<CallbackUrls>(
    `/applications/${appId}/callback-urls/`,
    swrFetcher
  );

  if (isLoading) return <LoadingBlock label="Loading callback URLs…" />;
  if (error || !data) {
    return <Alert variant="error">Could not load callback URLs.</Alert>;
  }

  const rows: Array<{ key: string; label: string }> = [
    { key: "stk", label: "STK Push callback" },
    { key: "c2b_validation", label: "C2B validation" },
    { key: "c2b_confirmation", label: "C2B confirmation" },
    { key: "b2c_result", label: "B2C result" },
    { key: "b2c_timeout", label: "B2C timeout" },
    { key: "transaction_result", label: "Transaction status result" },
  ];

  return (
    <div className="space-y-4">
      <Alert variant="info" title="Use these URLs with Daraja">
        These endpoints are unique to this application and environment. The toolkit handles
        validation, idempotency and reconciliation automatically. In production, replace the base
        URL with your public HTTPS domain.
      </Alert>
      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2.5">
        <p className="text-sm text-slate-600">
          Base: <span className="font-mono text-xs">{data.callback_base_url}</span>
        </p>
        <Button variant="ghost" size="sm" onClick={() => mutate()} icon={<RefreshCw className="h-4 w-4" />}>
          Refresh
        </Button>
      </div>

      {(["sandbox", "production"] as const).map((env) => (
        <Card key={env}>
          <CardHeader
            title={<span className="flex items-center gap-2 capitalize">{env} callbacks</span>}
            subtitle="Register these endpoints in your Daraja integration."
          />
          <CardContent className="space-y-3">
            {rows.map((row) => (
              <div key={row.key} className="grid gap-1.5 sm:grid-cols-[200px_1fr] sm:items-center">
                <p className="text-xs font-medium text-slate-500">{row.label}</p>
                <CopyValue value={data[env][row.key]} label={`Copy ${row.label}`} />
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function InfoPanel({ appId }: { appId: string }) {
  const { application } = useApplication(appId);
  if (!application) return <LoadingBlock label="Loading application…" />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Application details" />
        <CardContent className="space-y-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Name</p>
            <p className="mt-0.5 text-sm text-slate-800">{application.name}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Short code</p>
            <p className="mt-0.5 text-sm text-slate-800">{application.short_code}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Description</p>
            <p className="mt-0.5 text-sm text-slate-800">
              {application.description || "No description."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Created</p>
              <p className="mt-0.5 text-sm text-slate-800">{formatDate(application.created_at)}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Updated</p>
              <p className="mt-0.5 text-sm text-slate-800">{formatDateTime(application.updated_at)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          title="Callback token"
          subtitle="Used in this application's callback URLs. Keep it private."
        />
        <CardContent className="space-y-4">
          <CopyValue value={application.callback_token} label="Copy callback token" />
          <div className="rounded-lg bg-slate-950 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <Webhook className="h-3.5 w-3.5" /> Example callback URL
            </p>
            <code className="block break-all text-xs leading-relaxed text-brand-300">
              {`/api/callbacks/sandbox/stk/${application.callback_token}/`}
            </code>
          </div>
          <Link href={`/dashboard/payments?application=${application.id}`}>
            <Button variant="outline" icon={<Link2 className="h-4 w-4" />}>
              View transactions
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ApplicationDetailPage() {
  const params = useParams<{ id: string }>();
  const appId = params?.id as string;
  const { application, isLoading, error } = useApplication(appId);
  const [tab, setTab] = useState("credentials");

  if (isLoading && !application) return <LoadingBlock label="Loading application…" />;
  if (error || !application) {
    return (
      <Alert variant="error" title="Application not found">
        The application may have been deleted.{" "}
        <Link href="/dashboard/applications" className="font-semibold underline">
          Back to applications
        </Link>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/applications"
          className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Applications
        </Link>
        <PageHeader
          title={application.name}
          description={`Short code ${application.short_code} · Sandbox ${
            application.environments.sandbox.is_configured ? "ready" : "pending"
          } · Production ${
            application.environments.production.is_configured ? "ready" : "pending"
          }`}
        >
          <Link href={`/dashboard/tools/stk?application=${application.id}`}>
            <Button variant="outline" icon={<KeyRound className="h-4 w-4" />}>
              Test STK Push
            </Button>
          </Link>
        </PageHeader>
      </div>

      <div className="flex items-center gap-2">
        <Tabs
          items={[
            { key: "credentials", label: "Credentials" },
            { key: "callbacks", label: "Callback URLs" },
            { key: "info", label: "Application info" },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>

      {tab === "credentials" ? <CredentialPanel appId={appId} /> : null}
      {tab === "callbacks" ? <CallbackUrlsPanel appId={appId} /> : null}
      {tab === "info" ? <InfoPanel appId={appId} /> : null}

      <div className="flex items-start gap-2 text-xs text-slate-400">
        <ShieldCheck className="mt-0.5 h-4 w-4" />
        <span>
          Secrets never leave the server once saved. The API only returns whether a secret is
          configured, not its value.
        </span>
      </div>
    </div>
  );
}
