/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  Download,
  Loader2,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { formatDateTimeInTz, formatINR } from "../../../shared/constants";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch, ApiError } from "../lib/api";
import BookingDialog from "../components/shared/BookingDialog";
import {
  AvatarInitials,
  ChannelBadge,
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function CustomersPage() {
  const { activeOrg, terminology, can } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [q, setQ] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("en");
  const [saving, setSaving] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["customers", activeOrg?.id, q],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          fullName: string;
          phone: string;
          email: string | null;
          preferredLanguage: string;
          tags: string[];
          source: string;
          totalVisits: number;
          noShowCount: number;
          createdAt: string;
        }>;
        total: number;
      }>(`/api/v1/customers?pageSize=60${q ? `&q=${encodeURIComponent(q)}` : ""}`),
    enabled: Boolean(activeOrg),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ data: { id: string } }>("/api/v1/customers", {
        method: "POST",
        json: { fullName, phone, email: email || null, preferredLanguage, source: "manual" },
      });
      toast.success(`${terminology.customerSingular} added.`);
      await qc.invalidateQueries({ queryKey: ["customers"] });
      setAddOpen(false);
      setFullName("");
      setPhone("");
      setEmail("");
      navigate(`/app/customers/${res.data.id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not add customer.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <PageHeader
        title={terminology.customerPlural}
        description={`${data?.total ?? 0} profiles in your ${activeOrg?.name || "workspace"}`}
        action={
          <>
            {can("customers_delete_export") && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open("/api/v1/org/export/customers.csv", "_blank")}
              >
                <Download className="w-4 h-4 mr-1.5" /> Export CSV
              </Button>
            )}
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Add {terminology.customerSingular.toLowerCase()}
            </Button>
          </>
        }
      />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-2)]" />
        <Input
          placeholder={`Search ${terminology.customerPlural.toLowerCase()} by name or phone...`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : error ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : !data?.data.length ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title={`No ${terminology.customerPlural.toLowerCase()} found`}
          description="New contacts are automatically saved when they message or call your AI receptionist."
        />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-left text-xs text-[var(--ink-2)]">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Language</th>
                <th className="px-4 py-3 font-medium">Tags</th>
                <th className="px-4 py-3 font-medium text-right">Visits</th>
                <th className="px-4 py-3 font-medium text-right">No-shows</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {data.data.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => navigate(`/app/customers/${c.id}`)}
                  className="hover:bg-[var(--surface-2)]/60 cursor-pointer"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <AvatarInitials name={c.fullName} size="sm" />
                      <div>
                        <div className="font-medium">{c.fullName}</div>
                        {c.email && <div className="text-xs text-[var(--ink-2)]">{c.email}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[var(--ink-2)]">{c.phone}</td>
                  <td className="px-4 py-3 uppercase text-xs font-medium">{c.preferredLanguage}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(c.tags || []).slice(0, 3).map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 text-[11px] rounded-[6px] bg-[var(--surface-2)] border border-[var(--border)]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.totalVisits}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.noShowCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add {terminology.customerSingular.toLowerCase()}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3 mt-2">
            <div className="space-y-1.5">
              <Label>Full name</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Phone number</Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 90000 00000"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email (optional)</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Preferred language</Label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              >
                <option value="en">English</option>
                <option value="kn">Kannada (ಕನ್ನಡ)</option>
                <option value="hi">Hindi (हिंदी)</option>
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function CustomerDetailPage() {
  const { id } = useParams();
  const { activeOrg, terminology, can } = useAuth();
  const qc = useQueryClient();

  const [bookOpen, setBookOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [notesSynced, setNotesSynced] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["customer", id],
    queryFn: async () => {
      const res = await apiFetch<{
        customer: any;
        appointments: any[];
        conversations: any[];
        calls: any[];
        totalSpendInr: number | null;
      }>(`/api/v1/customers/${id}`);
      if (!notesSynced) {
        setNotes(res.customer.notes || "");
        setTagsText((res.customer.tags || []).join(", "));
        setNotesSynced(true);
      }
      return res;
    },
    enabled: Boolean(id),
  });

  const handleSaveNotes = async () => {
    setSaving(true);
    try {
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      await apiFetch(`/api/v1/customers/${id}`, {
        method: "PATCH",
        json: { notes, tags },
      });
      toast.success("Profile updated.");
      await qc.invalidateQueries({ queryKey: ["customer", id] });
    } catch {
      toast.error("Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) return <TableSkeleton rows={6} />;
  if (error || !data) return <ErrorState onRetry={() => void refetch()} />;

  const c = data.customer;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/app/customers"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--ink-2)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to {terminology.customerPlural.toLowerCase()}
        </Link>
        <Button size="sm" onClick={() => setBookOpen(true)}>
          <Calendar className="w-4 h-4 mr-1.5" /> Book {terminology.bookingSingular.toLowerCase()}
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left profile card */}
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex items-center gap-3">
            <AvatarInitials name={c.fullName} size="lg" />
            <div>
              <h1 className="text-lg font-semibold">{c.fullName}</h1>
              <div className="text-xs text-[var(--ink-2)] tabular-nums">{c.phone}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="p-3 rounded-[8px] bg-[var(--surface-2)]">
              <div className="text-lg font-semibold tabular-nums">{c.totalVisits}</div>
              <div className="text-xs text-[var(--ink-2)]">Visits</div>
            </div>
            {can("view_revenue") && data.totalSpendInr !== null ? (
              <div className="p-3 rounded-[8px] bg-[var(--surface-2)]">
                <div className="text-lg font-semibold tabular-nums">
                  {formatINR(data.totalSpendInr)}
                </div>
                <div className="text-xs text-[var(--ink-2)]">Est. spend</div>
              </div>
            ) : (
              <div className="p-3 rounded-[8px] bg-[var(--surface-2)]">
                <div className="text-lg font-semibold tabular-nums">{c.noShowCount}</div>
                <div className="text-xs text-[var(--ink-2)]">No-shows</div>
              </div>
            )}
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--ink-2)]">Language</span>
              <span className="uppercase font-medium">{c.preferredLanguage}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ink-2)]">WhatsApp opt-in</span>
              <span>{c.whatsappOptIn ? "Yes" : "Opted out"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ink-2)]">SMS opt-in</span>
              <span>{c.smsOptIn ? "Yes" : "Opted out"}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border)] space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Tags (comma separated)</Label>
              <Input value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Staff notes</Label>
              <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <Button size="sm" onClick={handleSaveNotes} disabled={saving} className="w-full">
              {saving && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              Save notes &amp; tags
            </Button>
          </div>
        </div>

        {/* Right history tabs */}
        <div className="lg:col-span-2 space-y-5">
          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border)] font-semibold text-sm flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--primary)]" /> Appointments (
              {data.appointments.length})
            </div>
            {!data.appointments.length ? (
              <div className="p-5 text-xs text-[var(--ink-2)]">No appointments yet.</div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {data.appointments.map((a) => (
                  <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-2 text-sm">
                    <div>
                      <div className="font-medium">{a.serviceName}</div>
                      <div className="text-xs text-[var(--ink-2)]">
                        {formatDateTimeInTz(a.startsAt, activeOrg?.timezone)} · {a.staffName}
                      </div>
                    </div>
                    <StatusPill status={a.status} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border)] font-semibold text-sm flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[var(--primary)]" /> Conversations (
              {data.conversations.length})
            </div>
            {!data.conversations.length ? (
              <div className="p-5 text-xs text-[var(--ink-2)]">No conversations recorded.</div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {data.conversations.map((cv) => (
                  <Link
                    key={cv.id}
                    to={`/app/inbox/${cv.id}`}
                    className="px-5 py-3 flex items-center justify-between gap-2 hover:bg-[var(--surface-2)]/60"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-[var(--ink-2)] truncate">
                        {cv.lastMessagePreview}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <ChannelBadge channel={cv.channel} />
                      <StatusPill status={cv.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border)] font-semibold text-sm flex items-center gap-2">
              <Phone className="w-4 h-4 text-[var(--primary)]" /> Call history ({data.calls.length})
            </div>
            {!data.calls.length ? (
              <div className="p-5 text-xs text-[var(--ink-2)]">No calls recorded.</div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {data.calls.map((call) => (
                  <Link
                    key={call.id}
                    to={`/app/calls/${call.id}`}
                    className="px-5 py-3 flex items-center justify-between gap-2 hover:bg-[var(--surface-2)]/60 text-sm"
                  >
                    <div>
                      <div className="font-medium">{call.summary || "Simulated phone call"}</div>
                      <div className="text-xs text-[var(--ink-2)]">
                        {formatDateTimeInTz(call.startedAt, activeOrg?.timezone)} ·{" "}
                        {call.durationSeconds}s
                      </div>
                    </div>
                    <StatusPill status={call.outcome} />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <BookingDialog open={bookOpen} onOpenChange={setBookOpen} defaultCustomerId={c.id} />
    </div>
  );
}
