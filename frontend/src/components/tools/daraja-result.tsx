import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { EnvBadge, StatusBadge, TypeBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { CodeBlock } from "@/components/ui/code-block";
import { formatCurrency } from "@/lib/format";
import type { DarajaResponse } from "@/lib/types";

export function DarajaResult({
  response,
  extra,
}: {
  response: DarajaResponse | null;
  extra?: ReactNode;
}) {
  if (!response) return null;

  return (
    <div className="space-y-3">
      <Alert
        variant={response.success ? "success" : "error"}
        title={response.success ? "Request accepted by Daraja" : "Request failed"}
      >
        {response.message}
      </Alert>

      {response.transaction ? (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={response.transaction.status} />
            <TypeBadge type={response.transaction.transaction_type} />
            <EnvBadge environment={response.transaction.environment} />
            <span className="ml-auto text-sm font-semibold text-slate-900">
              {formatCurrency(response.transaction.amount)}
            </span>
          </div>
          <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
            <div>
              <p className="text-slate-400">Receipt</p>
              <p className="font-mono text-slate-700">
                {response.transaction.mpesa_receipt_number || "Awaiting callback"}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Checkout request</p>
              <p className="truncate font-mono text-slate-700">
                {response.transaction.checkout_request_id || "—"}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Phone</p>
              <p className="text-slate-700">{response.transaction.phone_number}</p>
            </div>
            <div>
              <p className="text-slate-400">Result</p>
              <p className="text-slate-700">
                {response.transaction.result_code || "—"}{" "}
                {response.transaction.result_desc || ""}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {extra}

      {response.daraja ? (
        <CodeBlock
          title={`Daraja response · HTTP ${response.daraja.status_code} · ${response.daraja.duration_ms}ms`}
          code={JSON.stringify(
            {
              url: response.daraja.url,
              method: response.daraja.method,
              ok: response.daraja.ok,
              status_code: response.daraja.status_code,
              data: response.daraja.data,
              error: response.daraja.error,
            },
            null,
            2
          )}
        />
      ) : null}

      {response.callback_urls ? (
        <CodeBlock
          title="Registered callback URLs"
          code={JSON.stringify(response.callback_urls, null, 2)}
        />
      ) : null}
    </div>
  );
}

export function ResultPlaceholder({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-6 py-10 text-center">
      <ArrowRight className="h-6 w-6 text-slate-300" />
      <p className="mt-2 max-w-xs text-sm text-slate-500">{text}</p>
    </div>
  );
}
