"use client";

import {
  ChevronRight,
  Clock,
  Play,
  Webhook,
} from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";

import { Alert } from "@/components/ui/alert";
import { Badge, EnvBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { CodeBlock, CopyValue } from "@/components/ui/code-block";
import { EmptyState } from "@/components/ui/empty";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal, SlideOver } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { LoadingBlock } from "@/components/ui/spinner";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { ApiError, api, queryString, swrFetcher } from "@/lib/api";
import { callbackLabels, formatDateTime, relativeTime, truncate } from "@/lib/format";
import { useApplications } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import type { CallbackLog, Paginated } from "@/lib/types";

const callbackTypes = [
  { value: "stk", label: "STK Push callback" },
  { value: "c2b_confirmation", label: "C2B confirmation" },
  { value: "c2b_validation", label: "C2B validation" },
  { value: "b2c_result", label: "B2C result" },
  { value: "b2c_timeout", label: "B2C timeout" },
  { value: "transaction_result", label: "Transaction status result" },
];

function ProcessedBadge({ processed }: { processed: boolean }) {
  return processed ? (
    <Badge className="bg-brand-50 text-brand-700 ring-brand-600/20" dot>
      Processed
    </Badge>
  ) : (
    <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20" dot>
      Pending
    </Badge>
  );
}

export default function WebhooksPage() {
  const toast = useToast();
  const { applications } = useApplications();
  const [filters, setFilters] = useState({
    application: "",
    callback_type: "",
    processed: "",
  });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<CallbackLog | null>(null);

  const [simOpen, setSimOpen] = useState(false);
  const [sim, setSim] = useState({
    application: "",
    environment: "sandbox",
    callback_type: "stk",
    transaction_id: "",
    payload: "",
  });
  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState("");

  const query = useMemo(
    () => queryString({ ...filters, page, page_size: 20 }),
    [filters, page]
  );

  const { data, error, isLoading, mutate } = useSWR<Paginated<CallbackLog>>(
    `/monitoring/webhooks/${query}`,
    swrFetcher
  );

  const setFilter = (key: keyof typeof filters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const runSimulation = async (event: React.FormEvent) => {
    event.preventDefault();
    setSimError("");
    if (!sim.application) {
      setSimError("Select an application.");
      return;
    }
    let payload: unknown;
    if (sim.payload.trim()) {
      try {
        payload = JSON.parse(sim.payload);
      } catch {
        setSimError("Payload must be valid JSON.");
        return;
      }
    }
    setSimulating(true);
    try {
      const result = await api.post<{ success: boolean; duplicate: boolean; callback: CallbackLog }>(
        "/payments/callbacks/simulate/",
        {
          application: sim.application,
          environment: sim.environment,
          callback_type: sim.callback_type,
          transaction_id: sim.transaction_id || undefined,
          payload,
        }
      );
      toast.success(
        result.duplicate ? "Duplicate callback detected" : "Callback processed",
        result.duplicate
          ? "Idempotency prevented reprocessing."
          : `Callback logged and ${result.callback.processed ? "processed" : "queued"}.`
      );
      setSimOpen(false);
      setSim({ ...sim, payload: "", transaction_id: "" });
      await mutate();
    } catch (err) {
      setSimError(err instanceof ApiError ? err.message : "Simulation failed.");
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Webhook Debugger"
        description="Inspect every callback Daraja sends, replay sample payloads and verify idempotency."
      >
        <Button icon={<Play className="h-4 w-4" />} onClick={() => setSimOpen(true)}>
          Simulate callback
        </Button>
      </PageHeader>

      {error ? (
        <Alert variant="error" title="Could not load callbacks">
          Check that the backend API is running.
        </Alert>
      ) : null}

      <Card>
        <CardHeader
          title="Callback log"
          subtitle={data ? `${data.count} callbacks received` : "Loading…"}
        />

        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-3">
          <Select
            value={filters.application}
            onChange={(e) => setFilter("application", e.target.value)}
          >
            <option value="">All applications</option>
            {applications.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name}
              </option>
            ))}
          </Select>
          <Select
            value={filters.callback_type}
            onChange={(e) => setFilter("callback_type", e.target.value)}
          >
            <option value="">All types</option>
            {callbackTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
          <Select
            value={filters.processed}
            onChange={(e) => setFilter("processed", e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="true">Processed</option>
            <option value="false">Pending</option>
          </Select>
        </div>

        {isLoading && !data ? (
          <LoadingBlock label="Loading callbacks…" />
        ) : !data || data.results.length === 0 ? (
          <EmptyState
            icon={Webhook}
            title="No callbacks yet"
            description="Once Daraja posts a result to your callback URLs, it will appear here. You can also simulate one."
            action={
              <Button icon={<Play className="h-4 w-4" />} onClick={() => setSimOpen(true)}>
                Simulate callback
              </Button>
            }
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Type</Th>
                  <Th>Application</Th>
                  <Th>Env</Th>
                  <Th>Status</Th>
                  <Th>Idempotency key</Th>
                  <Th>Received</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {data.results.map((log) => (
                  <Tr key={log.id} className="cursor-pointer" onClick={() => setSelected(log)}>
                    <Td className="font-medium text-slate-800">
                      {callbackLabels[log.callback_type] || log.callback_type}
                    </Td>
                    <Td>{log.application_name}</Td>
                    <Td>
                      <EnvBadge environment={log.environment} />
                    </Td>
                    <Td>
                      <ProcessedBadge processed={log.processed} />
                    </Td>
                    <Td>
                      <span className="font-mono text-xs">
                        {truncate(log.idempotency_key, 18)}
                      </span>
                    </Td>
                    <Td title={formatDateTime(log.created_at)}>{relativeTime(log.created_at)}</Td>
                    <Td>
                      <ChevronRight className="h-4 w-4 text-slate-300" />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination
              page={data.page}
              numPages={data.num_pages}
              count={data.count}
              pageSize={data.page_size}
              onPage={setPage}
            />
          </>
        )}
      </Card>

      <SlideOver
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? callbackLabels[selected.callback_type] || "Callback" : "Callback"}
        description={selected ? `${selected.application_name} · ${selected.environment}` : undefined}
      >
        {selected ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <ProcessedBadge processed={selected.processed} />
              <EnvBadge environment={selected.environment} />
              <span className="text-xs text-slate-500">
                {formatDateTime(selected.created_at)}
              </span>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Idempotency key
              </p>
              <div className="mt-1">
                <CopyValue value={selected.idempotency_key} />
              </div>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Processing result
              </p>
              <p className="mt-0.5 text-sm text-slate-800">
                {selected.processing_result || "—"}
              </p>
            </div>

            {selected.transaction ? (
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Linked transaction
                </p>
                <p className="mt-0.5 font-mono text-xs text-slate-700">{selected.transaction}</p>
              </div>
            ) : null}

            {Object.keys(selected.headers || {}).length > 0 ? (
              <CodeBlock
                title="Headers"
                code={JSON.stringify(selected.headers, null, 2)}
              />
            ) : null}

            <CodeBlock
              title="Payload"
              code={JSON.stringify(selected.payload || {}, null, 2)}
            />
          </div>
        ) : null}
      </SlideOver>

      <Modal
        open={simOpen}
        onClose={() => setSimOpen(false)}
        title="Simulate a callback"
        description="Process a sample or custom payload through the real callback pipeline."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setSimOpen(false)} type="button">
              Cancel
            </Button>
            <Button form="simulate-form" type="submit" loading={simulating}>
              Process callback
            </Button>
          </>
        }
      >
        <form id="simulate-form" onSubmit={runSimulation} className="space-y-4">
          {simError ? <Alert variant="error">{simError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Application" required>
              <Select
                value={sim.application}
                onChange={(e) => setSim({ ...sim, application: e.target.value })}
                required
              >
                <option value="">Select application…</option>
                {applications.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Environment">
              <Select
                value={sim.environment}
                onChange={(e) => setSim({ ...sim, environment: e.target.value })}
              >
                <option value="sandbox">Sandbox</option>
                <option value="production">Production</option>
              </Select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Callback type">
              <Select
                value={sim.callback_type}
                onChange={(e) => setSim({ ...sim, callback_type: e.target.value })}
              >
                {callbackTypes.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Transaction ID"
              hint="Optional. Link the callback to an existing transaction."
            >
              <Input
                value={sim.transaction_id}
                onChange={(e) => setSim({ ...sim, transaction_id: e.target.value })}
                placeholder="UUID"
              />
            </Field>
          </div>

          <Field
            label="Custom payload (JSON)"
            hint="Leave blank to use a realistic generated sample payload."
          >
            <Textarea
              value={sim.payload}
              onChange={(e) => setSim({ ...sim, payload: e.target.value })}
              placeholder='{ "Body": { "stkCallback": { ... } } }'
              className="font-mono text-xs"
              rows={8}
            />
          </Field>

          <p className="flex items-start gap-1.5 text-xs text-slate-500">
            <Clock className="mt-0.5 h-3.5 w-3.5" />
            Replaying an identical payload twice will be detected by idempotency and will not
            create duplicate transactions.
          </p>
        </form>
      </Modal>
    </div>
  );
}
