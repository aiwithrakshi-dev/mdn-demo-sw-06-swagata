/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import { Router } from "express";
import { and, asc, eq, gte, inArray, isNull } from "drizzle-orm";
import {
  createInvitationSchema,
  createServiceSchema,
  createStaffSchema,
  updateServiceSchema,
  updateStaffSchema,
} from "../../../shared/schemas";
import { SimulatedEmail } from "../channels";
import { config } from "../config";
import { getDb, schema } from "../db";
import {
  generateToken,
  hashToken,
  requireOrg,
  requirePermission,
  requireRole,
  writeAuditLog,
} from "../middleware/auth";

export const teamRouter = Router();
export const servicesRouter = Router();

teamRouter.use(requireOrg);
servicesRouter.use(requireOrg);

// ============================================================================
// TEAM MEMBERS & INVITATIONS
// ============================================================================

teamRouter.get("/members", async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select({
        membership: schema.memberships,
        user: {
          id: schema.users.id,
          email: schema.users.email,
          fullName: schema.users.fullName,
          lastLoginAt: schema.users.lastLoginAt,
        },
      })
      .from(schema.memberships)
      .innerJoin(schema.users, eq(schema.memberships.userId, schema.users.id))
      .where(eq(schema.memberships.orgId, req.org!.id));

    return res.json({
      data: rows.map((r) => ({
        id: r.membership.id,
        role: r.membership.role,
        status: r.membership.status,
        staffId: r.membership.staffId,
        user: r.user,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

teamRouter.patch("/members/:id", requireRole("owner"), async (req, res, next) => {
  try {
    const db = getDb();
    const updates: Record<string, unknown> = {};
    if (["owner", "manager", "front_desk", "practitioner"].includes(req.body?.role)) {
      updates.role = req.body.role;
    }
    if (["active", "disabled"].includes(req.body?.status)) {
      updates.status = req.body.status;
    }
    if (req.body?.staffId !== undefined) {
      updates.staffId = req.body.staffId || null;
    }

    await db
      .update(schema.memberships)
      .set(updates)
      .where(
        and(eq(schema.memberships.orgId, req.org!.id), eq(schema.memberships.id, req.params.id))
      );

    await writeAuditLog({
      orgId: req.org!.id,
      actorUserId: req.user!.id,
      actorType: "user",
      action: "member.role_changed",
      targetType: "membership",
      targetId: req.params.id,
      metadata: updates,
      ip: req.ip,
    });

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

teamRouter.get("/invitations", requireRole("owner", "manager"), async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.invitations)
      .where(
        and(eq(schema.invitations.orgId, req.org!.id), isNull(schema.invitations.acceptedAt))
      );
    return res.json({ data: rows });
  } catch (err) {
    return next(err);
  }
});

teamRouter.post("/invitations", requireRole("owner"), async (req, res, next) => {
  try {
    const parsed = createInvitationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Provide a valid email and role." },
      });
    }
    const db = getDb();
    const rawToken = generateToken(24);
    const tokenHash = hashToken(rawToken);
    const id = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 86_400_000);

    await db.insert(schema.invitations).values({
      id,
      orgId: req.org!.id,
      email: parsed.data.email,
      role: parsed.data.role,
      tokenHash,
      invitedBy: req.user!.id,
      expiresAt,
    });

    const invitePath = `/invite/${rawToken}`;
    await SimulatedEmail.send({
      orgId: req.org!.id,
      channel: "email",
      to: parsed.data.email,
      subject: `You're invited to ${req.org!.name} on Swagata Desk`,
      body: `Accept your invitation as ${parsed.data.role.replace("_", " ")}: ${config.APP_URL}${invitePath}`,
      relatedType: "invitation",
      relatedId: id,
    });

    await writeAuditLog({
      orgId: req.org!.id,
      actorUserId: req.user!.id,
      actorType: "user",
      action: "invitation.created",
      targetType: "invitation",
      targetId: id,
      metadata: { email: parsed.data.email, role: parsed.data.role },
      ip: req.ip,
    });

    return res.status(201).json({
      id,
      email: parsed.data.email,
      role: parsed.data.role,
      expiresAt,
      ...(config.DEMO_MODE ? { demoInviteUrl: invitePath } : {}),
    });
  } catch (err) {
    return next(err);
  }
});

teamRouter.delete("/invitations/:id", requireRole("owner"), async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .delete(schema.invitations)
      .where(
        and(eq(schema.invitations.orgId, req.org!.id), eq(schema.invitations.id, req.params.id))
      );
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// BOOKABLE STAFF
// ============================================================================

teamRouter.get("/staff", async (req, res, next) => {
  try {
    const db = getDb();
    const [staffRows, hoursRows, ssRows, timeOffRows] = await Promise.all([
      db
        .select()
        .from(schema.staff)
        .where(eq(schema.staff.orgId, req.org!.id))
        .orderBy(asc(schema.staff.sortOrder)),
      db.select().from(schema.staffHours).where(eq(schema.staffHours.orgId, req.org!.id)),
      db.select().from(schema.staffServices).where(eq(schema.staffServices.orgId, req.org!.id)),
      db.select().from(schema.staffTimeOff).where(eq(schema.staffTimeOff.orgId, req.org!.id)),
    ]);

    return res.json({
      data: staffRows.map((s) => ({
        ...s,
        hours: hoursRows.filter((h) => h.staffId === s.id),
        serviceIds: ssRows.filter((ss) => ss.staffId === s.id).map((ss) => ss.serviceId),
        timeOff: timeOffRows.filter((to) => to.staffId === s.id),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

teamRouter.post(
  "/staff",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const parsed = createStaffSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid staff details." },
        });
      }
      const db = getDb();
      const id = crypto.randomUUID();
      await db.insert(schema.staff).values({
        id,
        orgId: req.org!.id,
        fullName: parsed.data.fullName,
        title: parsed.data.title,
        languages: parsed.data.languages,
        isActive: parsed.data.isActive,
      });

      // Default staff hours matching org business hours
      const bh = await db
        .select()
        .from(schema.businessHours)
        .where(eq(schema.businessHours.orgId, req.org!.id));
      const openDays = bh.filter((h) => !h.isClosed && h.opensAt && h.closesAt);
      if (openDays.length > 0) {
        await db.insert(schema.staffHours).values(
          openDays.map((h) => ({
            id: crypto.randomUUID(),
            orgId: req.org!.id,
            staffId: id,
            weekday: h.weekday,
            startsAt: h.opensAt!,
            endsAt: h.closesAt!,
          }))
        );
      }

      if (parsed.data.serviceIds?.length) {
        await db.insert(schema.staffServices).values(
          parsed.data.serviceIds.map((serviceId) => ({
            orgId: req.org!.id,
            staffId: id,
            serviceId,
          }))
        );
      }

      return res.status(201).json({ id, ...parsed.data });
    } catch (err) {
      return next(err);
    }
  }
);

teamRouter.patch(
  "/staff/:id",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const parsed = updateStaffSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid staff update." },
        });
      }
      const db = getDb();
      const { serviceIds, ...fields } = parsed.data;
      if (Object.keys(fields).length > 0) {
        await db
          .update(schema.staff)
          .set(fields)
          .where(and(eq(schema.staff.orgId, req.org!.id), eq(schema.staff.id, req.params.id)));
      }
      if (serviceIds) {
        await db
          .delete(schema.staffServices)
          .where(
            and(
              eq(schema.staffServices.orgId, req.org!.id),
              eq(schema.staffServices.staffId, req.params.id)
            )
          );
        if (serviceIds.length > 0) {
          await db.insert(schema.staffServices).values(
            serviceIds.map((serviceId) => ({
              orgId: req.org!.id,
              staffId: req.params.id,
              serviceId,
            }))
          );
        }
      }
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

teamRouter.put(
  "/staff/:id/hours",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const hours = Array.isArray(req.body?.hours) ? req.body.hours : [];
      const db = getDb();
      await db
        .delete(schema.staffHours)
        .where(
          and(
            eq(schema.staffHours.orgId, req.org!.id),
            eq(schema.staffHours.staffId, req.params.id)
          )
        );
      if (hours.length > 0) {
        await db.insert(schema.staffHours).values(
          hours.map((h: any) => ({
            id: crypto.randomUUID(),
            orgId: req.org!.id,
            staffId: req.params.id,
            weekday: Number(h.weekday),
            startsAt: String(h.startsAt),
            endsAt: String(h.endsAt),
          }))
        );
      }
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

teamRouter.post(
  "/staff/:id/time-off",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const db = getDb();
      const id = crypto.randomUUID();
      await db.insert(schema.staffTimeOff).values({
        id,
        orgId: req.org!.id,
        staffId: req.params.id,
        startsAt: new Date(req.body.startsAt),
        endsAt: new Date(req.body.endsAt),
        reason: req.body.reason || null,
      });
      return res.status(201).json({ id });
    } catch (err) {
      return next(err);
    }
  }
);

teamRouter.delete(
  "/staff/:id/time-off/:timeOffId",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const db = getDb();
      await db
        .delete(schema.staffTimeOff)
        .where(
          and(
            eq(schema.staffTimeOff.orgId, req.org!.id),
            eq(schema.staffTimeOff.id, req.params.timeOffId)
          )
        );
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

// ============================================================================
// SERVICES CRUD & REORDER
// ============================================================================

servicesRouter.get("/", async (req, res, next) => {
  try {
    const db = getDb();
    const [svcRows, ssRows] = await Promise.all([
      db
        .select()
        .from(schema.services)
        .where(and(eq(schema.services.orgId, req.org!.id), isNull(schema.services.deletedAt)))
        .orderBy(asc(schema.services.sortOrder)),
      db.select().from(schema.staffServices).where(eq(schema.staffServices.orgId, req.org!.id)),
    ]);

    return res.json({
      data: svcRows.map((s) => ({
        ...s,
        staffIds: ssRows.filter((ss) => ss.serviceId === s.id).map((ss) => ss.staffId),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

servicesRouter.post(
  "/",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const parsed = createServiceSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Please check service details.",
            fields: parsed.error.flatten().fieldErrors,
          },
        });
      }
      const db = getDb();
      const id = crypto.randomUUID();
      const { staffIds, ...fields } = parsed.data;
      await db.insert(schema.services).values({
        id,
        orgId: req.org!.id,
        ...fields,
      });

      if (staffIds?.length) {
        await db.insert(schema.staffServices).values(
          staffIds.map((staffId) => ({
            orgId: req.org!.id,
            staffId,
            serviceId: id,
          }))
        );
      }

      await writeAuditLog({
        orgId: req.org!.id,
        actorUserId: req.user!.id,
        actorType: "user",
        action: "service.created",
        targetType: "service",
        targetId: id,
        metadata: { name: fields.name },
        ip: req.ip,
      });

      return res.status(201).json({ id, ...fields, staffIds: staffIds ?? [] });
    } catch (err) {
      return next(err);
    }
  }
);

servicesRouter.patch(
  "/:id",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const parsed = updateServiceSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid service update." },
        });
      }
      const db = getDb();
      const existing = await db
        .select()
        .from(schema.services)
        .where(
          and(
            eq(schema.services.orgId, req.org!.id),
            eq(schema.services.id, req.params.id),
            isNull(schema.services.deletedAt)
          )
        )
        .limit(1);
      if (existing.length === 0) {
        return res.status(404).json({
          error: { code: "NOT_FOUND", message: "Service not found." },
        });
      }

      const { staffIds, ...fields } = parsed.data;
      if (Object.keys(fields).length > 0) {
        await db
          .update(schema.services)
          .set(fields)
          .where(
            and(eq(schema.services.orgId, req.org!.id), eq(schema.services.id, req.params.id))
          );
      }

      if (staffIds) {
        await db
          .delete(schema.staffServices)
          .where(
            and(
              eq(schema.staffServices.orgId, req.org!.id),
              eq(schema.staffServices.serviceId, req.params.id)
            )
          );
        if (staffIds.length > 0) {
          await db.insert(schema.staffServices).values(
            staffIds.map((staffId) => ({
              orgId: req.org!.id,
              staffId,
              serviceId: req.params.id,
            }))
          );
        }
      }

      await writeAuditLog({
        orgId: req.org!.id,
        actorUserId: req.user!.id,
        actorType: "user",
        action: "service.updated",
        targetType: "service",
        targetId: req.params.id,
        metadata: fields,
        ip: req.ip,
      });

      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

servicesRouter.post(
  "/reorder",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
      const db = getDb();
      for (let i = 0; i < ids.length; i++) {
        await db
          .update(schema.services)
          .set({ sortOrder: i })
          .where(and(eq(schema.services.orgId, req.org!.id), eq(schema.services.id, ids[i])));
      }
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

servicesRouter.delete(
  "/:id",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const db = getDb();
      // Guard against future active appointments
      const future = await db
        .select({ id: schema.appointments.id })
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.orgId, req.org!.id),
            eq(schema.appointments.serviceId, req.params.id),
            gte(schema.appointments.startsAt, new Date()),
            inArray(schema.appointments.status, ["booked", "confirmed", "checked_in"])
          )
        )
        .limit(1);

      if (future.length > 0) {
        return res.status(409).json({
          error: {
            code: "HAS_FUTURE_APPOINTMENTS",
            message: "This service has upcoming appointments. Turn off online booking instead or reschedule them first.",
          },
        });
      }

      await db
        .update(schema.services)
        .set({ deletedAt: new Date() })
        .where(
          and(eq(schema.services.orgId, req.org!.id), eq(schema.services.id, req.params.id))
        );

      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);
