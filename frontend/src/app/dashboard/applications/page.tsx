"use client";

import {
  ArrowRight,
  Building2,
  KeyRound,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingBlock } from "@/components/ui/spinner";
import { ApiError, api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useApplications } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import type { Application } from "@/lib/types";

interface FormState {
  name: string;
  description: string;
  short_code: string;
}

const emptyForm: FormState = { name: "", description: "", short_code: "" };

function EnvPill({ label, ready }: { label: string; ready: boolean }) {
  return (
    <span
      className={
        ready
          ? "inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 ring-1 ring-inset ring-brand-600/20"
          : "inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 ring-1 ring-inset ring-slate-400/20"
      }
    >
      <span className={ready ? "h-1.5 w-1.5 rounded-full bg-brand-500" : "h-1.5 w-1.5 rounded-full bg-slate-400"} />
      {label}
    </span>
  );
}

export default function ApplicationsPage() {
  const { applications, error, isLoading, mutate } = useApplications();
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFieldErrors({});
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (app: Application) => {
    setEditing(app);
    setForm({ name: app.name, description: app.description, short_code: app.short_code });
    setFieldErrors({});
    setFormError("");
    setModalOpen(true);
  };

  const onChange = (key: keyof FormState) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError("");
    setFieldErrors({});
    setSaving(true);
    try {
      if (editing) {
        await api.patch<Application>(`/applications/${editing.id}/`, form);
        toast.success("Application updated");
      } else {
        await api.post<Application>("/applications/", form);
        toast.success("Application created", "Add your Daraja credentials to get started.");
      }
      await mutate();
      setModalOpen(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.errors) {
          const mapped: Record<string, string> = {};
          Object.entries(err.errors).forEach(([key, value]) => {
            mapped[key] = Array.isArray(value) ? value[0] : value;
          });
          setFieldErrors(mapped);
        }
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (app: Application) => {
    const confirmed = window.confirm(
      `Delete "${app.name}"? All credentials, transactions and logs for this application will be removed.`
    );
    if (!confirmed) return;
    setDeletingId(app.id);
    try {
      await api.delete(`/applications/${app.id}/`);
      toast.success("Application deleted");
      await mutate();
    } catch (err) {
      toast.error(
        "Could not delete application",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description="Each application holds its own Daraja credentials, callback URLs and transactions."
      >
        <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
          New application
        </Button>
      </PageHeader>

      {error ? (
        <Alert variant="error" title="Could not load applications">
          Check that the backend API is running.
        </Alert>
      ) : null}

      {isLoading ? (
        <LoadingBlock label="Loading applications…" />
      ) : applications.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title="No applications yet"
            description="Create an application to store your consumer key, secret, short code and passkey for the sandbox and production environments."
            action={
              <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
                Create your first application
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {applications.map((app) => (
            <Card key={app.id} className="flex flex-col">
              <CardContent className="flex flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-sm font-semibold text-white">
                      {app.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{app.name}</p>
                      <p className="text-xs text-slate-500">Short code {app.short_code}</p>
                    </div>
                  </div>
                  <span
                    className={
                      app.is_active
                        ? "rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700"
                        : "rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500"
                    }
                  >
                    {app.is_active ? "Active" : "Inactive"}
                  </span>
                </div>

                <p className="mt-3 line-clamp-2 min-h-[40px] text-sm text-slate-600">
                  {app.description || "No description provided."}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <EnvPill label="Sandbox" ready={app.environments.sandbox.is_configured} />
                  <EnvPill label="Production" ready={app.environments.production.is_configured} />
                </div>

                <p className="mt-3 text-[11px] text-slate-400">Created {formatDate(app.created_at)}</p>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <Link
                    href={`/dashboard/applications/${app.id}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800"
                  >
                    Manage
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(app)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label="Edit application"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => onDelete(app)}
                      disabled={deletingId === app.id}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      aria-label="Delete application"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-slate-900">Credentials stay encrypted</p>
              <p className="text-sm text-slate-500">
                Consumer secrets, passkeys and security credentials are encrypted at rest and
                never returned by the API.
              </p>
            </div>
          </div>
          <Link href="/dashboard/docs" className="shrink-0">
            <Button variant="outline" icon={<ShieldCheck className="h-4 w-4" />}>
              Read the guide
            </Button>
          </Link>
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit application" : "New application"}
        description={
          editing
            ? "Update your application details."
            : "Applications group credentials and transactions for one integration."
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)} type="button">
              Cancel
            </Button>
            <Button form="application-form" type="submit" loading={saving}>
              {editing ? "Save changes" : "Create application"}
            </Button>
          </>
        }
      >
        <form id="application-form" onSubmit={onSubmit} className="space-y-4">
          {formError ? <Alert variant="error">{formError}</Alert> : null}
          <Field label="Application name" htmlFor="name" required error={fieldErrors.name}>
            <Input
              id="name"
              value={form.name}
              onChange={onChange("name")}
              placeholder="Checkout API"
              required
            />
          </Field>
          <Field
            label="Short code"
            htmlFor="short_code"
            required
            error={fieldErrors.short_code}
            hint="Your Paybill or Till number (3–9 digits)."
          >
            <Input
              id="short_code"
              value={form.short_code}
              onChange={onChange("short_code")}
              placeholder="174379"
              inputMode="numeric"
              required
            />
          </Field>
          <Field label="Description" htmlFor="description" error={fieldErrors.description}>
            <Textarea
              id="description"
              value={form.description}
              onChange={onChange("description")}
              placeholder="What this integration is used for…"
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
