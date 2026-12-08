/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Clock, Loader2, Play } from "lucide-react";
import { toast } from "sonner";
import { formatDateTimeInTz } from "../../../shared/constants";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch } from "../lib/api";
import {
  ChannelBadge,
  EmptyState,
  ErrorState,
  PageHeader,
  StatusPill,
  TableSkeleton,
} from "../components/shared/Primitives";
import { Button } from "@/components/ui/button";

export function RemindersPage() {
  const { activeOrg } = useAuth();
  const qc = useQueryClient();
  const [running, setRunning] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["reminders", activeOrg?.id],
    queryFn: async () => {
      const [rules, log] = await Promise.all([
        apiFetch<{ data: any[] }>("/api/v1/reminders/rules"),
        apiFetch<{ data: any[] }>("/api/v1/reminders/log"),
      ]);
      return { rules: rules.data, log: log.data };
    },
    enabled: Boolean(activeOrg),
  });

  const toggleRule = async (rule: any) => {
    await apiFetch(`/api/v1/reminders/rules/${rule.id}`, {
      method: "PATCH",
      json: { isEnabled: !rule.isEnabled },
    });
    toast.success(`Reminder rule ${rule.isEnabled ? "paused" : "enabled"}.`);
    await qc.invalidateQueries({ queryKey: ["reminders"] });
  };

  const handleRunNow = async () => {
    setRunning(true);
    try {
      const res = await apiFetch<{ processed: number; sent: number; skipped: number }>(
        "/api/v1/reminders/run-now",
        { method: "POST" }
      );
      toast.success(
        `Reminder check finished: ${res.sent} sent, ${res.skipped} skipped (${res.processed} checked).`
      );
      await qc.invalidateQueries({ queryKey: ["reminders"] });
    } catch {
      toast.error("Could not run reminder check.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <PageHeader
        title="Reminders"
        description="Automated 24-hour and 2-hour reminders with quiet-hours protection (21:30–08:00 IST)."
        action={
          <Button size="sm" onClick={handleRunNow} disabled={running}>
            {running ? (
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
            ) : (
              <Play className="w-4 h-4 mr-1.5" />
            )}
            Run reminder check now
          </Button>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : error || !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <>
          <section className="grid md:grid-cols-2 gap-4">
            {data.rules.map((r) => (
              <div
                key={r.id}
                className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{r.name}</div>
                    <div className="text-xs text-[var(--ink-2)] mt-0.5">
                      {Math.abs(r.offsetMinutes) >= 60
                        ? `${Math.round(Math.abs(r.offsetMinutes) / 60)} hours before appointment`
                        : `${Math.abs(r.offsetMinutes)} minutes before`}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={r.isEnabled ? "default" : "outline"}
                    onClick={() => void toggleRule(r)}
                  >
                    {r.isEnabled ? "Enabled" : "Paused"}
                  </Button>
                </div>
                <div className="text-xs bg-[var(--surface-2)] rounded-[8px] p-3 text-[var(--ink-2)] space-y-1.5">
                  <div>
                    <strong className="text-[var(--ink)]">EN:</strong> {r.templateEn}
                  </div>
                  {r.templateKn && (
                    <div>
                      <strong className="text-[var(--ink)]">KN:</strong> {r.templateKn}
                    </div>
                  )}
                  {r.templateHi && (
                    <div>
                      <strong className="text-[var(--ink)]">HI:</strong> {r.templateHi}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </section>

          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border)] font-semibold text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--primary)]" /> Delivery log ({data.log.length})
            </div>
            {!data.log.length ? (
              <div className="p-6">
                <EmptyState
                  title="No reminders logged yet"
                  description="Reminders are scheduled automatically when appointments are booked."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-left text-xs text-[var(--ink-2)]">
                      <th className="px-4 py-3 font-medium">Scheduled for</th>
                      <th className="px-4 py-3 font-medium">Recipient</th>
                      <th className="px-4 py-3 font-medium">Channel</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.log.slice(0, 40).map((row) => (
                      <tr key={row.id}>
                        <td className="px-4 py-2.5 text-xs tabular-nums whitespace-nowrap">
                          {formatDateTimeInTz(row.scheduledFor, activeOrg?.timezone)}
                        </td>
                        <td className="px-4 py-2.5 font-medium">{row.customerName || "Customer"}</td>
                        <td className="px-4 py-2.5">
                          <ChannelBadge channel={row.channel} />
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusPill status={row.status} />
                        </td>
                        <td className="px-4 py-2.5 text-xs text-[var(--ink-2)] max-w-xs truncate">
                          {row.skipReason || row.renderedBody}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export function ActivityLogPage() {
  const { activeOrg } = useAuth();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["activity", activeOrg?.id],
    queryFn: () => apiFetch<{ data: any[] }>("/api/v1/activity"),
    enabled: Boolean(activeOrg),
  });

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <PageHeader
        title="Activity log"
        description="Audit trail of bookings, status changes, AI actions, and workspace updates."
      />
      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : error ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : !data?.data.length ? (
        <EmptyState
          icon={<Activity className="w-5 h-5" />}
          title="No activity yet"
          description="Workspace actions will appear here automatically."
        />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
          {data.data.map((a) => (
            <div key={a.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <span className="font-medium">{a.action.replace(/\./g, " · ")}</span>
                <span className="text-xs text-[var(--ink-2)] ml-2">
                  ({a.entityType}
                  {a.actorName ? ` by ${a.actorName}` : ""})
                </span>
              </div>
              <span className="text-xs text-[var(--ink-2)] tabular-nums">
                {formatDateTimeInTz(a.createdAt, activeOrg?.timezone)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
