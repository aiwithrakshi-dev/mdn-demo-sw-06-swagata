/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { createContext, useContext } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { MemberRole, OrgType, PermissionKey } from "../../../shared/constants";
import { getTerminology, hasPermission } from "../../../shared/constants";
import { apiFetch } from "../lib/api";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  isPlatformAdmin: boolean;
  themePreference: "light" | "dark" | "system";
}

export interface OrgSummary {
  id: string;
  name: string;
  slug: string;
  type: OrgType;
  timezone: string;
  isDemo: boolean;
  onboardingCompletedAt: string | null;
}

export interface MembershipSummary {
  id: string;
  orgId: string;
  role: MemberRole;
  staffId: string | null;
  org: OrgSummary;
}

interface MeResponse {
  authenticated: boolean;
  user: AuthUser | null;
  memberships: MembershipSummary[];
  activeOrg: OrgSummary | null;
  activeMembership: { id: string; orgId: string; role: MemberRole; staffId: string | null } | null;
  demoMode: boolean;
}

interface AuthContextValue {
  loading: boolean;
  authenticated: boolean;
  user: AuthUser | null;
  memberships: MembershipSummary[];
  activeOrg: OrgSummary | null;
  activeMembership: MeResponse["activeMembership"];
  demoMode: boolean;
  terminology: ReturnType<typeof getTerminology>;
  can: (permission: PermissionKey) => boolean;
  switchOrg: (orgId: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery<MeResponse>({
    queryKey: ["auth", "me"],
    queryFn: () => apiFetch<MeResponse>("/api/v1/auth/me"),
    staleTime: 30_000,
    retry: false,
  });

  const user = data?.user ?? null;
  const activeOrg = data?.activeOrg ?? null;
  const activeMembership = data?.activeMembership ?? null;

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["auth", "me"] });
  };

  const switchOrg = async (orgId: string) => {
    await apiFetch("/api/v1/auth/switch-org", { method: "POST", json: { orgId } });
    await qc.invalidateQueries();
  };

  const logout = async () => {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    qc.clear();
    await qc.invalidateQueries({ queryKey: ["auth", "me"] });
  };

  const can = (permission: PermissionKey) =>
    hasPermission(activeMembership?.role, Boolean(user?.isPlatformAdmin), permission);

  return (
    <AuthContext.Provider
      value={{
        loading: isLoading,
        authenticated: Boolean(data?.authenticated),
        user,
        memberships: data?.memberships ?? [],
        activeOrg,
        activeMembership,
        demoMode: data?.demoMode ?? true,
        terminology: getTerminology(activeOrg?.type),
        can,
        switchOrg,
        logout,
        refresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
