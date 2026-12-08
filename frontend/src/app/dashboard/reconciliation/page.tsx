"use client";

import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  Download,
  Scale,
} from "lucide-react";
import { useMemo, useState } from "react";

import { AppEnvPicker } from "@/components/tools/app-env-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty";
import { Field, Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { ApiError, api, downloadCsv, queryString } from "@/lib/api";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { useApplications } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import type { ReconciliationReport } from "@/lib/types";

export default function ReconciliationPage() {
  const toast = useToast();
  const { applications } = useApplications();
  const [appId, setAppId] = useState("");
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<ReconciliationReport | null>(null);
  const [error, setError] = useState("");

  const appName = useMemo(
    () => applications.find((app) => app.id === appId)?.name,
    [applications, appId]
  );

  const run = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setReport(null);
    if (!appId) {
      setError("Select an application first.");
      return;
    }
    setRunning(true);
    try {
      const result = await api.post<{ success: boolean; report: ReconciliationReport }>(
        "/analytics/reconciliation/",
        {
          application: appId,
          environment,
          start: start || undefined,
          end: end || undefined,
        }
      );
      setReport(result.report);
      toast.success(
        "Reconciliation complete",
        `${result.report.newly_reconciled} transaction(s) newly reconciled.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Reconciliation failed.");
    } finally {
      setRunning(false);
    }
  };

  const exportCsv = async () => {
    try {
      await downloadCsv(
        `/analytics/export/${queryString({
          application: appId || undefined,
          environment,
          start: start || undefined,
          end: end || undefined,
        })}`,
        "reconciliation.csv"
      );
      toast.success("Export started");
    } catch {
      toast.error("Export failed");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reconciliation"
        description="Match successful payments to receipts, surface exceptions and export records for finance."
      >
        <Button
          variant="outline"
          icon={<Download className="h-4 w-4" />}
          onClick={exportCsv}
          disabled={!appId}
        >
          Export CSV
        </Button>
      </PageHeader>

      <Card>
        <CardHeader
          title="Run reconciliation"
          subtitle="Successful transactions with a receipt are marked reconciled automatically."
        />
        <CardContent>
          <form onSubmit={run} className="space-y-4">
            <AppEnvPicker
              applications={applications}
              appId={appId}
              environment={environment}
              onAppChange={setAppId}
              onEnvChange={setEnvironment}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Period start" hint="Optional. Defaults to all time.">
                <Input
                  type="datetime-local"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </Field>
              <Field label="Period end" hint="Optional.">
                <Input
                  type="datetime-local"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </Field>
            </div>
            {error ? <Alert variant="error">{error}</Alert> : null}
            <Button type="submit" loading={running} icon={<Scale className="h-4 w-4" />}>
              Run reconciliation
            </Button>
          </form>
        </CardContent>
      </Card>

      {!report ? (
        <Card>
          <EmptyState
            icon={Scale}
            title="No reconciliation run yet"
            description="Choose an application and environment, then run reconciliation to generate a report of totals and exceptions."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Transactions"
              value={formatNumber(report.totals.transactions)}
              icon={Scale}
              tone="slate"
              hint={appName ? `${appName} · ${environment}` : undefined}
            />
            <StatCard
              label="Successful"
              value={formatNumber(report.totals.successful)}
              icon={CheckCircle2}
              tone="brand"
              hint={formatCurrency(report.totals.success_amount)}
            />
            <StatCard
              label="Failed"
              value={formatNumber(report.totals.failed)}
              icon={AlertTriangle}
              tone="red"
              hint={formatCurrency(report.totals.failed_amount)}
            />
            <StatCard
              label="Pending"
              value={formatNumber(report.totals.pending)}
              icon={Clock}
              tone="amber"
              hint={formatCurrency(report.totals.pending_amount)}
            />
          </div>

          <Alert variant="success" title="Reconciliation summary">
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                <strong>{report.newly_reconciled}</strong> newly reconciled
              </span>
              <span>
                <strong>{report.exceptions.missing_receipt.length}</strong> missing receipts
              </span>
              <span>
                <strong>{report.exceptions.stale_pending.length}</strong> stale pending
              </span>
            </span>
            {report.period.start || report.period.end ? (
              <p className="mt-1 text-xs">
                Period: {report.period.start ? formatDateTime(report.period.start) : "start"} →{" "}
                {report.period.end ? formatDateTime(report.period.end) : "now"}
              </p>
            ) : null}
          </Alert>

          <Card>
            <CardHeader
              title="Exceptions"
              subtitle="Successful transactions without a receipt, and pending payments older than 30 minutes."
            />
            {report.exceptions.missing_receipt.length === 0 &&
            report.exceptions.stale_pending.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No exceptions"
                description="Every successful payment has a receipt and there are no stale pending transactions."
              />
            ) : (
              <div className="grid gap-0 lg:grid-cols-2">
                <div>
                  <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Missing receipts
                    </p>
                  </div>
                  {report.exceptions.missing_receipt.length === 0 ? (
                    <p className="px-4 py-6 text-sm text-slate-500">None.</p>
                  ) : (
                    <Table>
                      <thead>
                        <tr>
                          <Th>Type</Th>
                          <Th>Amount</Th>
                          <Th>Created</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.exceptions.missing_receipt.map((row) => (
                          <Tr key={row.id}>
                            <Td>{row.type}</Td>
                            <Td className="font-medium text-slate-800">{formatCurrency(row.amount)}</Td>
                            <Td>{formatDateTime(row.created_at)}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </div>
                <div className="border-t border-slate-200 lg:border-l lg:border-t-0">
                  <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                    <Clock className="h-4 w-4 text-slate-400" />
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Stale pending
                    </p>
                  </div>
                  {report.exceptions.stale_pending.length === 0 ? (
                    <p className="px-4 py-6 text-sm text-slate-500">None.</p>
                  ) : (
                    <Table>
                      <thead>
                        <tr>
                          <Th>Type</Th>
                          <Th>Amount</Th>
                          <Th>Created</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.exceptions.stale_pending.map((row) => (
                          <Tr key={row.id}>
                            <Td>{row.type}</Td>
                            <Td className="font-medium text-slate-800">{formatCurrency(row.amount)}</Td>
                            <Td>{formatDateTime(row.created_at)}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </div>
              </div>
            )}
          </Card>

          <Card>
            <CardContent className="flex items-start gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <Banknote className="h-4 w-4" />
              </span>
              <p className="text-sm text-slate-600">
                Export the full transaction set for this application and environment as CSV to
                share with finance or import into your ledger. Reconciled transactions include the
                M-Pesa receipt number.
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
