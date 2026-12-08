/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Phone, PhoneIncoming } from "lucide-react";
import { toast } from "sonner";
import { formatDateTimeInTz } from "../../../shared/constants";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch, ApiError } from "../lib/api";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  StatusPill,
  TableSkeleton,
} from "../components/shared/Primitives";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CallsPage() {
  const { activeOrg } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();

  const [simOpen, setSimOpen] = useState(params.get("simulate") === "1");
  const [callerName, setCallerName] = useState("Karthik Shetty");
  const [callerPhone, setCallerPhone] = useState("+91 98450 22334");
  const [scenario, setScenario] = useState("new_booking");
  const [language, setLanguage] = useState("en");
  const [simulating, setSimulating] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["calls", activeOrg?.id],
    queryFn: () => apiFetch<{ data: any[] }>("/api/v1/calls"),
    enabled: Boolean(activeOrg),
  });

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimulating(true);
    try {
      const res = await apiFetch<{ id: string; outcome: string }>("/api/v1/calls/simulate", {
        method: "POST",
        json: { callerName, callerPhone, scenario, language },
      });
      toast.success(`Call handled (${res.outcome}).`);
      await qc.invalidateQueries({ queryKey: ["calls"] });
      await qc.invalidateQueries({ queryKey: ["appointments"] });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      setSimOpen(false);
      navigate(`/app/calls/${res.id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not simulate call.");
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <PageHeader
        title="Calls"
        description="Simulated AI voice calls with full transcripts, outcomes, and booked appointments."
        action={
          <Button size="sm" onClick={() => setSimOpen(true)}>
            <PhoneIncoming className="w-4 h-4 mr-1.5" /> Simulate incoming call
          </Button>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : error ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : !data?.data.length ? (
        <EmptyState
          icon={<Phone className="w-5 h-5" />}
          title="No calls yet"
          description="Simulate an incoming phone call in English, Kannada, or Hindi to see the AI receptionist answer live."
          action={
            <Button size="sm" onClick={() => setSimOpen(true)}>
              Simulate call
            </Button>
          }
        />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-left text-xs text-[var(--ink-2)]">
                <th className="px-4 py-3 font-medium">When</th>
                <th className="px-4 py-3 font-medium">Caller</th>
                <th className="px-4 py-3 font-medium">Language</th>
                <th className="px-4 py-3 font-medium">Summary</th>
                <th className="px-4 py-3 font-medium text-right">Duration</th>
                <th className="px-4 py-3 font-medium">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {data.data.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => navigate(`/app/calls/${c.id}`)}
                  className="hover:bg-[var(--surface-2)]/60 cursor-pointer"
                >
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums text-xs text-[var(--ink-2)]">
                    {formatDateTimeInTz(c.startedAt, activeOrg?.timezone)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{c.customerName || "Caller"}</div>
                    <div className="text-xs text-[var(--ink-2)] tabular-nums">{c.fromNumber}</div>
                  </td>
                  <td className="px-4 py-3 uppercase text-xs font-medium">{c.language}</td>
                  <td className="px-4 py-3 max-w-xs truncate text-[var(--ink-2)]">
                    {c.summary || "AI voice call"}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.durationSeconds}s</td>
                  <td className="px-4 py-3">
                    <StatusPill status={c.outcome} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={simOpen} onOpenChange={setSimOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Simulate incoming phone call</DialogTitle>
            <DialogDescription>
              Pick a scenario and language to run a multi-turn AI voice call against your live
              calendar.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSimulate} className="space-y-3 mt-2">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Caller name</Label>
                <Input value={callerName} onChange={(e) => setCallerName(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label>Caller phone</Label>
                <Input value={callerPhone} onChange={(e) => setCallerPhone(e.target.value)} required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Scenario</Label>
                <select
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value)}
                  className="w-full h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm"
                >
                  <option value="new_booking">New booking</option>
                  <option value="after_hours_price">After-hours price enquiry</option>
                  <option value="faq">Parking &amp; UPI FAQ</option>
                  <option value="human_handoff">Request human desk</option>
                  <option value="missed_call">Missed call</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Language</Label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm"
                >
                  <option value="en">English</option>
                  <option value="kn">ಕನ್ನಡ (Kannada)</option>
                  <option value="hi">हिंदी (Hindi)</option>
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSimOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={simulating}>
                {simulating && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Run AI call
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function CallDetailPage() {
  const { id } = useParams();
  const { activeOrg } = useAuth();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["call", id],
    queryFn: () => apiFetch<{ data: any }>(`/api/v1/calls/${id}`),
    enabled: Boolean(id),
  });

  if (isLoading) return <TableSkeleton rows={5} />;
  if (error || !data?.data) return <ErrorState onRetry={() => void refetch()} />;

  const call = data.data;

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <Link
        to="/app/calls"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--ink-2)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="w-4 h-4" /> Back to calls
      </Link>

      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">{call.customerName || call.fromNumber}</h1>
          <p className="text-xs text-[var(--ink-2)] mt-0.5">
            {formatDateTimeInTz(call.startedAt, activeOrg?.timezone)} · {call.durationSeconds}s ·
            Language: {(call.language || "en").toUpperCase()}
          </p>
        </div>
        <StatusPill status={call.outcome} />
      </div>

      {call.summary && (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)]/60 p-4 text-sm">
          <div className="text-xs font-semibold text-[var(--ink-2)] mb-1">Call summary</div>
          {call.summary}
        </div>
      )}

      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border)] font-semibold text-sm">
          Transcript
        </div>
        <div className="p-5 space-y-3">
          {(call.turns || []).map((t: any) => (
            <div
              key={t.id}
              className={`p-3 rounded-[10px] text-sm ${
                t.speaker === "ai"
                  ? "bg-[var(--primary)]/10 border border-[var(--primary)]/20"
                  : "bg-[var(--surface-2)]"
              }`}
            >
              <div className="text-[11px] font-semibold uppercase text-[var(--ink-2)] mb-1">
                {t.speaker === "ai" ? "AI receptionist" : "Caller"} · {t.offsetSeconds}s
              </div>
              <div>{t.text}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
