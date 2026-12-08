/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React from "react";
import { Link, NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Building2, Cpu, LayoutDashboard, LogOut, Shield, Users } from "lucide-react";
import { APP_NAME, formatDateTimeInTz } from "../../../shared/constants";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch } from "../lib/api";
import { ErrorState, KpiTile, PageHeader, StatusPill, TableSkeleton } from "../components/shared/Primitives";
import { Button } from "@/components/ui/button";

export function AdminLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--ink)]">
      <aside className="w-60 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] hidden md:flex flex-col">
        <div className="h-14 px-4 flex items-center gap-2 border-b border-[var(--border)] font-semibold text-sm">
          <Shield className="w-4 h-4 text-[var(--primary)]" />
          {APP_NAME} Admin
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {[
            { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
            { to: "/admin/organizations", label: "Organizations", icon: Building2 },
            { to: "/admin/users", label: "Users", icon: Users },
            { to: "/admin/system", label: "System & jobs", icon: Cpu },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-sm font-medium ${
                    isActive
                      ? "bg-[var(--primary)]/12 text-[var(--primary)]"
                      : "text-[var(--ink-2)] hover:bg-[var(--surface-2)]"
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="p-3 border-t border-[var(--border)] space-y-1.5">
          <Button variant="outline" size="sm" className="w-full justify-start" onClick={() => navigate("/app")}>
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to app
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-[var(--danger)]"
            onClick={async () => {
              await logout();
              navigate("/login");
            }}
          >
            <LogOut className="w-4 h-4 mr-1.5" /> Sign out
          </Button>
        </div>
      </aside>
      <main className="flex-1 p-6 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}

export function AdminOverviewPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () =>
      apiFetch<{
        totalOrgs: number;
        totalUsers: number;
        totalAppointments: number;
        totalConversations: number;
        totalCalls: number;
      }>("/api/v1/admin/overview"),
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <PageHeader title="Platform overview" description="Live metrics across all Swagata Desk tenants." />
      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : error || !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiTile label="Organizations" value={data.totalOrgs} />
          <KpiTile label="Users" value={data.totalUsers} />
          <KpiTile label="Appointments" value={data.totalAppointments} />
          <KpiTile label="Conversations & calls" value={data.totalConversations + data.totalCalls} />
        </div>
      )}
    </div>
  );
}

export function AdminOrgsPage() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "orgs"],
    queryFn: () => apiFetch<{ data: any[] }>("/api/v1/admin/organizations"),
  });

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <PageHeader title="Organizations" description="All tenant workspaces on the platform." />
      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-left text-xs text-[var(--ink-2)]">
                <th className="px-4 py-3 font-medium">Business</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">City</th>
                <th className="px-4 py-3 font-medium">Public chat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(data?.data || []).map((o) => (
                <tr
                  key={o.id}
                  onClick={() => navigate(`/admin/organizations/${o.id}`)}
                  className="hover:bg-[var(--surface-2)]/60 cursor-pointer"
                >
                  <td className="px-4 py-3 font-medium">{o.name}</td>
                  <td className="px-4 py-3 capitalize">{o.type}</td>
                  <td className="px-4 py-3 text-[var(--ink-2)]">{o.city}</td>
                  <td className="px-4 py-3 text-xs text-[var(--primary)]">/chat/{o.slug}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminOrgDetailPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "org", id],
    queryFn: () => apiFetch<{ org: any; stats: any }>(`/api/v1/admin/organizations/${id}`),
    enabled: Boolean(id),
  });

  if (isLoading) return <TableSkeleton rows={4} />;
  if (error || !data) return <ErrorState />;

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <Link to="/admin/organizations" className="text-sm text-[var(--ink-2)] inline-flex items-center gap-1">
        <ArrowLeft className="w-4 h-4" /> Back to organizations
      </Link>
      <PageHeader title={data.org.name} description={`${data.org.type} · ${data.org.city}`} />
      <div className="grid sm:grid-cols-3 gap-4">
        <KpiTile label="Customers" value={data.stats?.customers ?? 0} />
        <KpiTile label="Appointments" value={data.stats?.appointments ?? 0} />
        <KpiTile label="Conversations" value={data.stats?.conversations ?? 0} />
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => apiFetch<{ data: any[] }>("/api/v1/admin/users"),
  });

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <PageHeader title="Users" description="All registered accounts across Swagata Desk." />
      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <ErrorState />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-left text-xs text-[var(--ink-2)]">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(data?.data || []).map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium">{u.fullName}</td>
                  <td className="px-4 py-3 text-[var(--ink-2)]">{u.email}</td>
                  <td className="px-4 py-3">{u.isPlatformAdmin ? "Platform admin" : "Standard"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminSystemPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "system"],
    queryFn: () => apiFetch<{ jobRuns: any[] }>("/api/v1/admin/system"),
  });

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <PageHeader title="System & background jobs" description="Recent 1-minute reminder scheduler runs." />
      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <ErrorState />
      ) : (
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-left text-xs text-[var(--ink-2)]">
                <th className="px-4 py-3 font-medium">Job</th>
                <th className="px-4 py-3 font-medium">Started</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Processed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(data?.jobRuns || []).slice(0, 30).map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-medium">{r.jobName}</td>
                  <td className="px-4 py-2.5 text-xs tabular-nums text-[var(--ink-2)]">
                    {formatDateTimeInTz(r.startedAt)}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusPill status={r.status} />
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.processedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
