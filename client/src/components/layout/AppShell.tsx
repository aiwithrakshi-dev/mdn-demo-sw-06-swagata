/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Clock,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Phone,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  Briefcase,
  X,
} from "lucide-react";
import { APP_NAME, formatDateTimeInTz } from "../../../../shared/constants";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { apiFetch } from "../../lib/api";
import { AvatarInitials, StatusPill } from "../shared/Primitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function BrandMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <path
        d="M9 17.5C9 13.9 12.1 11 16 11s7 2.9 7 6.5c0 2.1-1.1 4-2.8 5.2L21 26l-3.6-1.6c-.4.1-.9.1-1.4.1-3.9 0-7-2.9-7-6.5z"
        fill="var(--primary-fg)"
      />
      <circle cx="16" cy="17.5" r="2.2" fill="var(--attention)" />
    </svg>
  );
}

export default function AppShell() {
  const {
    user,
    activeOrg,
    activeMembership,
    memberships,
    terminology,
    can,
    switchOrg,
    logout,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");

  // Cmd/Ctrl + K global search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const { data: inboxUnread } = useQuery({
    queryKey: ["inbox", "unread-count", activeOrg?.id],
    queryFn: async () => {
      const res = await apiFetch<{ data: Array<{ unreadCount: number; status: string }> }>(
        "/api/v1/inbox?status=all"
      );
      return res.data.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    },
    enabled: Boolean(activeOrg),
    refetchInterval: 15_000,
  });

  const { data: notifData } = useQuery({
    queryKey: ["notifications", activeOrg?.id],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          title: string;
          body: string;
          link: string | null;
          readAt: string | null;
          createdAt: string;
        }>;
        unreadCount: number;
      }>("/api/v1/notifications"),
    enabled: Boolean(activeOrg),
    refetchInterval: 20_000,
  });

  const { data: searchResults } = useQuery({
    queryKey: ["global-search", searchQ],
    queryFn: () =>
      apiFetch<{
        customers: Array<{ id: string; fullName: string; phone: string }>;
        appointments: Array<{
          id: string;
          startsAt: string;
          status: string;
          customerName: string;
          serviceName: string;
        }>;
        conversations: Array<{
          id: string;
          channel: string;
          status: string;
          customerName: string | null;
          lastMessagePreview: string | null;
        }>;
      }>(`/api/v1/search?q=${encodeURIComponent(searchQ)}`),
    enabled: searchOpen && searchQ.trim().length >= 2,
  });

  const primaryNav = [
    { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true, show: true },
    {
      to: "/app/inbox",
      label: "Inbox",
      icon: Inbox,
      badge: inboxUnread && inboxUnread > 0 ? inboxUnread : undefined,
      show: true,
    },
    { to: "/app/appointments", label: terminology.bookingPlural, icon: Calendar, show: true },
    { to: "/app/calls", label: "Calls", icon: Phone, show: true },
    { to: "/app/customers", label: terminology.customerPlural, icon: Users, show: true },
    { to: "/app/analytics", label: "Analytics", icon: BarChart3, show: true },
  ];

  const secondaryNav = [
    {
      to: "/app/receptionist",
      label: "AI receptionist",
      icon: Bot,
      show: can("services_team_ai_manage"),
    },
    { to: "/app/reminders", label: "Reminders", icon: Clock, show: true },
    {
      to: "/app/services",
      label: "Services",
      icon: Briefcase,
      show: can("services_team_ai_manage"),
    },
    {
      to: "/app/team",
      label: "Team",
      icon: UserCheck,
      show: can("services_team_ai_manage"),
    },
    { to: "/app/activity", label: "Activity log", icon: Activity, show: true },
    { to: "/app/settings/business", label: "Settings", icon: Settings, show: true },
  ];

  const handleMarkAllRead = async () => {
    await apiFetch("/api/v1/notifications/read-all", { method: "POST" });
    await qc.invalidateQueries({ queryKey: ["notifications"] });
  };

  const handleNotifClick = async (n: { id: string; link: string | null }) => {
    await apiFetch(`/api/v1/notifications/${n.id}/read`, { method: "POST" });
    await qc.invalidateQueries({ queryKey: ["notifications"] });
    if (n.link) navigate(n.link);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--ink)]">
      {/* Desktop collapsible sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`hidden md:flex flex-col shrink-0 border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-150 ${
          collapsed ? "w-[68px]" : "w-[236px]"
        }`}
      >
        <div className="h-14 px-3 flex items-center justify-between border-b border-[var(--border)]">
          <Link to="/app" className="flex items-center gap-2.5 overflow-hidden">
            <BrandMark />
            {!collapsed && (
              <span className="font-semibold text-[15px] tracking-tight truncate">{APP_NAME}</span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-[8px] text-[var(--ink-2)] hover:bg-[var(--surface-2)]"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {primaryNav
            .filter((n) => n.show)
            .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-[var(--primary)]/12 text-[var(--primary)]"
                        : "text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                  {!collapsed && item.badge !== undefined && (
                    <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-[var(--attention)] text-[var(--attention-fg)] tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}

          <div className="my-2.5 border-t border-[var(--border)]" />

          {secondaryNav
            .filter((n) => n.show)
            .map((item) => {
              const Icon = item.icon;
              const isSettingsActive =
                item.to.startsWith("/app/settings") && location.pathname.startsWith("/app/settings");
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-sm font-medium transition-colors ${
                      isActive || isSettingsActive
                        ? "bg-[var(--primary)]/12 text-[var(--primary)]"
                        : "text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                </NavLink>
              );
            })}

          {user?.isPlatformAdmin && (
            <>
              <div className="my-2.5 border-t border-[var(--border)]" />
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[var(--primary)]/12 text-[var(--primary)]"
                      : "text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                  }`
                }
              >
                <Shield className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">Platform admin</span>}
              </NavLink>
            </>
          )}
        </nav>

        {!collapsed && activeOrg && (
          <div className="p-3 border-t border-[var(--border)] text-xs text-[var(--ink-2)]">
            <a
              href={`/chat/${activeOrg.slug}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between px-2.5 py-2 rounded-[8px] bg-[var(--surface-2)] hover:bg-[var(--border)]/60 text-[var(--ink)] font-medium transition-colors"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
                Public booking chat
              </span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        )}
      </aside>

      {/* Main content column */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
        {/* Dismissible demo banner */}
        {activeOrg?.isDemo && !bannerDismissed && (
          <div className="bg-[var(--surface-2)] border-b border-[var(--border)] px-4 py-1.5 text-xs text-[var(--ink-2)] flex items-center justify-between gap-2">
            <span>
              Demo workspace. Reset it any time in{" "}
              <Link to="/app/settings/data" className="text-[var(--primary)] font-medium underline">
                Settings → Data
              </Link>
              .
            </span>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss demo banner"
              className="p-1 rounded hover:bg-[var(--border)]/50"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Top bar */}
        <header className="h-14 sticky top-0 z-20 bg-[var(--surface)]/95 backdrop-blur border-b border-[var(--border)] px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="md:hidden">
              <BrandMark />
            </div>
            {activeOrg && (
              memberships.length > 1 ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] hover:bg-[var(--surface-2)] text-left min-w-0"
                    >
                      <span className="font-semibold text-sm truncate max-w-[160px] sm:max-w-[240px]">
                        {activeOrg.name}
                      </span>
                      <span className="hidden sm:inline-block px-2 py-0.5 text-xs rounded-[8px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--ink-2)] capitalize">
                        {activeOrg.type}
                      </span>
                      <ChevronsUpDown className="w-3.5 h-3.5 text-[var(--ink-2)] shrink-0" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-64">
                    <DropdownMenuLabel>Switch workspace</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {memberships.map((m) => (
                      <DropdownMenuItem
                        key={m.id}
                        onClick={() => void switchOrg(m.orgId)}
                        className="flex items-center justify-between"
                      >
                        <div className="min-w-0">
                          <div className="font-medium truncate">{m.org.name}</div>
                          <div className="text-xs text-[var(--ink-2)] capitalize">
                            {m.org.type} · {m.role.replace("_", " ")}
                          </div>
                        </div>
                        {m.orgId === activeOrg.id && <Check className="w-4 h-4 text-[var(--primary)]" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-sm truncate max-w-[160px] sm:max-w-[260px]">
                    {activeOrg.name}
                  </span>
                  <span className="hidden sm:inline-block px-2 py-0.5 text-xs rounded-[8px] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--ink-2)] capitalize">
                    {activeOrg.type}
                  </span>
                </div>
              )
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 h-9 px-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] text-sm text-[var(--ink-2)] hover:text-[var(--ink)] transition-colors"
            >
              <Search className="w-4 h-4" />
              <span className="hidden sm:inline">Search...</span>
              <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[11px] rounded bg-[var(--surface-2)] border border-[var(--border)]">
                ⌘K
              </kbd>
            </button>

            {/* Notifications Bell */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Notifications"
                  className="relative h-9 w-9 rounded-[8px] border border-[var(--border)] flex items-center justify-center hover:bg-[var(--surface-2)]"
                >
                  <Bell className="w-4 h-4 text-[var(--ink-2)]" />
                  {notifData && notifData.unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--attention)]" />
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-sm font-semibold">Notifications</span>
                  {notifData && notifData.unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-xs text-[var(--primary)] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <DropdownMenuSeparator />
                <div className="max-h-80 overflow-y-auto">
                  {!notifData?.data.length ? (
                    <div className="p-4 text-center text-xs text-[var(--ink-2)]">
                      You're all caught up.
                    </div>
                  ) : (
                    notifData.data.slice(0, 10).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => void handleNotifClick(n)}
                        className={`w-full text-left px-3 py-2.5 border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-2)] ${
                          !n.readAt ? "bg-[var(--primary)]/5" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--ink)]">{n.title}</span>
                          {!n.readAt && (
                            <span className="w-2 h-2 rounded-full bg-[var(--attention)] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-[var(--ink-2)] mt-0.5 line-clamp-2">{n.body}</p>
                      </button>
                    ))
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-[8px] hover:bg-[var(--surface-2)]"
                >
                  <AvatarInitials name={user?.fullName || "U"} size="sm" />
                  <span className="hidden lg:inline text-sm font-medium max-w-[120px] truncate">
                    {user?.fullName}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="font-medium truncate">{user?.fullName}</div>
                  <div className="text-xs font-normal text-[var(--ink-2)] truncate">
                    {user?.email}
                  </div>
                  {activeMembership && (
                    <div className="text-[11px] font-medium text-[var(--primary)] capitalize mt-0.5">
                      {activeMembership.role.replace("_", " ")}
                    </div>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/app/settings/account")}>
                  <Settings className="w-4 h-4 mr-2" /> Account settings
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => toggleTheme?.()}>
                  {theme === "dark" ? (
                    <>
                      <Sun className="w-4 h-4 mr-2" /> Switch to light theme
                    </>
                  ) : (
                    <>
                      <Moon className="w-4 h-4 mr-2" /> Switch to dark theme
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-[var(--danger)]">
                  <LogOut className="w-4 h-4 mr-2" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 sm:p-6 min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[var(--surface)] border-t border-[var(--border)] grid grid-cols-5 items-center"
      >
        {[
          { to: "/app", label: "Home", icon: LayoutDashboard, end: true },
          { to: "/app/inbox", label: "Inbox", icon: Inbox },
          { to: "/app/appointments", label: "Calendar", icon: Calendar },
          { to: "/app/customers", label: terminology.customerPlural, icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  isActive ? "text-[var(--primary)]" : "text-[var(--ink-2)]"
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[64px]">{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--ink-2)]"
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More sheet */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-[16px]">
          <SheetHeader>
            <SheetTitle>More sections</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-2 gap-2 mt-4">
            {[
              { to: "/app/calls", label: "Calls", icon: Phone },
              { to: "/app/analytics", label: "Analytics", icon: BarChart3 },
              { to: "/app/receptionist", label: "AI receptionist", icon: Bot },
              { to: "/app/reminders", label: "Reminders", icon: Clock },
              { to: "/app/services", label: "Services", icon: Briefcase },
              { to: "/app/team", label: "Team", icon: UserCheck },
              { to: "/app/activity", label: "Activity log", icon: Activity },
              { to: "/app/settings/business", label: "Settings", icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Button
                  key={item.to}
                  variant="outline"
                  className="justify-start gap-2 h-11"
                  onClick={() => {
                    setMoreOpen(false);
                    navigate(item.to);
                  }}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>

      {/* Global Search Command Dialog (Cmd+K) */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>Search workspace</DialogTitle>
          </DialogHeader>
          <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--border)]">
            <Search className="w-4 h-4 text-[var(--ink-2)]" />
            <input
              autoFocus
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={`Search ${terminology.customerPlural.toLowerCase()}, appointments, or conversations...`}
              className="flex-1 bg-transparent text-sm outline-none text-[var(--ink)] placeholder:text-[var(--ink-2)]"
            />
          </div>
          <div className="max-h-96 overflow-y-auto p-3 space-y-4">
            {searchQ.trim().length < 2 ? (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[var(--ink-2)] px-2">Quick actions</div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate("/app/appointments?book=1");
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[8px] text-sm hover:bg-[var(--surface-2)] flex items-center gap-2"
                >
                  <Calendar className="w-4 h-4 text-[var(--primary)]" /> Book a new appointment
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate("/app/calls?simulate=1");
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[8px] text-sm hover:bg-[var(--surface-2)] flex items-center gap-2"
                >
                  <Phone className="w-4 h-4 text-[var(--primary)]" /> Simulate an incoming call
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate("/app/receptionist");
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-[8px] text-sm hover:bg-[var(--surface-2)] flex items-center gap-2"
                >
                  <Bot className="w-4 h-4 text-[var(--primary)]" /> Test AI receptionist
                </button>
              </div>
            ) : (
              <>
                {searchResults?.customers.length ? (
                  <div>
                    <div className="text-xs font-medium text-[var(--ink-2)] px-2 mb-1">
                      {terminology.customerPlural}
                    </div>
                    {searchResults.customers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/app/customers/${c.id}`);
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-[8px] text-sm hover:bg-[var(--surface-2)] flex justify-between"
                      >
                        <span className="font-medium">{c.fullName}</span>
                        <span className="text-xs text-[var(--ink-2)] tabular-nums">{c.phone}</span>
                      </button>
                    ))}
                  </div>
                ) : null}

                {searchResults?.appointments.length ? (
                  <div>
                    <div className="text-xs font-medium text-[var(--ink-2)] px-2 mb-1">
                      Appointments
                    </div>
                    {searchResults.appointments.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate("/app/appointments");
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-[8px] text-sm hover:bg-[var(--surface-2)] flex items-center justify-between gap-2"
                      >
                        <div className="truncate">
                          <span className="font-medium">{a.customerName}</span> · {a.serviceName}
                          <div className="text-xs text-[var(--ink-2)]">
                            {formatDateTimeInTz(a.startsAt, activeOrg?.timezone)}
                          </div>
                        </div>
                        <StatusPill status={a.status} />
                      </button>
                    ))}
                  </div>
                ) : null}

                {searchResults?.conversations.length ? (
                  <div>
                    <div className="text-xs font-medium text-[var(--ink-2)] px-2 mb-1">
                      Conversations
                    </div>
                    {searchResults.conversations.map((cv) => (
                      <button
                        key={cv.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/app/inbox/${cv.id}`);
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-[8px] text-sm hover:bg-[var(--surface-2)]"
                      >
                        <div className="font-medium">{cv.customerName || "Visitor"}</div>
                        <div className="text-xs text-[var(--ink-2)] truncate">
                          {cv.lastMessagePreview}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : null}

                {searchResults &&
                  !searchResults.customers.length &&
                  !searchResults.appointments.length &&
                  !searchResults.conversations.length && (
                    <div className="py-6 text-center text-sm text-[var(--ink-2)]">
                      No matches found for "{searchQ}".
                    </div>
                  )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
