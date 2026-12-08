/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  List,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatDateInTz,
  formatDateTimeInTz,
  formatINR,
  formatTimeInTz,
} from "../../../shared/constants";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch, ApiError } from "../lib/api";
import BookingDialog from "../components/shared/BookingDialog";
import {
  ChannelBadge,
  EmptyState,
  ErrorState,
  PageHeader,
  StatusPill,
  TableSkeleton,
} from "../components/shared/Primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

interface AppointmentRow {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  source: string;
  priceInr: number;
  notes: string | null;
  cancelReason: string | null;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceId: string;
  serviceName: string;
  staffId: string;
  staffName: string;
}

function addDays(d: Date, days: number) {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function startOfWeek(d: Date) {
  const copy = new Date(d);
  const day = copy.getDay();
  const diff = (day + 6) % 7; // Monday start
  copy.setDate(copy.getDate() - diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export default function AppointmentsPage() {
  const { activeOrg, terminology, can } = useAuth();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();

  const [view, setView] = useState<"week" | "day" | "list">("week");
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [statusFilter, setStatusFilter] = useState("all");
  const [staffFilter, setStaffFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [bookOpen, setBookOpen] = useState(params.get("book") === "1");
  const [selected, setSelected] = useState<AppointmentRow | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    if (params.get("book") === "1") {
      setBookOpen(true);
      params.delete("book");
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const { rangeStart, rangeEnd, weekDays } = useMemo(() => {
    if (view === "day") {
      const s = new Date(anchorDate);
      s.setHours(0, 0, 0, 0);
      const e = addDays(s, 1);
      return { rangeStart: s, rangeEnd: e, weekDays: [s] };
    }
    const s = startOfWeek(anchorDate);
    const e = addDays(s, view === "list" ? 30 : 7);
    const days = Array.from({ length: 7 }, (_, i) => addDays(s, i));
    return { rangeStart: s, rangeEnd: e, weekDays: days };
  }, [anchorDate, view]);

  const { data: staffData } = useQuery({
    queryKey: ["staff"],
    queryFn: () => apiFetch<{ data: Array<{ id: string; fullName: string }> }>("/api/v1/team/staff"),
  });

  const { data, isLoading, error, refetch } = useQuery<{ data: AppointmentRow[] }>({
    queryKey: [
      "appointments",
      activeOrg?.id,
      rangeStart.toISOString(),
      rangeEnd.toISOString(),
      statusFilter,
      staffFilter,
    ],
    queryFn: () => {
      const qs = new URLSearchParams({
        from: rangeStart.toISOString(),
        to: rangeEnd.toISOString(),
      });
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (staffFilter !== "all") qs.set("staffId", staffFilter);
      return apiFetch<{ data: AppointmentRow[] }>(`/api/v1/appointments?${qs.toString()}`);
    },
    enabled: Boolean(activeOrg),
  });

  const { data: rescheduleSlots } = useQuery({
    queryKey: ["reschedule-slots", selected?.id, rescheduleDate],
    queryFn: () =>
      apiFetch<{ data: Array<{ startsAt: string; staffId: string; staffName: string }> }>(
        `/api/v1/appointments/availability?serviceId=${selected?.serviceId}&date=${rescheduleDate}&staffId=${selected?.staffId}`
      ),
    enabled: Boolean(selected && rescheduleDate),
  });

  const filtered = useMemo(() => {
    const rows = data?.data || [];
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter(
      (r) =>
        r.customerName.toLowerCase().includes(q) ||
        r.serviceName.toLowerCase().includes(q) ||
        r.staffName.toLowerCase().includes(q)
    );
  }, [data, search]);

  const updateAppt = async (id: string, body: Record<string, unknown>, msg: string) => {
    try {
      await apiFetch(`/api/v1/appointments/${id}`, { method: "PATCH", json: body });
      toast.success(msg);
      await qc.invalidateQueries({ queryKey: ["appointments"] });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      setSelected(null);
      setRescheduleDate("");
      setCancelReason("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not update appointment.");
    }
  };

  const handleDropOnDay = async (e: React.DragEvent, targetDay: Date) => {
    e.preventDefault();
    const apptId = e.dataTransfer.getData("text/plain");
    const appt = filtered.find((a) => a.id === apptId);
    if (!appt) return;
    const orig = new Date(appt.startsAt);
    const moved = new Date(targetDay);
    moved.setHours(orig.getHours(), orig.getMinutes(), 0, 0);
    if (moved.getTime() === orig.getTime()) return;
    await updateAppt(
      appt.id,
      { startsAt: moved.toISOString() },
      `Rescheduled ${appt.customerName} to ${formatDateTimeInTz(moved, activeOrg?.timezone)}.`
    );
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <PageHeader
        title={terminology.bookingPlural}
        description="View your live schedule, drag appointments to another day to reschedule, or book new slots."
        action={
          <>
            {can("customers_delete_export") && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open("/api/v1/org/export/appointments.csv", "_blank")}
              >
                <Download className="w-4 h-4 mr-1.5" /> Export CSV
              </Button>
            )}
            <Button size="sm" onClick={() => setBookOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Book {terminology.bookingSingular.toLowerCase()}
            </Button>
          </>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAnchorDate(addDays(anchorDate, view === "day" ? -1 : -7))}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setAnchorDate(new Date())}>
            Today
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAnchorDate(addDays(anchorDate, view === "day" ? 1 : 7))}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
          <span className="text-sm font-semibold ml-1">
            {view === "day"
              ? formatDateInTz(anchorDate, activeOrg?.timezone)
              : `${formatDateInTz(weekDays[0], activeOrg?.timezone)} – ${formatDateInTz(
                  weekDays[weekDays.length - 1],
                  activeOrg?.timezone
                )}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Filter by name or service..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-48 text-sm"
          />
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="h-9 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm"
          >
            <option value="all">All {terminology.staffPlural.toLowerCase()}</option>
            {staffData?.data.map((st) => (
              <option key={st.id} value={st.id}>
                {st.fullName}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="booked">Booked</option>
            <option value="confirmed">Confirmed</option>
            <option value="checked_in">Checked in</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No-show</option>
          </select>

          <div className="inline-flex rounded-[8px] border border-[var(--border)] p-0.5 bg-[var(--surface-2)]">
            {(["week", "day", "list"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setView(m)}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-medium capitalize ${
                  view === m
                    ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                    : "text-[var(--ink-2)]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main calendar/list body */}
      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : error ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : view === "list" ? (
        !filtered.length ? (
          <EmptyState
            icon={<List className="w-5 h-5" />}
            title="No appointments in this range"
            description="Try expanding your filters or book a new appointment."
          />
        ) : (
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-left text-xs text-[var(--ink-2)]">
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">{terminology.customerSingular}</th>
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">{terminology.staffSingular}</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {can("view_revenue") && <th className="px-4 py-3 font-medium text-right">Fee</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => setSelected(a)}
                    className="hover:bg-[var(--surface-2)]/60 cursor-pointer"
                  >
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                      {formatDateTimeInTz(a.startsAt, activeOrg?.timezone)}
                    </td>
                    <td className="px-4 py-3 font-medium">{a.customerName}</td>
                    <td className="px-4 py-3">{a.serviceName}</td>
                    <td className="px-4 py-3 text-[var(--ink-2)]">{a.staffName}</td>
                    <td className="px-4 py-3">
                      <ChannelBadge channel={a.source} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={a.status} />
                    </td>
                    {can("view_revenue") && (
                      <td className="px-4 py-3 text-right tabular-nums">{formatINR(a.priceInr)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div
          className={`grid gap-3 ${
            view === "day" ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-7"
          }`}
        >
          {weekDays.map((day) => {
            const dayIso = day.toISOString().slice(0, 10);
            const dayAppts = filtered
              .filter((a) => new Date(a.startsAt).toISOString().slice(0, 10) === dayIso)
              .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

            const isToday = dayIso === new Date().toISOString().slice(0, 10);

            return (
              <div
                key={dayIso}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => void handleDropOnDay(e, day)}
                className={`rounded-[12px] border bg-[var(--surface)] min-h-[260px] flex flex-col ${
                  isToday ? "border-[var(--primary)]" : "border-[var(--border)]"
                }`}
              >
                <div
                  className={`px-3 py-2.5 border-b border-[var(--border)] flex items-center justify-between ${
                    isToday ? "bg-[var(--primary)]/8" : "bg-[var(--surface-2)]/50"
                  }`}
                >
                  <span className="text-xs font-semibold">
                    {day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                  </span>
                  <span className="text-[11px] text-[var(--ink-2)] tabular-nums">
                    {dayAppts.length}
                  </span>
                </div>
                <div className="p-2 space-y-2 flex-1">
                  {!dayAppts.length ? (
                    <div className="text-xs text-[var(--ink-2)]/70 text-center py-8">Open</div>
                  ) : (
                    dayAppts.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        draggable={a.status !== "cancelled" && a.status !== "completed"}
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", a.id)}
                        onClick={() => setSelected(a)}
                        className="w-full text-left p-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--primary)] transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-[var(--primary)] tabular-nums">
                            {formatTimeInTz(a.startsAt, activeOrg?.timezone)}
                          </span>
                          {a.source.startsWith("ai_") && (
                            <Bot className="w-3 h-3 text-[var(--primary)]" aria-label="AI booked" />
                          )}
                        </div>
                        <div className="text-xs font-semibold truncate">{a.customerName}</div>
                        <div className="text-[11px] text-[var(--ink-2)] truncate">
                          {a.serviceName}
                        </div>
                        <div className="pt-0.5">
                          <StatusPill status={a.status} />
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Appointment Detail Drawer */}
      <Sheet open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>{selected.serviceName}</SheetTitle>
              </SheetHeader>
              <div className="mt-5 space-y-5 text-sm">
                <div className="flex items-center justify-between">
                  <StatusPill status={selected.status} />
                  <ChannelBadge channel={selected.source} />
                </div>

                <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)]/50 p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)]">{terminology.customerSingular}</span>
                    <Link
                      to={`/app/customers/${selected.customerId}`}
                      className="font-medium text-[var(--primary)] hover:underline"
                    >
                      {selected.customerName}
                    </Link>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)]">Phone</span>
                    <span className="tabular-nums">{selected.customerPhone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)]">{terminology.staffSingular}</span>
                    <span>{selected.staffName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)]">When</span>
                    <span className="tabular-nums">
                      {formatDateTimeInTz(selected.startsAt, activeOrg?.timezone)}
                    </span>
                  </div>
                  {can("view_revenue") && (
                    <div className="flex justify-between">
                      <span className="text-[var(--ink-2)]">Fee estimate</span>
                      <span className="font-semibold tabular-nums">
                        {formatINR(selected.priceInr)}
                      </span>
                    </div>
                  )}
                </div>

                {selected.notes && (
                  <div>
                    <div className="text-xs font-medium text-[var(--ink-2)] mb-1">Notes</div>
                    <p className="p-3 rounded-[8px] border border-[var(--border)] text-xs">
                      {selected.notes}
                    </p>
                  </div>
                )}

                {/* Quick status transitions */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[var(--ink-2)]">Update status</div>
                  <div className="flex flex-wrap gap-2">
                    {selected.status === "booked" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void updateAppt(selected.id, { status: "confirmed" }, "Confirmed.")}
                      >
                        Confirm
                      </Button>
                    )}
                    {(selected.status === "booked" || selected.status === "confirmed") && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void updateAppt(selected.id, { status: "checked_in" }, "Checked in.")}
                      >
                        Check in
                      </Button>
                    )}
                    {selected.status !== "completed" && selected.status !== "cancelled" && (
                      <Button
                        size="sm"
                        onClick={() => void updateAppt(selected.id, { status: "completed" }, "Marked completed.")}
                      >
                        Complete
                      </Button>
                    )}
                    {selected.status !== "no_show" && selected.status !== "cancelled" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void updateAppt(selected.id, { status: "no_show" }, "Marked no-show.")}
                      >
                        No-show
                      </Button>
                    )}
                  </div>
                </div>

                {/* Reschedule */}
                {selected.status !== "cancelled" && selected.status !== "completed" && (
                  <div className="pt-4 border-t border-[var(--border)] space-y-2.5">
                    <div className="text-xs font-semibold flex items-center gap-1.5">
                      <CalendarIcon className="w-3.5 h-3.5" /> Reschedule to another slot
                    </div>
                    <Input
                      type="date"
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                    />
                    {rescheduleSlots?.data && (
                      <div className="flex flex-wrap gap-1.5">
                        {rescheduleSlots.data.slice(0, 12).map((slot) => (
                          <button
                            key={slot.startsAt}
                            type="button"
                            onClick={() =>
                              void updateAppt(
                                selected.id,
                                { startsAt: slot.startsAt, staffId: slot.staffId },
                                "Appointment rescheduled."
                              )
                            }
                            className="px-2.5 py-1 rounded-[8px] border border-[var(--border)] text-xs hover:bg-[var(--primary)] hover:text-[var(--primary-fg)]"
                          >
                            {formatTimeInTz(slot.startsAt, activeOrg?.timezone)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Cancel */}
                {selected.status !== "cancelled" && selected.status !== "completed" && (
                  <div className="pt-4 border-t border-[var(--border)] space-y-2">
                    <div className="text-xs font-semibold text-[var(--danger)]">
                      Cancel appointment
                    </div>
                    <Input
                      placeholder="Reason (optional)"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        void updateAppt(
                          selected.id,
                          { status: "cancelled", cancelReason: cancelReason || "Cancelled by staff" },
                          "Appointment cancelled and pending reminders stopped."
                        )
                      }
                    >
                      Cancel appointment
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <BookingDialog open={bookOpen} onOpenChange={setBookOpen} />
    </div>
  );
}
