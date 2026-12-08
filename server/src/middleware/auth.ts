/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import { and, eq, gt, isNull } from "drizzle-orm";
import {
  SESSION_COOKIE_NAME,
  hasPermission,
  type MemberRole,
  type PermissionKey,
} from "../../../shared/constants";
import { getDb, schema } from "../db";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  isPlatformAdmin: boolean;
  themePreference: "light" | "dark" | "system";
}

export interface AuthMembership {
  id: string;
  orgId: string;
  role: MemberRole;
  staffId: string | null;
  status: "active" | "invited" | "disabled";
}

export interface AuthOrg {
  id: string;
  name: string;
  slug: string;
  type: "clinic" | "salon" | "gym";
  timezone: string;
  isDemo: boolean;
  onboardingCompletedAt: Date | null;
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      sessionId?: string;
      user?: AuthUser;
      org?: AuthOrg;
      membership?: AuthMembership;
    }
  }
}

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

function isHttpsRequest(req: Request): boolean {
  const proto = req.headers["x-forwarded-proto"];
  if (typeof proto === "string") {
    return proto.split(",")[0].trim().toLowerCase() === "https";
  }
  return req.protocol === "https";
}

export function setSessionCookie(req: Request, res: Response, rawToken: string) {
  const secure = isHttpsRequest(req);
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure,
    // Manus Preview embeds the HTTPS site in a cross-site iframe, requiring SameSite=None; Secure.
    sameSite: secure ? "none" : "lax",
    path: "/",
    maxAge: 14 * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(req: Request, res: Response) {
  const secure = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/",
  });
}

export function csrfGuard(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return next();
  }
  // Public chat and auth endpoints from same origin still send X-Requested-With from our client,
  // and we allow API tests or same-origin JSON requests.
  const xrw = req.headers["x-requested-with"];
  if (!xrw) {
    return res.status(403).json({
      error: {
        code: "CSRF_HEADER_REQUIRED",
        message: "Missing required X-Requested-With header.",
      },
    });
  }
  return next();
}

export async function attachSession(req: Request, _res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== "string") {
      return next();
    }

    const db = getDb();
    const tokenHash = hashToken(rawToken);
    const now = new Date();

    const rows = await db
      .select({
        session: schema.sessions,
        user: schema.users,
      })
      .from(schema.sessions)
      .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
      .where(
        and(
          eq(schema.sessions.tokenHash, tokenHash),
          isNull(schema.sessions.revokedAt),
          gt(schema.sessions.expiresAt, now)
        )
      )
      .limit(1);

    if (rows.length === 0) {
      return next();
    }

    const { session, user } = rows[0];
    req.sessionId = session.id;
    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isPlatformAdmin: user.isPlatformAdmin,
      themePreference: user.themePreference,
    };

    // Sliding renewal if lastSeenAt is older than 1 hour
    if (now.getTime() - new Date(session.lastSeenAt).getTime() > 3600_000) {
      const newExpiry = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      await db
        .update(schema.sessions)
        .set({ lastSeenAt: now, expiresAt: newExpiry })
        .where(eq(schema.sessions.id, session.id));
    }

    // Resolve active organisation and membership
    if (session.activeOrgId) {
      const memRows = await db
        .select({
          membership: schema.memberships,
          org: schema.organizations,
        })
        .from(schema.memberships)
        .innerJoin(schema.organizations, eq(schema.memberships.orgId, schema.organizations.id))
        .where(
          and(
            eq(schema.memberships.userId, user.id),
            eq(schema.memberships.orgId, session.activeOrgId),
            eq(schema.memberships.status, "active")
          )
        )
        .limit(1);

      if (memRows.length > 0) {
        req.membership = {
          id: memRows[0].membership.id,
          orgId: memRows[0].membership.orgId,
          role: memRows[0].membership.role,
          staffId: memRows[0].membership.staffId,
          status: memRows[0].membership.status,
        };
        req.org = {
          id: memRows[0].org.id,
          name: memRows[0].org.name,
          slug: memRows[0].org.slug,
          type: memRows[0].org.type,
          timezone: memRows[0].org.timezone,
          isDemo: memRows[0].org.isDemo,
          onboardingCompletedAt: memRows[0].org.onboardingCompletedAt,
        };
      }
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      error: { code: "UNAUTHORIZED", message: "Please sign in to continue." },
    });
  }
  return next();
}

export function requireOrg(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      error: { code: "UNAUTHORIZED", message: "Please sign in to continue." },
    });
  }
  if (!req.org || !req.membership) {
    return res.status(403).json({
      error: {
        code: "NO_ACTIVE_ORG",
        message: "Select an organisation workspace to access this page.",
      },
    });
  }
  return next();
}

export function requireRole(...roles: MemberRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !req.membership) {
      return res.status(401).json({
        error: { code: "UNAUTHORIZED", message: "Please sign in to continue." },
      });
    }
    if (!roles.includes(req.membership.role)) {
      return res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "Your role does not have permission to perform this action.",
        },
      });
    }
    return next();
  };
}

export function requirePermission(permission: PermissionKey) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: { code: "UNAUTHORIZED", message: "Please sign in to continue." },
      });
    }
    if (!hasPermission(req.membership?.role, req.user.isPlatformAdmin, permission)) {
      return res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "Your role does not have permission to perform this action.",
        },
      });
    }
    return next();
  };
}

export function requirePlatformAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      error: { code: "UNAUTHORIZED", message: "Please sign in to continue." },
    });
  }
  if (!req.user.isPlatformAdmin) {
    return res.status(403).json({
      error: {
        code: "ADMIN_REQUIRED",
        message: "Platform administrator access is required.",
      },
    });
  }
  return next();
}

export async function writeAuditLog(params: {
  orgId?: string | null;
  actorUserId?: string | null;
  actorType: "user" | "ai" | "system";
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}) {
  try {
    const db = getDb();
    await db.insert(schema.auditLogs).values({
      id: crypto.randomUUID(),
      orgId: params.orgId ?? null,
      actorUserId: params.actorUserId ?? null,
      actorType: params.actorType,
      action: params.action,
      targetType: params.targetType ?? null,
      targetId: params.targetId ?? null,
      metadata: params.metadata ?? null,
      ip: params.ip ?? null,
    });
  } catch {
    // non-fatal audit log error
  }
}

export async function notifyOrgRoles(params: {
  orgId: string;
  roles: MemberRole[];
  type: "needs_human" | "ai_booking" | "cancellation" | "no_show" | "invitation_accepted";
  title: string;
  body: string;
  link?: string;
}) {
  try {
    const db = getDb();
    const members = await db
      .select()
      .from(schema.memberships)
      .where(and(eq(schema.memberships.orgId, params.orgId), eq(schema.memberships.status, "active")));

    const targets = members.filter((m) => params.roles.includes(m.role));
    if (targets.length === 0) return;

    await db.insert(schema.notifications).values(
      targets.map((m) => ({
        id: crypto.randomUUID(),
        orgId: params.orgId,
        userId: m.userId,
        type: params.type,
        title: params.title,
        body: params.body,
        link: params.link ?? null,
      }))
    );
  } catch {
    // non-fatal notification error
  }
}
