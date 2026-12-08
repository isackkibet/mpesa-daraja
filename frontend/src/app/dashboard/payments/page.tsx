"use client";

import {
  ChevronRight,
  Download,
  Filter,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";

import { Alert } from "@/components/ui/alert";
import { EnvBadge, StatusBadge, TypeBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { CodeBlock, CopyValue } from "@/components/ui/code-block";
import { EmptyState } from "@/components/ui/empty";
import { Field, Input, Select } from "@/components/ui/field";
import { SlideOver } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { LoadingBlock, Spinner } from "@/components/ui/spinner";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import {
  ApiError,
  api,
  downloadCsv,
  queryString,
  swrFetcher,
} from "@/lib/api";
import { formatCurrency, formatDateTime, relativeTime } from "@/lib/format";
import { useApplications } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import type { Paginated, Transaction } from "@/lib/types";

function TransactionsContent() {
  const searchParams = useSearchParams();
  const toast = useToast();
  const { applications } = useApplications();

  const [filters, setFilters] = useState({
    application: searchParams.get("application") || "",
    environment: "",
    type: "",
    status: "",
    search: "",
  });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Transaction | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const query = useMemo(
    () =>
      queryString({
        application: filters.application,
        environment: filters.environment,
        type: filters.type,
        status: filters.status,
        search: filters.search,
        page,
        page_size: 20,
      }),
    [filters, page]
  );

  const { data, error, isLoading, mutate } = useSWR<Paginated<Transaction>>(
    `/payments/transactions/${query}`,
    swrFetcher
  );

  const setFilter = (key: keyof typeof filters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const exportCsv = async () => {
    try {
      await downloadCsv(
        `/analytics/export/${queryString({
          application: filters.application,
          environment: filters.environment,
        })}`,
        "transactions.csv"
      );
      toast.success("Export started", "Your CSV download will begin shortly.");
    } catch (err) {
      toast.error("Export failed", err instanceof ApiError ? err.message : undefined);
    }
  };

  const hasFilters =
    filters.application || filters.environment || filters.type || filters.status || filters.search;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description="Every STK Push, C2B, B2C and query request across your applications."
      >
        <Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
          Export CSV
        </Button>
      </PageHeader>

      {error ? (
        <Alert variant="error" title="Could not load transactions">
          Check that the backend API is running.
        </Alert>
      ) : null}

      <Card>
        <CardHeader
          title="All transactions"
          subtitle={data ? `${data.count} matching records` : "Loading…"}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowFilters((v) => !v)}
              icon={<Filter className="h-4 w-4" />}
            >
              Filters
            </Button>
          }
        />

        <div className="border-b border-slate-200 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                className="pl-9"
                placeholder="Search receipt, phone, checkout or reference…"
                value={filters.search}
                onChange={(e) => setFilter("search", e.target.value)}
              />
            </div>
            <Select
              className="sm:w-56"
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
            {hasFilters ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFilters({ application: "", environment: "", type: "", status: "", search: "" });
                  setPage(1);
                }}
                icon={<X className="h-4 w-4" />}
              >
                Clear
              </Button>
            ) : null}
          </div>

          {showFilters ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Field label="Environment">
                <Select
                  value={filters.environment}
                  onChange={(e) => setFilter("environment", e.target.value)}
                >
                  <option value="">All environments</option>
                  <option value="sandbox">Sandbox</option>
                  <option value="production">Production</option>
                </Select>
              </Field>
              <Field label="Type">
                <Select value={filters.type} onChange={(e) => setFilter("type", e.target.value)}>
                  <option value="">All types</option>
                  <option value="stk_push">STK Push</option>
                  <option value="c2b">C2B</option>
                  <option value="b2c">B2C</option>
                  <option value="query">Query</option>
                </Select>
              </Field>
              <Field label="Status">
                <Select value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
                  <option value="">All statuses</option>
                  <option value="success">Success</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                  <option value="cancelled">Cancelled</option>
                </Select>
              </Field>
            </div>
          ) : null}
        </div>

        {isLoading && !data ? (
          <LoadingBlock label="Loading transactions…" />
        ) : !data || data.results.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No transactions found"
            description={
              hasFilters
                ? "Try adjusting your filters or search terms."
                : "Send an STK Push, C2B or B2C request to see it here."
            }
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Type</Th>
                  <Th>Application</Th>
                  <Th>Amount</Th>
                  <Th>Phone</Th>
                  <Th>Receipt</Th>
                  <Th>Status</Th>
                  <Th>Env</Th>
                  <Th>Created</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {data.results.map((txn) => (
                  <Tr
                    key={txn.id}
                    className="cursor-pointer"
                    onClick={() => setSelected(txn)}
                  >
                    <Td>
                      <TypeBadge type={txn.transaction_type} />
                    </Td>
                    <Td className="font-medium text-slate-800">{txn.application_name}</Td>
                    <Td className="font-medium text-slate-800">{formatCurrency(txn.amount)}</Td>
                    <Td>{txn.phone_number}</Td>
                    <Td>
                      <span className="font-mono text-xs">
                        {txn.mpesa_receipt_number || "—"}
                      </span>
                    </Td>
                    <Td>
                      <StatusBadge status={txn.status} />
                    </Td>
                    <Td>
                      <EnvBadge environment={txn.environment} />
                    </Td>
                    <Td title={formatDateTime(txn.created_at)}>{relativeTime(txn.created_at)}</Td>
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

      <TransactionDetail
        transaction={selected}
        onClose={() => setSelected(null)}
        onUpdated={(txn) => {
          setSelected(txn);
          void mutate();
        }}
      />
    </div>
  );
}

function TransactionDetail({
  transaction,
  onClose,
  onUpdated,
}: {
  transaction: Transaction | null;
  onClose: () => void;
  onUpdated: (txn: Transaction) => void;
}) {
  const toast = useToast();
  const [status, setStatus] = useState<"" | "success" | "failed">("");
  const [receipt, setReceipt] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  if (!transaction) return null;

  const reconcile = async () => {
    setSaving(true);
    try {
      const result = await api.post<{ transaction: Transaction; message: string }>(
        `/payments/transactions/${transaction.id}/reconcile/`,
        {
          status: status || undefined,
          mpesa_receipt_number: receipt || undefined,
          note: note || undefined,
        }
      );
      toast.success(result.message);
      onUpdated(result.transaction);
      setStatus("");
      setReceipt("");
      setNote("");
    } catch (err) {
      toast.error("Could not reconcile", err instanceof ApiError ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const fields: Array<{ label: string; value: string }> = [
    { label: "Application", value: transaction.application_name },
    { label: "Environment", value: transaction.environment },
    { label: "Type", value: transaction.transaction_type },
    { label: "Status", value: transaction.status },
    { label: "Amount", value: formatCurrency(transaction.amount) },
    { label: "Phone", value: transaction.phone_number || "—" },
    { label: "Account reference", value: transaction.account_reference || "—" },
    { label: "M-Pesa receipt", value: transaction.mpesa_receipt_number || "—" },
    { label: "Result code", value: transaction.result_code || "—" },
    { label: "Result description", value: transaction.result_desc || "—" },
    { label: "Checkout request ID", value: transaction.checkout_request_id || "—" },
    { label: "Conversation ID", value: transaction.conversation_id || "—" },
    { label: "Created", value: formatDateTime(transaction.created_at) },
    { label: "Updated", value: formatDateTime(transaction.updated_at) },
  ];

  return (
    <SlideOver
      open={!!transaction}
      onClose={onClose}
      title={`${formatCurrency(transaction.amount)} · ${transaction.application_name}`}
      description={`${transaction.transaction_type.replace("_", " ")} · ${transaction.environment}`}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={transaction.status} />
          <TypeBadge type={transaction.transaction_type} />
          <EnvBadge environment={transaction.environment} />
          {transaction.is_reconciled ? (
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
              Reconciled
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          {fields.map((field) => (
            <div key={field.label} className={field.value.length > 24 ? "col-span-2" : ""}>
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                {field.label}
              </p>
              <p className="mt-0.5 break-words text-sm text-slate-800">{field.value}</p>
            </div>
          ))}
        </div>

        {!transaction.is_reconciled ? (
          <div className="rounded-lg border border-slate-200 p-4">
            <p className="text-sm font-semibold text-slate-900">Reconcile transaction</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Manually confirm the outcome and attach the M-Pesa receipt for finance.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Final status">
                <Select value={status} onChange={(e) => setStatus(e.target.value as "" | "success" | "failed")}>
                  <option value="">Keep current</option>
                  <option value="success">Success</option>
                  <option value="failed">Failed</option>
                </Select>
              </Field>
              <Field label="M-Pesa receipt">
                <Input
                  value={receipt}
                  onChange={(e) => setReceipt(e.target.value)}
                  placeholder={transaction.mpesa_receipt_number || "e.g. NLJ7RT61SV"}
                />
              </Field>
            </div>
            <Field label="Note" className="mt-3">
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reason / reference"
              />
            </Field>
            <div className="mt-3">
              <Button size="sm" loading={saving} onClick={reconcile}>
                Mark reconciled
              </Button>
            </div>
          </div>
        ) : null}

        <div className="space-y-3">
          {transaction.checkout_request_id ? (
            <div>
              <p className="mb-1.5 text-xs font-medium text-slate-500">Checkout request ID</p>
              <CopyValue value={transaction.checkout_request_id} />
            </div>
          ) : null}
          <CodeBlock
            title="Request payload"
            code={JSON.stringify(transaction.request_payload || {}, null, 2)}
          />
          <CodeBlock
            title="Response payload"
            code={JSON.stringify(transaction.response_payload || {}, null, 2)}
          />
          {Object.keys(transaction.callback_payload || {}).length > 0 ? (
            <CodeBlock
              title="Callback payload"
              code={JSON.stringify(transaction.callback_payload, null, 2)}
            />
          ) : null}
        </div>

        {transaction.id ? (
          <p className="text-[11px] text-slate-400">ID: {transaction.id}</p>
        ) : null}
      </div>
    </SlideOver>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <Spinner />
        </div>
      }
    >
      <TransactionsContent />
    </Suspense>
  );
}
