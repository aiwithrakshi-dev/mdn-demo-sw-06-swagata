/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Loader2, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { formatINR } from "../../../shared/constants";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch, ApiError } from "../lib/api";
import {
  AvatarInitials,
  ErrorState,
  PageHeader,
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

export function ServicesPage() {
  const { activeOrg } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("General");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [bufferMinutes, setBufferMinutes] = useState(10);
  const [priceInr, setPriceInr] = useState(500);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["services", activeOrg?.id],
    queryFn: () => apiFetch<{ data: any[] }>("/api/v1/services"),
  });

  const startNew = () => {
    setEditing(null);
    setName("");
    setCategory("General");
    setDurationMinutes(30);
    setBufferMinutes(10);
    setPriceInr(500);
    setDescription("");
    setOpen(true);
  };

  const startEdit = (s: any) => {
    setEditing(s);
    setName(s.name);
    setCategory(s.category);
    setDurationMinutes(s.durationMinutes);
    setBufferMinutes(s.bufferMinutes);
    setPriceInr(s.priceInr);
    setDescription(s.description || "");
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        category,
        durationMinutes: Number(durationMinutes),
        bufferMinutes: Number(bufferMinutes),
        priceInr: Number(priceInr),
        description: description || null,
      };
      if (editing) {
        await apiFetch(`/api/v1/services/${editing.id}`, { method: "PATCH", json: payload });
        toast.success("Service updated.");
      } else {
        await apiFetch("/api/v1/services", { method: "POST", json: payload });
        toast.success("Service added.");
      }
      await qc.invalidateQueries({ queryKey: ["services"] });
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save service.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/v1/services/${id}`, { method: "DELETE" });
      toast.success("Service deactivated.");
      await qc.invalidateQueries({ queryKey: ["services"] });
    } catch {
      toast.error("Could not delete service.");
    }
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <PageHeader
        title="Services"
        description="Bookable services, durations, and prices used by your calendar and AI receptionist."
        action={
          <Button size="sm" onClick={startNew}>
            <Plus className="w-4 h-4 mr-1.5" /> Add service
          </Button>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-left text-xs text-[var(--ink-2)]">
                <th className="px-4 py-3 font-medium">Service</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium text-right">Duration</th>
                <th className="px-4 py-3 font-medium text-right">Buffer</th>
                <th className="px-4 py-3 font-medium text-right">Price</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(data?.data || []).map((s) => (
                <tr key={s.id} className="hover:bg-[var(--surface-2)]/50">
                  <td className="px-4 py-3">
                    <div className="font-medium">{s.name}</div>
                    {s.description && (
                      <div className="text-xs text-[var(--ink-2)] line-clamp-1">{s.description}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[var(--ink-2)]">{s.category}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s.durationMinutes} min</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s.bufferMinutes} min</td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium">
                    {formatINR(s.priceInr)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => startEdit(s)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-[var(--danger)]"
                        onClick={() => void handleDelete(s.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit service" : "Add service"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3 mt-2">
            <div className="space-y-1.5">
              <Label>Service name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Input value={category} onChange={(e) => setCategory(e.target.value)} required />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5">
                <Label>Duration (m)</Label>
                <Input
                  type="number"
                  min={5}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Buffer (m)</Label>
                <Input
                  type="number"
                  min={0}
                  value={bufferMinutes}
                  onChange={(e) => setBufferMinutes(Number(e.target.value))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Price (₹)</Label>
                <Input
                  type="number"
                  min={0}
                  value={priceInr}
                  onChange={(e) => setPriceInr(Number(e.target.value))}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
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

export function TeamPage() {
  const { activeOrg, terminology } = useAuth();
  const qc = useQueryClient();

  const [staffOpen, setStaffOpen] = useState(false);
  const [staffName, setStaffName] = useState("");
  const [staffTitle, setStaffTitle] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("front_desk");
  const [demoInviteUrl, setDemoInviteUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["team", activeOrg?.id],
    queryFn: async () => {
      const [staff, members, invites] = await Promise.all([
        apiFetch<{ data: any[] }>("/api/v1/team/staff"),
        apiFetch<{ data: any[] }>("/api/v1/team/members"),
        apiFetch<{ data: any[] }>("/api/v1/team/invitations"),
      ]);
      return { staff: staff.data, members: members.data, invites: invites.data };
    },
  });

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/team/staff", {
        method: "POST",
        json: { fullName: staffName, title: staffTitle || terminology.staffSingular },
      });
      toast.success(`${terminology.staffSingular} added.`);
      await qc.invalidateQueries({ queryKey: ["team"] });
      setStaffOpen(false);
      setStaffName("");
      setStaffTitle("");
    } catch {
      toast.error("Could not add staff profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ demoInviteUrl?: string }>("/api/v1/team/invitations", {
        method: "POST",
        json: { email: inviteEmail, role: inviteRole },
      });
      toast.success("Invitation created.");
      if (res.demoInviteUrl) {
        setDemoInviteUrl(`${window.location.origin}${res.demoInviteUrl}`);
      }
      await qc.invalidateQueries({ queryKey: ["team"] });
      setInviteEmail("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not send invite.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <PageHeader
        title="Team"
        description={`Manage bookable ${terminology.staffPlural.toLowerCase()} and workspace logins.`}
        action={
          <>
            <Button variant="outline" size="sm" onClick={() => setStaffOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Add {terminology.staffSingular.toLowerCase()}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setDemoInviteUrl(null);
                setInviteOpen(true);
              }}
            >
              <UserPlus className="w-4 h-4 mr-1.5" /> Invite member
            </Button>
          </>
        }
      />

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : error || !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border)] font-semibold text-sm">
              Bookable {terminology.staffPlural.toLowerCase()} ({data.staff.length})
            </div>
            <div className="divide-y divide-[var(--border)]">
              {data.staff.map((st) => (
                <div key={st.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <AvatarInitials name={st.fullName} size="sm" />
                    <div>
                      <div className="font-medium text-sm">{st.fullName}</div>
                      <div className="text-xs text-[var(--ink-2)]">{st.title}</div>
                    </div>
                  </div>
                  <span className="text-xs text-[var(--success)] font-medium">
                    {st.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border)] font-semibold text-sm">
              Workspace accounts ({data.members.length})
            </div>
            <div className="divide-y divide-[var(--border)]">
              {data.members.map((m) => (
                <div key={m.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-sm">{m.fullName}</div>
                    <div className="text-xs text-[var(--ink-2)]">{m.email}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-[8px] text-xs bg-[var(--surface-2)] border border-[var(--border)] capitalize">
                    {m.role.replace("_", " ")}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <Dialog open={staffOpen} onOpenChange={setStaffOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add {terminology.staffSingular.toLowerCase()}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddStaff} className="space-y-3 mt-2">
            <div className="space-y-1.5">
              <Label>Full name</Label>
              <Input value={staffName} onChange={(e) => setStaffName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Role / Specialty</Label>
              <Input
                value={staffTitle}
                onChange={(e) => setStaffTitle(e.target.value)}
                placeholder={terminology.staffSingular}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStaffOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                Add
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite team member</DialogTitle>
          </DialogHeader>
          {demoInviteUrl ? (
            <div className="space-y-3 mt-2">
              <p className="text-sm text-[var(--ink-2)]">
                Demo mode: share this single-use invite link with your teammate:
              </p>
              <div className="flex items-center gap-2 p-2 rounded-[8px] bg-[var(--surface-2)] border border-[var(--border)]">
                <code className="text-xs flex-1 truncate">{demoInviteUrl}</code>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard.writeText(demoInviteUrl);
                    toast.success("Invite link copied.");
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              </div>
              <DialogFooter>
                <Button onClick={() => setInviteOpen(false)}>Done</Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={handleInvite} className="space-y-3 mt-2">
              <div className="space-y-1.5">
                <Label>Email address</Label>
                <Input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Role</Label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                >
                  <option value="front_desk">Front desk</option>
                  <option value="practitioner">Practitioner</option>
                  <option value="manager">Manager</option>
                  <option value="owner">Owner</option>
                </select>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  Send invite
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
