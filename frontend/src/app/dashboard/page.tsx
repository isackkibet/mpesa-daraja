"use client";

import {
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Clock,
  Percent,
  Plus,
  Send,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import useSWR from "swr";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Alert } from "@/components/ui/alert";
import { EnvBadge, StatusBadge, TypeBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty";
import { LoadingBlock } from "@/components/ui/spinner";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { swrFetcher } from "@/lib/api";
import { formatCurrency, formatDateTime, formatNumber, relativeTime } from "@/lib/format";
import { useApplications } from "@/lib/hooks";
import type {
  AnalyticsSummary,
  Paginated,
  TimeSeriesPoint,
  Transaction,
} from "@/lib/types";

function shortDate(value: string) {
  return new Date(value).toLocaleDateString("en-KE", { month: "short", day: "numeric" });
}

export default function DashboardOverviewPage() {
  const { applications, isLoading: appsLoading } = useApplications();
  const { data: summary, error: summaryError } = useSWR<AnalyticsSummary>(
    "/analytics/summary/?days=30",
    swrFetcher
  );
  const { data: series } = useSWR<TimeSeriesPoint[]>(
    "/analytics/timeseries/?days=30",
    swrFetcher
  );
  const { data: recent } = useSWR<Paginated<Transaction>>(
    "/payments/transactions/?page_size=6",
    swrFetcher
  );

  const chartData = (series || []).slice(-14);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="A live view of your M-Pesa integration over the last 30 days."
      >
        <Link href="/dashboard/tools/stk">
          <Button variant="outline" icon={<Send className="h-4 w-4" />}>
            New STK Push
          </Button>
        </Link>
        <Link href="/dashboard/applications">
          <Button icon={<Plus className="h-4 w-4" />}>New application</Button>
        </Link>
      </PageHeader>

      {summaryError ? (
        <Alert variant="error" title="Could not load analytics">
          Make sure the backend API is running and reachable.
        </Alert>
      ) : null}

      {applications.length === 0 && !appsLoading ? (
        <Alert variant="info" title="Welcome to the toolkit">
          Create your first application to add Daraja credentials, test STK Push and start
          receiving callbacks.{" "}
          <Link href="/dashboard/applications" className="font-semibold underline">
            Get started
          </Link>
          .
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Successful volume"
          value={formatCurrency(summary?.total_volume ?? "0")}
          icon={Banknote}
          tone="brand"
          hint="Last 30 days"
        />
        <StatCard
          label="Transactions"
          value={formatNumber(summary?.total_transactions ?? 0)}
          icon={Wallet}
          tone="sky"
          hint={`${formatNumber(summary?.successful_transactions ?? 0)} successful`}
        />
        <StatCard
          label="Success rate"
          value={`${summary?.success_rate ?? 0}%`}
          icon={Percent}
          tone="indigo"
          hint={`${formatNumber(summary?.failed_transactions ?? 0)} failed`}
        />
        <StatCard
          label="Pending"
          value={formatNumber(summary?.pending_transactions ?? 0)}
          icon={Clock}
          tone="amber"
          hint={`${formatNumber(summary?.reconciled_count ?? 0)} reconciled`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Transaction activity"
            subtitle="Daily volume across all applications"
            action={
              <Link
                href="/dashboard/analytics"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"
              >
                View analytics
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <CardContent>
            {chartData.length === 0 ? (
              <EmptyState
                icon={ArrowUpRight}
                title="No activity yet"
                description="Once you send your first payment, your daily transaction trend will appear here."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="countFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#cbd5e1" stopOpacity={0.6} />
                        <stop offset="100%" stopColor="#cbd5e1" stopOpacity={0.05} />
                      </linearGradient>
                      <linearGradient id="successFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={shortDate}
                      tick={{ fontSize: 11, fill: "#94a3b8" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#94a3b8" }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      labelFormatter={shortDate}
                      contentStyle={{
                        borderRadius: 8,
                        border: "1px solid #e2e8f0",
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="count"
                      name="Total"
                      stroke="#94a3b8"
                      strokeWidth={1.5}
                      fill="url(#countFill)"
                    />
                    <Area
                      type="monotone"
                      dataKey="successful"
                      name="Successful"
                      stroke="#059669"
                      strokeWidth={2}
                      fill="url(#successFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Applications"
            subtitle={`${formatNumber(summary?.applications ?? applications.length)} connected`}
            action={
              <Link
                href="/dashboard/applications"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"
              >
                Manage
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <CardContent className="space-y-3">
            {appsLoading ? (
              <LoadingBlock label="Loading applications…" />
            ) : applications.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No applications"
                description="Create an application to connect your Daraja credentials."
                action={
                  <Link href="/dashboard/applications">
                    <Button size="sm" icon={<Plus className="h-4 w-4" />}>
                      New application
                    </Button>
                  </Link>
                }
              />
            ) : (
              applications.slice(0, 4).map((app) => {
                const configured =
                  app.environments.sandbox.is_configured ||
                  app.environments.production.is_configured;
                return (
                  <Link
                    key={app.id}
                    href={`/dashboard/applications/${app.id}`}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-xs font-semibold text-white">
                        {app.name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800">{app.name}</p>
                        <p className="text-[11px] text-slate-500">Short code {app.short_code}</p>
                      </div>
                    </div>
                    <span
                      className={
                        configured
                          ? "inline-flex items-center gap-1 text-[11px] font-medium text-brand-700"
                          : "inline-flex items-center gap-1 text-[11px] font-medium text-amber-600"
                      }
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {configured ? "Ready" : "Setup"}
                    </span>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Recent transactions"
          subtitle="Latest activity across all environments"
          action={
            <Link
              href="/dashboard/payments"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        {!recent ? (
          <LoadingBlock label="Loading transactions…" />
        ) : recent.results.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No transactions yet"
            description="Send an STK Push or B2C payout to see it appear here."
            action={
              <Link href="/dashboard/tools/stk">
                <Button size="sm" icon={<Send className="h-4 w-4" />}>
                  Send STK Push
                </Button>
              </Link>
            }
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Type</Th>
                <Th>Application</Th>
                <Th>Amount</Th>
                <Th>Phone</Th>
                <Th>Status</Th>
                <Th>Env</Th>
                <Th>When</Th>
              </tr>
            </thead>
            <tbody>
              {recent.results.map((txn) => (
                <Tr key={txn.id}>
                  <Td>
                    <TypeBadge type={txn.transaction_type} />
                  </Td>
                  <Td className="font-medium text-slate-800">{txn.application_name}</Td>
                  <Td className="font-medium text-slate-800">{formatCurrency(txn.amount)}</Td>
                  <Td>{txn.phone_number}</Td>
                  <Td>
                    <StatusBadge status={txn.status} />
                  </Td>
                  <Td>
                    <EnvBadge environment={txn.environment} />
                  </Td>
                  <Td title={formatDateTime(txn.created_at)}>{relativeTime(txn.created_at)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
