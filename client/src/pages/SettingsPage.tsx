/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useEffect, useState } from "react";
import { NavLink, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, Moon, RotateCcw, Sun } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { apiFetch, ApiError } from "../lib/api";
import { PageHeader } from "../components/shared/Primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const TABS = [
  { id: "business", label: "Business" },
  { id: "hours", label: "Hours" },
  { id: "notifications", label: "Notifications" },
  { id: "account", label: "Account" },
  { id: "data", label: "Data" },
];

export default function SettingsPage() {
  const { tab = "business" } = useParams();
  const { user, activeOrg, can, refresh } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const qc = useQueryClient();

  const [bizName, setBizName] = useState("");
  const [bizPhone, setBizPhone] = useState("");
  const [bizCity, setBizCity] = useState("");
  const [bizAddress, setBizAddress] = useState("");
  const [saving, setSaving] = useState(false);

  // Account password change
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);

  const { data: orgData } = useQuery({
    queryKey: ["org", "detail", activeOrg?.id],
    queryFn: () => apiFetch<{ data: any }>("/api/v1/org"),
    enabled: Boolean(activeOrg),
  });

  const { data: hoursData } = useQuery({
    queryKey: ["org", "hours", activeOrg?.id],
    queryFn: () => apiFetch<{ hours: any[] }>("/api/v1/org/hours"),
    enabled: Boolean(activeOrg && tab === "hours"),
  });

  useEffect(() => {
    if (orgData?.data) {
      setBizName(orgData.data.name || "");
      setBizPhone(orgData.data.phone || "");
      setBizCity(orgData.data.city || "");
      setBizAddress(orgData.data.address || "");
    }
  }, [orgData]);

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/org", {
        method: "PATCH",
        json: { name: bizName, phone: bizPhone, city: bizCity, address: bizAddress },
      });
      toast.success("Business details saved.");
      await refresh();
      await qc.invalidateQueries({ queryKey: ["org"] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not save business details.");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/auth/change-password", {
        method: "POST",
        json: { currentPassword, newPassword },
      });
      toast.success("Password updated.");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not change password.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await apiFetch("/api/v1/org/reset-demo", { method: "POST" });
      toast.success("Demo workspace reset to fresh sample data.");
      await qc.invalidateQueries();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Reset failed.");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader title="Settings" description="Manage your workspace, hours, account, and data." />

      <div className="flex gap-1.5 overflow-x-auto border-b border-[var(--border)] pb-2">
        {TABS.map((t) => (
          <NavLink
            key={t.id}
            to={`/app/settings/${t.id}`}
            className={({ isActive }) =>
              `px-3.5 py-1.5 rounded-[8px] text-sm font-medium whitespace-nowrap ${
                isActive || tab === t.id
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "text-[var(--ink-2)] hover:bg-[var(--surface-2)]"
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </div>

      {tab === "business" && (
        <form
          onSubmit={handleSaveBusiness}
          className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 max-w-2xl"
        >
          <div className="space-y-1.5">
            <Label>Business name</Label>
            <Input value={bizName} onChange={(e) => setBizName(e.target.value)} required />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={bizPhone} onChange={(e) => setBizPhone(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <Input value={bizCity} onChange={(e) => setBizCity(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Address</Label>
            <Textarea rows={2} value={bizAddress} onChange={(e) => setBizAddress(e.target.value)} />
          </div>
          {can("owner_settings") && (
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              Save business profile
            </Button>
          )}
        </form>
      )}

      {tab === "hours" && (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 max-w-2xl space-y-3">
          <h2 className="text-base font-semibold">Weekly opening hours (IST)</h2>
          <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[8px]">
            {(hoursData?.hours || []).map((h: any) => (
              <div key={h.weekday} className="px-4 py-2.5 flex items-center justify-between text-sm">
                <span className="font-medium">
                  {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
                    h.weekday
                  ]}
                </span>
                <span className="text-[var(--ink-2)] tabular-nums">
                  {h.isClosed ? "Closed" : `${h.opensAt} – ${h.closesAt}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "notifications" && (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 max-w-2xl space-y-3 text-sm">
          <h2 className="text-base font-semibold">Alert preferences</h2>
          <p className="text-[var(--ink-2)]">
            Front desk and managers receive in-app notifications automatically whenever the AI
            receptionist hands off a conversation or books a new appointment.
          </p>
        </div>
      )}

      {tab === "account" && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
            <h2 className="text-base font-semibold">Your account</h2>
            <div className="text-sm space-y-1">
              <div className="font-medium">{user?.fullName}</div>
              <div className="text-[var(--ink-2)]">{user?.email}</div>
            </div>
            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between">
              <span className="text-sm">Appearance</span>
              <Button variant="outline" size="sm" onClick={() => toggleTheme?.()}>
                {theme === "dark" ? (
                  <>
                    <Sun className="w-4 h-4 mr-1.5" /> Light theme
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 mr-1.5" /> Dark theme
                  </>
                )}
              </Button>
            </div>
          </div>

          <form
            onSubmit={handlePasswordChange}
            className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3"
          >
            <h2 className="text-base font-semibold">Change password</h2>
            <div className="space-y-1">
              <Label>Current password</Label>
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>New password</Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" size="sm" disabled={saving}>
              Update password
            </Button>
          </form>
        </div>
      )}

      {tab === "data" && (
        <div className="space-y-5 max-w-2xl">
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
            <h2 className="text-base font-semibold">Export workspace data</h2>
            <p className="text-sm text-[var(--ink-2)]">
              Download your customers or appointments as CSV files.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open("/api/v1/org/export/customers.csv", "_blank")}
              >
                <Download className="w-4 h-4 mr-1.5" /> Customers CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open("/api/v1/org/export/appointments.csv", "_blank")}
              >
                <Download className="w-4 h-4 mr-1.5" /> Appointments CSV
              </Button>
            </div>
          </div>

          {activeOrg?.isDemo && (
            <div className="rounded-[12px] border border-[var(--attention)] bg-[var(--surface)] p-6 space-y-3">
              <h2 className="text-base font-semibold">Reset demo workspace</h2>
              <p className="text-sm text-[var(--ink-2)]">
                Restore all demo customers, appointments, conversations, and calls to their
                original clean state.
              </p>
              <Button variant="outline" size="sm" onClick={handleResetDemo} disabled={resetting}>
                {resetting ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-4 h-4 mr-1.5" />
                )}
                Reset demo data
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
