"use client";

import { AlertTriangle } from "lucide-react";

import { Field, Select } from "@/components/ui/field";
import type { Application } from "@/lib/types";

export function AppEnvPicker({
  applications,
  appId,
  environment,
  onAppChange,
  onEnvChange,
}: {
  applications: Application[];
  appId: string;
  environment: "sandbox" | "production";
  onAppChange: (value: string) => void;
  onEnvChange: (value: "sandbox" | "production") => void;
}) {
  const selected = applications.find((app) => app.id === appId);
  const status = selected?.environments[environment];

  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Application" required>
          <Select value={appId} onChange={(e) => onAppChange(e.target.value)} required>
            <option value="">Select application…</option>
            {applications.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name} · {app.short_code}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Environment" required>
          <Select
            value={environment}
            onChange={(e) => onEnvChange(e.target.value as "sandbox" | "production")}
          >
            <option value="sandbox">Sandbox</option>
            <option value="production">Production</option>
          </Select>
        </Field>
      </div>

      {selected && !status?.is_configured ? (
        <p className="flex items-center gap-1.5 text-xs text-amber-600">
          <AlertTriangle className="h-3.5 w-3.5" />
          This environment has no credentials yet. Add them under the application before sending
          requests.
        </p>
      ) : null}
    </div>
  );
}
