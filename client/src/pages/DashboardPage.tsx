/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Calendar,
  CheckCircle2,
  MessageSquare,
  Plus,
  Sparkles,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { toast } from "sonner";
import { formatDateOnlyInTz, formatTimeInTz } from "../../../shared/constants";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch, ApiError } from "../lib/api";
import BookingDialog from "../components/shared/BookingDialog";
import {
  ChannelBadge,
  EmptyState,
  ErrorState,
  KpiTile,
  PageHeader,
  StatusPill,
  TableSkeleton,
} from "../components/shared/Primitives";
import { Button } from "@/components/ui/button";

interface DashboardResponse {
  kpis: {
    todayAppointments: number;
    bookedByAiThisWeek: number;
    afterHoursSavesThisWeek: number;
    needsHumanNow: number;
    noShowRate30d: number;
  };
  todayTimeline: Array<{
    id: string;
    startsAt: string;
    endsAt: string;
    status: string;
    source: string;
    customerId: string;
    customerName: string;
    serviceName: string;
    staffName: string;
  }>;
  needsAttention: {
    conversations: Array<{
      id: string;
      channel: string;
      customerName: string;
      lastMessagePreview: string | null;
    }>;
    missedCalls: any[];
    skippedReminders: any[];
  };
  bookingsChart30d: Array<{ date: string; ai: number; staff: number }>;
  recentAiActivity: Array<{
    id: string;
    action: string;
    targetType: string;
    createdAt: string;
  }>;
}

export default function DashboardPage() {
  const { user, activeOrg, activeMembership, terminology } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [bookOpen, setBookOpen] = useState(false);

  const { data, isLoading, error, refetch } = useQuery<DashboardResponse>({
    queryKey: ["dashboard", activeOrg?.id],
    queryFn: () => apiFetch<DashboardResponse>("/api/v1/dashboard"),
    enabled: Boolean(activeOrg),
    refetchInterval: 30_000,
  });

  const handleQuickStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/api/v1/appointments/${id}`, {
        method: "PATCH",
        json: { status },
      });
      toast.success(`Marked as ${status.replace("_", " ")}.`);
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      await qc.invalidateQueries({ queryKey: ["appointments"] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not update appointment.");
    }
  };

  const todayLabel = formatDateOnlyInTz(new Date(), activeOrg?.timezone);
  const firstName = user?.fullName.split(" ")[0] || "there";
  const last14Days = (data?.bookingsChart30d || []).slice(-14);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title={`Good day, ${firstName}`}
        description={`${activeOrg?.name || ""} · ${todayLabel}`}
        action={
          <>
            {activeOrg && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(`/chat/${activeOrg.slug}`, "_blank")}
              >
                <Sparkles className="w-4 h-4 mr-1.5" /> Public chat
              </Button>
            )}
            <Button size="sm" onClick={() => setBookOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Book {terminology.bookingSingular.toLowerCase()}
            </Button>
          </>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : error || !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiTile
              label={`Today's ${terminology.bookingPlural.toLowerCase()}`}
              value={data.kpis.todayAppointments}
              delta={activeMembership?.role === "practitioner" ? "Your schedule" : "All staff"}
            />
            <KpiTile
              label="Needs human attention"
              value={data.kpis.needsHumanNow}
              delta={data.kpis.needsHumanNow > 0 ? "Action required" : "Queue clear"}
              highlight={data.kpis.needsHumanNow > 0 ? "attention" : undefined}
            />
            <KpiTile
              label="Booked by AI (7d)"
              value={data.kpis.bookedByAiThisWeek}
              delta={`${data.kpis.afterHoursSavesThisWeek} after hours`}
              highlight="primary"
            />
            <KpiTile
              label="No-show rate (30d)"
              value={`${data.kpis.noShowRate30d}%`}
              delta="Automated reminders active"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold">Today's schedule</h2>
                    <p className="text-xs text-[var(--ink-2)]">
                      Quick check-in and completion actions
                    </p>
                  </div>
                  <Link
                    to="/app/appointments"
                    className="text-xs font-medium text-[var(--primary)] hover:underline inline-flex items-center gap-1"
                  >
                    Open calendar <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {!data.todayTimeline.length ? (
                  <div className="p-6">
                    <EmptyState
                      icon={<Calendar className="w-5 h-5" />}
                      title={`No ${terminology.bookingPlural.toLowerCase()} left today`}
                      description="New bookings from your AI receptionist or front desk will appear here immediately."
                      action={
                        <Button size="sm" onClick={() => setBookOpen(true)}>
                          Book {terminology.bookingSingular.toLowerCase()}
                        </Button>
                      }
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {data.todayTimeline.map((appt) => (
                      <div
                        key={appt.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--surface-2)]/50"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="text-sm font-semibold tabular-nums text-[var(--primary)] w-16 shrink-0 pt-0.5">
                            {formatTimeInTz(appt.startsAt, activeOrg?.timezone)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Link
                                to={`/app/customers/${appt.customerId}`}
                                className="font-medium text-sm hover:underline truncate"
                              >
                                {appt.customerName}
                              </Link>
                              <StatusPill status={appt.status} />
                              {appt.source.startsWith("ai_") && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--primary)] font-medium">
                                  <Bot className="w-3 h-3" /> AI booked
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[var(--ink-2)] mt-0.5">
                              {appt.serviceName} · {appt.staffName}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {appt.status === "booked" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                              onClick={() => void handleQuickStatus(appt.id, "confirmed")}
                            >
                              Confirm
                            </Button>
                          )}
                          {(appt.status === "booked" || appt.status === "confirmed") && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                              onClick={() => void handleQuickStatus(appt.id, "checked_in")}
                            >
                              Check in
                            </Button>
                          )}
                          {appt.status === "checked_in" && (
                            <Button
                              size="sm"
                              className="h-8 text-xs"
                              onClick={() => void handleQuickStatus(appt.id, "completed")}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Complete
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-semibold">Bookings over the last 14 days</h2>
                    <p className="text-xs text-[var(--ink-2)]">
                      AI receptionist bookings compared with front desk bookings
                    </p>
                  </div>
                  <Link
                    to="/app/analytics"
                    className="text-xs font-medium text-[var(--primary)] hover:underline"
                  >
                    Full analytics →
                  </Link>
                </div>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={last14Days}>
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
              </section>
            </div>

            <div className="space-y-6">
              <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[var(--attention)]" />
                    <h2 className="text-base font-semibold">Needs human attention</h2>
                  </div>
                  <Link
                    to="/app/inbox"
                    className="text-xs font-medium text-[var(--primary)] hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {!data.needsAttention.conversations.length ? (
                  <div className="p-5 text-sm text-[var(--ink-2)]">
                    No conversations waiting for staff right now.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {data.needsAttention.conversations.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(`/app/inbox/${item.id}`)}
                        className="w-full text-left px-5 py-3.5 hover:bg-[var(--surface-2)]/60 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-sm truncate">
                            {item.customerName || "Visitor"}
                          </span>
                          <ChannelBadge channel={item.channel} />
                        </div>
                        <p className="text-xs text-[var(--ink-2)] mt-1 line-clamp-2">
                          {item.lastMessagePreview || "Handed off to front desk"}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-[var(--primary)]" />
                    <h2 className="text-base font-semibold">Recent AI activity</h2>
                  </div>
                  <Link
                    to="/app/receptionist"
                    className="text-xs font-medium text-[var(--primary)] hover:underline"
                  >
                    Test AI
                  </Link>
                </div>
                {!data.recentAiActivity.length ? (
                  <div className="p-5 text-sm text-[var(--ink-2)]">
                    AI actions will appear here as customers chat or call.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {data.recentAiActivity.slice(0, 6).map((act) => (
                      <div key={act.id} className="px-5 py-3 text-xs">
                        <div className="font-medium text-[var(--ink)]">
                          {act.action.replace(/\./g, " · ")}
                        </div>
                        <div className="text-[var(--ink-2)] mt-0.5">
                          {formatTimeInTz(act.createdAt, activeOrg?.timezone)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)] p-4 text-xs text-[var(--ink-2)] space-y-2">
                <div className="font-semibold text-[var(--ink)] flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[var(--primary)]" />
                  Try the live customer experience
                </div>
                <p>
                  Open your public booking chat in English, ಕನ್ನಡ, or हिंदी and watch the booking
                  land directly on this calendar.
                </p>
                {activeOrg && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full bg-[var(--surface)]"
                    onClick={() => window.open(`/chat/${activeOrg.slug}`, "_blank")}
                  >
                    Open /chat/{activeOrg.slug}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <BookingDialog open={bookOpen} onOpenChange={setBookOpen} />
    </div>
  );
}
