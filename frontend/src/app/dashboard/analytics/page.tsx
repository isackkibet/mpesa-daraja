"use client";

import { BarChart3, Banknote, Download, Percent, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingBlock } from "@/components/ui/spinner";
import { StatCard } from "@/components/ui/stat-card";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { downloadCsv, queryString, swrFetcher } from "@/lib/api";
import { formatCurrency, formatNumber, typeLabels } from "@/lib/format";
import { useApplications } from "@/lib/hooks";
import { useToast } from "@/lib/toast";
import type { AnalyticsSummary, TimeSeriesPoint, TypeBreakdown } from "@/lib/types";

const barColors = ["#059669", "#0284c7", "#7c3aed", "#64748b"];

function shortDate(value: string) {
  return new Date(value).toLocaleDateString("en-KE", { month: "short", day: "numeric" });
}

export default function AnalyticsPage() {
  const toast = useToast();
  const { applications } = useApplications();
  const [days, setDays] = useState("30");
  const [appId, setAppId] = useState("");

  const query = useMemo(
    () => queryString({ days, application: appId || undefined }),
    [days, appId]
  );

  const { data: summary, error } = useSWR<AnalyticsSummary>(
    `/analytics/summary/${query}`,
    swrFetcher
  );
  const { data: series } = useSWR<TimeSeriesPoint[]>(
    `/analytics/timeseries/${query}`,
    swrFetcher
  );
  const { data: byType } = useSWR<TypeBreakdown[]>(
    `/analytics/by-type/${query}`,
    swrFetcher
  );

  const chartData = series || [];
  const typeData = (byType || []).map((row) => ({
    ...row,
    label: typeLabels[row.type] || row.type,
  }));

  const exportCsv = async () => {
    try {
      await downloadCsv(
        `/analytics/export/${queryString({ days, application: appId || undefined })}`,
        "transactions.csv"
      );
      toast.success("Export started");
    } catch {
      toast.error("Export failed");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Understand volume, success rates and transaction mix across your integration."
      >
        <Select className="w-40" value={days} onChange={(e) => setDays(e.target.value)}>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
          <option value="365">Last 365 days</option>
        </Select>
        <Select
          className="w-52"
          value={appId}
          onChange={(e) => setAppId(e.target.value)}
        >
          <option value="">All applications</option>
          {applications.map((app) => (
            <option key={app.id} value={app.id}>
              {app.name}
            </option>
          ))}
        </Select>
        <Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
          Export
        </Button>
      </PageHeader>

      {error ? (
        <Alert variant="error" title="Could not load analytics">
          Check that the backend API is running.
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Successful volume"
          value={formatCurrency(summary?.total_volume ?? "0")}
          icon={Banknote}
          tone="brand"
        />
        <StatCard
          label="Total transactions"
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
          label="Gross amount"
          value={formatCurrency(summary?.gross_amount ?? "0")}
          icon={BarChart3}
          tone="amber"
          hint={`${formatNumber(summary?.reconciled_count ?? 0)} reconciled`}
        />
      </div>

      <Card>
        <CardHeader
          title="Transaction activity"
          subtitle="Daily request counts vs successful payments"
        />
        <CardContent>
          {chartData.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No data for this period"
              description="Adjust the date range or send a payment to populate analytics."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="aCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#cbd5e1" stopOpacity={0.55} />
                      <stop offset="100%" stopColor="#cbd5e1" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="aSuccess" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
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
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    labelFormatter={shortDate}
                    contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="Total"
                    stroke="#94a3b8"
                    strokeWidth={1.5}
                    fill="url(#aCount)"
                  />
                  <Area
                    type="monotone"
                    dataKey="successful"
                    name="Successful"
                    stroke="#059669"
                    strokeWidth={2}
                    fill="url(#aSuccess)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Transactions by type" subtitle="Request count per payment type" />
          <CardContent>
            {typeData.length === 0 ? (
              <EmptyState icon={BarChart3} title="No type data" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={typeData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#64748b" }}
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
                      contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                    />
                    <Bar dataKey="count" name="Transactions" radius={[4, 4, 0, 0]}>
                      {typeData.map((entry, index) => (
                        <Cell key={entry.type} fill={barColors[index % barColors.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Breakdown" subtitle="Success and volume by type" />
          {typeData.length === 0 ? (
            <LoadingBlock label="Loading breakdown…" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Type</Th>
                  <Th>Count</Th>
                  <Th>Successful</Th>
                  <Th>Failed</Th>
                  <Th>Volume</Th>
                </tr>
              </thead>
              <tbody>
                {typeData.map((row) => (
                  <Tr key={row.type}>
                    <Td className="font-medium text-slate-800">{row.label}</Td>
                    <Td>{formatNumber(row.count)}</Td>
                    <Td className="text-brand-700">{formatNumber(row.successful)}</Td>
                    <Td className="text-red-600">{formatNumber(row.failed)}</Td>
                    <Td className="font-medium text-slate-800">{formatCurrency(row.volume)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}
