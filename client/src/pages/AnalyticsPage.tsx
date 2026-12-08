/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { formatINR } from "../../../shared/constants";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch } from "../lib/api";
import {
  ChartCard,
  ErrorState,
  KpiTile,
  PageHeader,
  TableSkeleton,
} from "../components/shared/Primitives";

const PIE_COLORS = ["#0E6B61", "#E89A1D", "#2457C5", "#1F7A45"];

export default function AnalyticsPage() {
  const { activeOrg, can } = useAuth();
  const [days, setDays] = useState(30);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["analytics", activeOrg?.id, days],
    queryFn: () =>
      apiFetch<{
        kpis: {
          current: {
            aiSharePct: number;
            bookingsByAi: number;
            afterHoursBookings: number;
            estimatedRevenueByAi: number | null;
            callsAnswered: number;
            missedCalls: number;
            noShowRate: number;
            totalBookings: number;
          };
        };
        bookingsOverTime: Array<{ date: string; ai: number; staff: number }>;
        byChannel: Array<{ channel: string; count: number }>;
        topServices: Array<{ name: string; bookings: number; revenue: number | null }>;
      }>(`/api/v1/analytics?days=${days}`),
    enabled: Boolean(activeOrg),
  });

  const cur = data?.kpis?.current;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Analytics"
        description="Track bookings, AI resolution share, channels, and no-show trends."
        action={
          <div className="inline-flex rounded-[8px] border border-[var(--border)] p-0.5 bg-[var(--surface-2)]">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1 rounded-[6px] text-xs font-medium ${
                  days === d ? "bg-[var(--surface)] text-[var(--ink)]" : "text-[var(--ink-2)]"
                }`}
              >
                {d} days
              </button>
            ))}
          </div>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : error || !data || !cur ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiTile label={`Total bookings (${days}d)`} value={cur.totalBookings} />
            <KpiTile
              label="Booked by AI"
              value={cur.bookingsByAi}
              delta={`${cur.afterHoursBookings} after hours`}
              highlight="primary"
            />
            <KpiTile
              label="AI resolution share"
              value={`${cur.aiSharePct}%`}
              delta={`${cur.callsAnswered} calls answered`}
            />
            {can("view_revenue") && cur.estimatedRevenueByAi !== null ? (
              <KpiTile
                label="Est. AI booked value"
                value={formatINR(cur.estimatedRevenueByAi)}
                delta={`No-show ${cur.noShowRate}%`}
              />
            ) : (
              <KpiTile label="No-show rate" value={`${cur.noShowRate}%`} />
            )}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <ChartCard
              title="Bookings over time"
              subtitle="AI receptionist vs front desk bookings"
              tableHeaders={["Date", "AI booked", "Front desk"]}
              tableRows={data.bookingsOverTime.map((r) => [r.date, r.ai, r.staff])}
            >
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.bookingsOverTime}>
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="var(--ink-2)" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--ink-2)" />
                    <Tooltip
                      contentStyle={{
                        background: "var(--surface)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="ai" name="AI receptionist" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="staff" name="Front desk" fill="var(--attention)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              title="Enquiries by channel"
              subtitle="WhatsApp, web chat, phone calls, and Instagram"
              tableHeaders={["Channel", "Volume"]}
              tableRows={data.byChannel.map((r) => [r.channel, r.count])}
            >
              <div className="h-64 w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.byChannel}
                      dataKey="count"
                      nameKey="channel"
                      cx="50%"
                      cy="50%"
                      outerRadius={84}
                      label={({ channel, count }) => `${channel} (${count})`}
                    >
                      {data.byChannel.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border)] font-semibold text-sm">
              Top services ({days} days)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-left text-xs text-[var(--ink-2)]">
                    <th className="px-4 py-3 font-medium">Service</th>
                    <th className="px-4 py-3 font-medium text-right">Bookings</th>
                    {can("view_revenue") && (
                      <th className="px-4 py-3 font-medium text-right">Est. value</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {data.topServices.map((s) => (
                    <tr key={s.name}>
                      <td className="px-4 py-3 font-medium">{s.name}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{s.bookings}</td>
                      {can("view_revenue") && (
                        <td className="px-4 py-3 text-right tabular-nums">
                          {s.revenue !== null ? formatINR(s.revenue) : "—"}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
