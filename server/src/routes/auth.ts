/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { and, desc, eq, gt, isNull, ne } from "drizzle-orm";
import {
  acceptInviteSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "../../../shared/schemas";
import { SimulatedEmail } from "../channels";
import { config } from "../config";
import { getDb, schema } from "../db";
import { provisionNewOrganizationDefaults } from "../db/defaults";
import {
  clearSessionCookie,
  generateToken,
  hashToken,
  notifyOrgRoles,
  requireAuth,
  setSessionCookie,
  writeAuditLog,
} from "../middleware/auth";

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.NODE_ENV === "test" ? 1000 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: "RATE_LIMITED", message: "Too many sign-in attempts. Please wait a few minutes." } },
});

const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: config.NODE_ENV === "test" ? 1000 : 10,
  message: { error: { code: "RATE_LIMITED", message: "Too many sign-up attempts. Try again later." } },
});

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${base || "workspace"}-${crypto.randomBytes(2).toString("hex")}`;
}

async function createSessionForUser(params: {
  userId: string;
  activeOrgId: string | null;
  userAgent?: string;
  ip?: string;
}) {
  const db = getDb();
  const rawToken = generateToken(32);
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const id = crypto.randomUUID();

  await db.insert(schema.sessions).values({
    id,
    userId: params.userId,
    tokenHash,
    activeOrgId: params.activeOrgId,
    userAgent: params.userAgent?.slice(0, 490) ?? null,
    ip: params.ip?.slice(0, 60) ?? null,
    expiresAt,
    lastSeenAt: now,
  });

  return { id, rawToken };
}

authRouter.post("/signup", signupLimiter, async (req, res, next) => {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Please check the form fields.",
          fields: parsed.error.flatten().fieldErrors,
        },
      });
    }

    const { fullName, email, password, businessName, businessType } = parsed.data;
    const db = getDb();

    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);
    if (existing.length > 0) {
      return res.status(409).json({
        error: {
          code: "EMAIL_EXISTS",
          message: "An account with this email already exists. Try signing in instead.",
          fields: { email: ["Email already registered"] },
        },
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const userId = crypto.randomUUID();
    const orgId = crypto.randomUUID();
    const slug = slugify(businessName);

    await db.insert(schema.users).values({
      id: userId,
      email,
      passwordHash,
      fullName,
      isPlatformAdmin: false,
      lastLoginAt: new Date(),
    });

    await db.insert(schema.organizations).values({
      id: orgId,
      name: businessName,
      slug,
      type: businessType,
      timezone: config.DEFAULT_TIMEZONE,
      isDemo: false,
      onboardingCompletedAt: null,
    });

    await db.insert(schema.memberships).values({
      id: crypto.randomUUID(),
      orgId,
      userId,
      role: "owner",
      status: "active",
    });

    await provisionNewOrganizationDefaults({
      orgId,
      orgName: businessName,
      type: businessType,
      ownerName: fullName,
    });

    const { rawToken } = await createSessionForUser({
      userId,
      activeOrgId: orgId,
      userAgent: req.headers["user-agent"],
      ip: req.ip,
    });
    setSessionCookie(req, res, rawToken);

    await writeAuditLog({
      orgId,
      actorUserId: userId,
      actorType: "user",
      action: "auth.signup",
      targetType: "organization",
      targetId: orgId,
      ip: req.ip,
    });

    return res.status(201).json({
      user: { id: userId, email, fullName, isPlatformAdmin: false, themePreference: "light" },
      org: { id: orgId, name: businessName, slug, type: businessType, isDemo: false, onboardingCompletedAt: null },
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Enter a valid email and password.",
          fields: parsed.error.flatten().fieldErrors,
        },
      });
    }

    const { email, password } = parsed.data;
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);

    if (rows.length === 0) {
      return res.status(401).json({
        error: { code: "INVALID_CREDENTIALS", message: "Incorrect email or password." },
      });
    }

    const user = rows[0];
    const now = new Date();
    if (user.lockedUntil && new Date(user.lockedUntil) > now) {
      return res.status(423).json({
        error: {
          code: "ACCOUNT_LOCKED",
          message: "Too many attempts. Try again in 15 minutes.",
        },
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      const nextCount = user.failedLoginCount + 1;
      const shouldLock = nextCount >= 5;
      const lockedUntil = shouldLock ? new Date(now.getTime() + 15 * 60_000) : null;
      await db
        .update(schema.users)
        .set({
          failedLoginCount: nextCount,
          lockedUntil,
        })
        .where(eq(schema.users.id, user.id));

      await writeAuditLog({
        actorUserId: user.id,
        actorType: "user",
        action: "auth.login_failed",
        metadata: { email, attempts: nextCount, locked: shouldLock },
        ip: req.ip,
      });

      if (shouldLock) {
        return res.status(423).json({
          error: {
            code: "ACCOUNT_LOCKED",
            message: "Too many attempts. Try again in 15 minutes.",
          },
        });
      }
      return res.status(401).json({
        error: { code: "INVALID_CREDENTIALS", message: "Incorrect email or password." },
      });
    }

    // Successful login: reset counters
    await db
      .update(schema.users)
      .set({ failedLoginCount: 0, lockedUntil: null, lastLoginAt: now })
      .where(eq(schema.users.id, user.id));

    const mems = await db
      .select()
      .from(schema.memberships)
      .where(and(eq(schema.memberships.userId, user.id), eq(schema.memberships.status, "active")));

    const activeOrgId = mems[0]?.orgId ?? null;
    const { rawToken } = await createSessionForUser({
      userId: user.id,
      activeOrgId,
      userAgent: req.headers["user-agent"],
      ip: req.ip,
    });
    setSessionCookie(req, res, rawToken);

    await writeAuditLog({
      orgId: activeOrgId,
      actorUserId: user.id,
      actorType: "user",
      action: "auth.login_success",
      ip: req.ip,
    });

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        isPlatformAdmin: user.isPlatformAdmin,
        themePreference: user.themePreference,
      },
      activeOrgId,
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    if (req.sessionId) {
      const db = getDb();
      await db
        .update(schema.sessions)
        .set({ revokedAt: new Date() })
        .where(eq(schema.sessions.id, req.sessionId));
    }
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

authRouter.get("/me", async (req, res, next) => {
  try {
    if (!req.user) {
      return res.json({
        authenticated: false,
        user: null,
        memberships: [],
        activeOrg: null,
        activeMembership: null,
        demoMode: config.DEMO_MODE,
      });
    }

    const db = getDb();
    const memRows = await db
      .select({
        membership: schema.memberships,
        org: schema.organizations,
      })
      .from(schema.memberships)
      .innerJoin(schema.organizations, eq(schema.memberships.orgId, schema.organizations.id))
      .where(and(eq(schema.memberships.userId, req.user.id), eq(schema.memberships.status, "active")));

    return res.json({
      authenticated: true,
      user: req.user,
      memberships: memRows.map((r) => ({
        id: r.membership.id,
        orgId: r.membership.orgId,
        role: r.membership.role,
        staffId: r.membership.staffId,
        org: {
          id: r.org.id,
          name: r.org.name,
          slug: r.org.slug,
          type: r.org.type,
          timezone: r.org.timezone,
          isDemo: r.org.isDemo,
          onboardingCompletedAt: r.org.onboardingCompletedAt,
        },
      })),
      activeOrg: req.org ?? null,
      activeMembership: req.membership ?? null,
      demoMode: config.DEMO_MODE,
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/switch-org", requireAuth, async (req, res, next) => {
  try {
    const orgId = String(req.body?.orgId || "");
    const db = getDb();
    const mem = await db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.userId, req.user!.id),
          eq(schema.memberships.orgId, orgId),
          eq(schema.memberships.status, "active")
        )
      )
      .limit(1);

    if (mem.length === 0) {
      return res.status(403).json({
        error: { code: "FORBIDDEN", message: "You do not have access to that organisation." },
      });
    }

    await db
      .update(schema.sessions)
      .set({ activeOrgId: orgId })
      .where(eq(schema.sessions.id, req.sessionId!));

    return res.json({ ok: true, activeOrgId: orgId });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/forgot-password", async (req, res, next) => {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Enter a valid email address." },
      });
    }
    const db = getDb();
    const users = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, parsed.data.email))
      .limit(1);

    let demoResetPath: string | undefined;
    if (users[0]) {
      const rawToken = generateToken(24);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60_000);
      await db.insert(schema.passwordResetTokens).values({
        id: crypto.randomUUID(),
        userId: users[0].id,
        tokenHash,
        expiresAt,
      });

      demoResetPath = `/reset-password/${rawToken}`;
      await SimulatedEmail.send({
        orgId: null,
        channel: "email",
        to: users[0].email,
        subject: "Reset your Swagata Desk password",
        body: `Use this link within 30 minutes to set a new password: ${config.APP_URL}${demoResetPath}`,
        relatedType: "password_reset",
        relatedId: users[0].id,
      });
    }

    return res.json({
      ok: true,
      message: "If an account exists for that email, a reset link has been sent.",
      ...(config.DEMO_MODE && demoResetPath ? { demoResetUrl: demoResetPath } : {}),
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/reset-password", async (req, res, next) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Please provide a valid password.",
          fields: parsed.error.flatten().fieldErrors,
        },
      });
    }

    const db = getDb();
    const tokenHash = hashToken(parsed.data.token);
    const now = new Date();

    const rows = await db
      .select()
      .from(schema.passwordResetTokens)
      .where(
        and(
          eq(schema.passwordResetTokens.tokenHash, tokenHash),
          isNull(schema.passwordResetTokens.usedAt),
          gt(schema.passwordResetTokens.expiresAt, now)
        )
      )
      .limit(1);

    if (rows.length === 0) {
      return res.status(400).json({
        error: {
          code: "INVALID_TOKEN",
          message: "This reset link has expired or already been used. Request a new one.",
        },
      });
    }

    const prt = rows[0];
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);

    await db
      .update(schema.users)
      .set({ passwordHash, failedLoginCount: 0, lockedUntil: null })
      .where(eq(schema.users.id, prt.userId));

    await db
      .update(schema.passwordResetTokens)
      .set({ usedAt: now })
      .where(eq(schema.passwordResetTokens.id, prt.id));

    await db
      .update(schema.sessions)
      .set({ revokedAt: now })
      .where(eq(schema.sessions.userId, prt.userId));

    return res.json({ ok: true, message: "Password updated. You can now sign in." });
  } catch (err) {
    return next(err);
  }
});

authRouter.get("/invitations/:token", async (req, res, next) => {
  try {
    const db = getDb();
    const tokenHash = hashToken(req.params.token);
    const now = new Date();
    const rows = await db
      .select({
        inv: schema.invitations,
        org: schema.organizations,
      })
      .from(schema.invitations)
      .innerJoin(schema.organizations, eq(schema.invitations.orgId, schema.organizations.id))
      .where(
        and(
          eq(schema.invitations.tokenHash, tokenHash),
          isNull(schema.invitations.acceptedAt),
          gt(schema.invitations.expiresAt, now)
        )
      )
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({
        error: { code: "INVALID_INVITE", message: "This invitation is invalid or has expired." },
      });
    }

    return res.json({
      email: rows[0].inv.email,
      role: rows[0].inv.role,
      orgName: rows[0].org.name,
      orgType: rows[0].org.type,
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/invitations/accept", async (req, res, next) => {
  try {
    const parsed = acceptInviteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Please check your name and password.",
          fields: parsed.error.flatten().fieldErrors,
        },
      });
    }

    const db = getDb();
    const tokenHash = hashToken(parsed.data.token);
    const now = new Date();
    const rows = await db
      .select()
      .from(schema.invitations)
      .where(
        and(
          eq(schema.invitations.tokenHash, tokenHash),
          isNull(schema.invitations.acceptedAt),
          gt(schema.invitations.expiresAt, now)
        )
      )
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({
        error: { code: "INVALID_INVITE", message: "This invitation is invalid or has expired." },
      });
    }

    const inv = rows[0];
    const existingUsers = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, inv.email))
      .limit(1);

    let userId: string;
    if (existingUsers[0]) {
      userId = existingUsers[0].id;
    } else {
      userId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(parsed.data.password, 12);
      await db.insert(schema.users).values({
        id: userId,
        email: inv.email,
        passwordHash,
        fullName: parsed.data.fullName,
        isPlatformAdmin: false,
        emailVerifiedAt: now,
      });
    }

    await db
      .insert(schema.memberships)
      .values({
        id: crypto.randomUUID(),
        orgId: inv.orgId,
        userId,
        role: inv.role,
        status: "active",
      })
      .onDuplicateKeyUpdate({ set: { role: inv.role, status: "active" } });

    await db
      .update(schema.invitations)
      .set({ acceptedAt: now })
      .where(eq(schema.invitations.id, inv.id));

    const { rawToken } = await createSessionForUser({
      userId,
      activeOrgId: inv.orgId,
      userAgent: req.headers["user-agent"],
      ip: req.ip,
    });
    setSessionCookie(req, res, rawToken);

    await notifyOrgRoles({
      orgId: inv.orgId,
      roles: ["owner"],
      type: "invitation_accepted",
      title: "Team invitation accepted",
      body: `${parsed.data.fullName} joined as ${inv.role.replace("_", " ")}.`,
      link: "/app/team",
    });

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

authRouter.get("/sessions", requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const list = await db
      .select({
        id: schema.sessions.id,
        userAgent: schema.sessions.userAgent,
        ip: schema.sessions.ip,
        lastSeenAt: schema.sessions.lastSeenAt,
        createdAt: schema.sessions.createdAt,
        expiresAt: schema.sessions.expiresAt,
      })
      .from(schema.sessions)
      .where(
        and(
          eq(schema.sessions.userId, req.user!.id),
          isNull(schema.sessions.revokedAt),
          gt(schema.sessions.expiresAt, new Date())
        )
      )
      .orderBy(desc(schema.sessions.lastSeenAt));

    return res.json({
      data: list.map((s) => ({ ...s, isCurrent: s.id === req.sessionId })),
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/sessions/revoke-others", requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .update(schema.sessions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(schema.sessions.userId, req.user!.id),
          ne(schema.sessions.id, req.sessionId!),
          isNull(schema.sessions.revokedAt)
        )
      );
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

authRouter.patch("/account", requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const updates: Record<string, unknown> = {};
    if (typeof req.body?.fullName === "string" && req.body.fullName.trim().length >= 2) {
      updates.fullName = req.body.fullName.trim();
    }
    if (["light", "dark", "system"].includes(req.body?.themePreference)) {
      updates.themePreference = req.body.themePreference;
    }
    if (Object.keys(updates).length > 0) {
      await db.update(schema.users).set(updates).where(eq(schema.users.id, req.user!.id));
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});
