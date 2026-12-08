/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import { Router } from "express";
import { and, asc, desc, eq, gte, inArray, isNull, like, lt, ne, or, sql } from "drizzle-orm";
import {
  formatDateTimeInTz,
  maskPhone,
  normalizeIndianPhone,
} from "../../../shared/constants";
import {
  createAppointmentSchema,
  createCustomerSchema,
  paginationQuerySchema,
  updateAppointmentSchema,
  updateAppointmentStatusSchema,
  updateCustomerSchema,
} from "../../../shared/schemas";
import { SimulatedWhatsApp } from "../channels";
import { getDb, schema } from "../db";
import {
  cancelRemindersForAppointment,
  scheduleRemindersForAppointment,
} from "../jobs/reminders";
import {
  notifyOrgRoles,
  requireOrg,
  requirePermission,
  writeAuditLog,
} from "../middleware/auth";
import { findSlots, isWithinBusinessHours } from "../receptionist/slotFinder";

export const customersRouter = Router();
export const appointmentsRouter = Router();

customersRouter.use(requireOrg);
appointmentsRouter.use(requireOrg);

// ============================================================================
// CUSTOMERS
// ============================================================================

customersRouter.get("/", async (req, res, next) => {
  try {
    const pq = paginationQuerySchema.parse(req.query);
    const db = getDb();
    const orgId = req.org!.id;
    const isFrontDesk = req.membership!.role === "front_desk";
    const isPractitioner = req.membership!.role === "practitioner";

    const conditions = [eq(schema.customers.orgId, orgId), isNull(schema.customers.deletedAt)];

    if (pq.q) {
      const pattern = `%${pq.q}%`;
      conditions.push(
        or(
          like(schema.customers.fullName, pattern),
          like(schema.customers.phone, pattern),
          like(schema.customers.email, pattern)
        )!
      );
    }

    // Practitioners only view customers who have appointments with them
    if (isPractitioner && req.membership!.staffId) {
      const ownAppts = await db
        .selectDistinct({ customerId: schema.appointments.customerId })
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.orgId, orgId),
            eq(schema.appointments.staffId, req.membership!.staffId)
          )
        );
      const ids = ownAppts.map((a) => a.customerId);
      if (ids.length === 0) {
        return res.json({ data: [], page: pq.page, pageSize: pq.pageSize, total: 0 });
      }
      conditions.push(inArray(schema.customers.id, ids));
    }

    const [{ total }] = await db
      .select({ total: sql<number>`count(*)` })
      .from(schema.customers)
      .where(and(...conditions));

    const orderCol =
      pq.sort === "visits_desc"
        ? desc(schema.customers.visitCount)
        : pq.sort === "recent"
          ? desc(schema.customers.lastVisitAt)
          : asc(schema.customers.fullName);

    const rows = await db
      .select()
      .from(schema.customers)
      .where(and(...conditions))
      .orderBy(orderCol)
      .limit(pq.pageSize)
      .offset((pq.page - 1) * pq.pageSize);

    return res.json({
      data: rows.map((c) => ({
        ...c,
        phone: isFrontDesk ? maskPhone(c.phone) : c.phone,
        phoneMasked: isFrontDesk,
      })),
      page: pq.page,
      pageSize: pq.pageSize,
      total: Number(total),
    });
  } catch (err) {
    return next(err);
  }
});

customersRouter.get("/:id", async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.customers)
      .where(
        and(
          eq(schema.customers.orgId, req.org!.id),
          eq(schema.customers.id, req.params.id),
          isNull(schema.customers.deletedAt)
        )
      )
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({
        error: { code: "NOT_FOUND", message: "Customer not found." },
      });
    }

    const [appts, convs, callsList] = await Promise.all([
      db
        .select({
          appt: schema.appointments,
          serviceName: schema.services.name,
          staffName: schema.staff.fullName,
        })
        .from(schema.appointments)
        .innerJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
        .innerJoin(schema.staff, eq(schema.appointments.staffId, schema.staff.id))
        .where(
          and(
            eq(schema.appointments.orgId, req.org!.id),
            eq(schema.appointments.customerId, req.params.id)
          )
        )
        .orderBy(desc(schema.appointments.startsAt))
        .limit(50),
      db
        .select()
        .from(schema.conversations)
        .where(
          and(
            eq(schema.conversations.orgId, req.org!.id),
            eq(schema.conversations.customerId, req.params.id)
          )
        )
        .orderBy(desc(schema.conversations.lastMessageAt))
        .limit(20),
      db
        .select()
        .from(schema.calls)
        .where(
          and(eq(schema.calls.orgId, req.org!.id), eq(schema.calls.customerId, req.params.id))
        )
        .orderBy(desc(schema.calls.startedAt))
        .limit(20),
    ]);

    return res.json({
      data: {
        ...rows[0],
        appointments: appts.map((a) => ({
          ...a.appt,
          serviceName: a.serviceName,
          staffName: a.staffName,
        })),
        conversations: convs,
        calls: callsList,
      },
    });
  } catch (err) {
    return next(err);
  }
});

customersRouter.post("/", requirePermission("customers_edit"), async (req, res, next) => {
  try {
    const parsed = createCustomerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Please check customer details.",
          fields: parsed.error.flatten().fieldErrors,
        },
      });
    }

    const normalized = normalizeIndianPhone(parsed.data.phone) || parsed.data.phone.trim();
    const db = getDb();
    const existing = await db
      .select({ id: schema.customers.id })
      .from(schema.customers)
      .where(
        and(eq(schema.customers.orgId, req.org!.id), eq(schema.customers.phone, normalized))
      )
      .limit(1);

    if (existing.length > 0) {
      return res.status(409).json({
        error: {
          code: "PHONE_EXISTS",
          message: "A customer with this phone number already exists.",
        },
      });
    }

    const id = crypto.randomUUID();
    await db.insert(schema.customers).values({
      id,
      orgId: req.org!.id,
      fullName: parsed.data.fullName,
      phone: normalized,
      email: parsed.data.email || null,
      preferredLanguage: parsed.data.preferredLanguage,
      notes: parsed.data.notes || null,
      tags: parsed.data.tags,
      reminderConsent: parsed.data.reminderConsent,
      source: parsed.data.source,
    });

    await writeAuditLog({
      orgId: req.org!.id,
      actorUserId: req.user!.id,
      actorType: "user",
      action: "customer.created",
      targetType: "customer",
      targetId: id,
      ip: req.ip,
    });

    const created = await db
      .select()
      .from(schema.customers)
      .where(eq(schema.customers.id, id))
      .limit(1);
    return res.status(201).json({ data: created[0] });
  } catch (err) {
    return next(err);
  }
});

customersRouter.patch("/:id", requirePermission("customers_edit"), async (req, res, next) => {
  try {
    const parsed = updateCustomerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid customer update." },
      });
    }
    const db = getDb();
    const existing = await db
      .select()
      .from(schema.customers)
      .where(
        and(
          eq(schema.customers.orgId, req.org!.id),
          eq(schema.customers.id, req.params.id),
          isNull(schema.customers.deletedAt)
        )
      )
      .limit(1);
    if (existing.length === 0) {
      return res.status(404).json({
        error: { code: "NOT_FOUND", message: "Customer not found." },
      });
    }

    const updates: Record<string, unknown> = { ...parsed.data };
    if (typeof updates.phone === "string") {
      updates.phone = normalizeIndianPhone(updates.phone) || updates.phone.trim();
    }
    if (updates.email === "") updates.email = null;

    await db
      .update(schema.customers)
      .set(updates)
      .where(and(eq(schema.customers.orgId, req.org!.id), eq(schema.customers.id, req.params.id)));

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

customersRouter.post("/bulk-tag", requirePermission("customers_edit"), async (req, res, next) => {
  try {
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const tag = String(req.body?.tag || "").trim();
    if (!ids.length || !tag) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Select customers and provide a tag." },
      });
    }
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.customers)
      .where(and(eq(schema.customers.orgId, req.org!.id), inArray(schema.customers.id, ids)));
    for (const c of rows) {
      const nextTags = Array.from(new Set([...(c.tags || []), tag]));
      await db
        .update(schema.customers)
        .set({ tags: nextTags })
        .where(eq(schema.customers.id, c.id));
    }
    return res.json({ ok: true, updated: rows.length });
  } catch (err) {
    return next(err);
  }
});

customersRouter.delete(
  "/:id",
  requirePermission("customers_delete_export"),
  async (req, res, next) => {
    try {
      const db = getDb();
      const existing = await db
        .select({ id: schema.customers.id })
        .from(schema.customers)
        .where(
          and(eq(schema.customers.orgId, req.org!.id), eq(schema.customers.id, req.params.id))
        )
        .limit(1);
      if (existing.length === 0) {
        return res.status(404).json({
          error: { code: "NOT_FOUND", message: "Customer not found." },
        });
      }
      await db
        .update(schema.customers)
        .set({ deletedAt: new Date() })
        .where(
          and(eq(schema.customers.orgId, req.org!.id), eq(schema.customers.id, req.params.id))
        );
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

// ============================================================================
// APPOINTMENTS & AVAILABILITY
// ============================================================================

appointmentsRouter.get("/availability", async (req, res, next) => {
  try {
    const serviceId = String(req.query.serviceId || "");
    const staffId = req.query.staffId ? String(req.query.staffId) : null;
    const dateStr = String(req.query.date || new Date().toISOString().slice(0, 10));

    if (!serviceId) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "serviceId is required." },
      });
    }

    const db = getDb();
    const orgId = req.org!.id;
    const [svcs, staffRows, bhRows, holRows, shRows, stoRows, ssRows, settingsRows] =
      await Promise.all([
        db
          .select()
          .from(schema.services)
          .where(and(eq(schema.services.orgId, orgId), eq(schema.services.id, serviceId)))
          .limit(1),
        db.select().from(schema.staff).where(eq(schema.staff.orgId, orgId)),
        db.select().from(schema.businessHours).where(eq(schema.businessHours.orgId, orgId)),
        db.select().from(schema.holidays).where(eq(schema.holidays.orgId, orgId)),
        db.select().from(schema.staffHours).where(eq(schema.staffHours.orgId, orgId)),
        db.select().from(schema.staffTimeOff).where(eq(schema.staffTimeOff.orgId, orgId)),
        db.select().from(schema.staffServices).where(eq(schema.staffServices.orgId, orgId)),
        db
          .select()
          .from(schema.receptionistSettings)
          .where(eq(schema.receptionistSettings.orgId, orgId))
          .limit(1),
      ]);

    const svc = svcs[0];
    if (!svc) {
      return res.status(404).json({
        error: { code: "NOT_FOUND", message: "Service not found." },
      });
    }

    const from = new Date(`${dateStr}T00:00:00+05:30`);
    const to = new Date(`${dateStr}T23:59:59+05:30`);
    const appts = await db
      .select()
      .from(schema.appointments)
      .where(
        and(
          eq(schema.appointments.orgId, orgId),
          gte(schema.appointments.endsAt, from),
          lt(schema.appointments.startsAt, to),
          inArray(schema.appointments.status, ["booked", "confirmed", "checked_in"])
        )
      );

    const slotRes = findSlots({
      timezone: req.org!.timezone,
      now: new Date(),
      serviceId: svc.id,
      durationMinutes: svc.durationMinutes,
      bufferMinutes: svc.bufferMinutes,
      staffId,
      from,
      to,
      minLeadMinutes: 0, // Staff booking dialog can book same-day slots
      maxDaysAhead: settingsRows[0]?.maxDaysAhead ?? 60,
      businessHours: bhRows,
      holidays: holRows,
      staffList: staffRows.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        isActive: s.isActive,
        serviceIds: ssRows.filter((ss) => ss.staffId === s.id).map((ss) => ss.serviceId),
        hours: shRows.filter((sh) => sh.staffId === s.id),
        timeOff: stoRows
          .filter((toItem) => toItem.staffId === s.id)
          .map((toItem) => ({
            startsAt: new Date(toItem.startsAt),
            endsAt: new Date(toItem.endsAt),
          })),
      })),
      existingAppointments: appts.map((a) => ({
        id: a.id,
        staffId: a.staffId,
        startsAt: new Date(a.startsAt),
        endsAt: new Date(a.endsAt),
        status: a.status,
      })),
      limit: 24,
    });

    return res.json({ data: slotRes.slots });
  } catch (err) {
    return next(err);
  }
});

appointmentsRouter.get("/", async (req, res, next) => {
  try {
    const db = getDb();
    const orgId = req.org!.id;
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(Date.now() - 7 * 86_400_000);
    const to = req.query.to ? new Date(String(req.query.to)) : new Date(Date.now() + 14 * 86_400_000);

    const conditions = [
      eq(schema.appointments.orgId, orgId),
      gte(schema.appointments.startsAt, from),
      lt(schema.appointments.startsAt, to),
    ];

    if (req.membership!.role === "practitioner" && req.membership!.staffId) {
      conditions.push(eq(schema.appointments.staffId, req.membership!.staffId));
    } else if (req.query.staffId && req.query.staffId !== "all") {
      conditions.push(eq(schema.appointments.staffId, String(req.query.staffId)));
    }

    if (req.query.status && req.query.status !== "all") {
      conditions.push(eq(schema.appointments.status, String(req.query.status) as any));
    }

    const rows = await db
      .select({
        appt: schema.appointments,
        customerName: schema.customers.fullName,
        customerPhone: schema.customers.phone,
        serviceName: schema.services.name,
        serviceDuration: schema.services.durationMinutes,
        staffName: schema.staff.fullName,
      })
      .from(schema.appointments)
      .innerJoin(schema.customers, eq(schema.appointments.customerId, schema.customers.id))
      .innerJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
      .innerJoin(schema.staff, eq(schema.appointments.staffId, schema.staff.id))
      .where(and(...conditions))
      .orderBy(asc(schema.appointments.startsAt));

    const isFrontDesk = req.membership!.role === "front_desk";
    return res.json({
      data: rows.map((r) => ({
        ...r.appt,
        customerName: r.customerName,
        customerPhone: isFrontDesk ? maskPhone(r.customerPhone) : r.customerPhone,
        serviceName: r.serviceName,
        serviceDuration: r.serviceDuration,
        staffName: r.staffName,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

appointmentsRouter.post("/", requirePermission("appointments_write"), async (req, res, next) => {
  try {
    const parsed = createAppointmentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Please check the booking fields.",
          fields: parsed.error.flatten().fieldErrors,
        },
      });
    }

    const db = getDb();
    const orgId = req.org!.id;
    const { customerId, serviceId, startsAt: startsAtIso, notes, source } = parsed.data;
    const startsAt = new Date(startsAtIso);

    const [svcs, custs] = await Promise.all([
      db
        .select()
        .from(schema.services)
        .where(and(eq(schema.services.orgId, orgId), eq(schema.services.id, serviceId)))
        .limit(1),
      db
        .select()
        .from(schema.customers)
        .where(and(eq(schema.customers.orgId, orgId), eq(schema.customers.id, customerId)))
        .limit(1),
    ]);

    if (!svcs[0] || !custs[0]) {
      return res.status(404).json({
        error: { code: "NOT_FOUND", message: "Service or customer not found." },
      });
    }

    const svc = svcs[0];
    const endsAt = new Date(startsAt.getTime() + svc.durationMinutes * 60_000);
    const blockEnd = new Date(startsAt.getTime() + (svc.durationMinutes + svc.bufferMinutes) * 60_000);

    // Pick staff if "Any available"
    let staffId = parsed.data.staffId;
    if (!staffId) {
      const ssRows = await db
        .select()
        .from(schema.staffServices)
        .where(
          and(eq(schema.staffServices.orgId, orgId), eq(schema.staffServices.serviceId, serviceId))
        );
      staffId = ssRows[0]?.staffId;
    }
    if (!staffId) {
      return res.status(400).json({
        error: { code: "NO_STAFF", message: "No staff member is assigned to this service." },
      });
    }

    let createdId = "";
    let conflict = false;

    await db.transaction(async (tx) => {
      const overlaps = await tx
        .select({ id: schema.appointments.id })
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.orgId, orgId),
            eq(schema.appointments.staffId, staffId!),
            inArray(schema.appointments.status, ["booked", "confirmed", "checked_in"]),
            lt(schema.appointments.startsAt, blockEnd),
            gte(schema.appointments.endsAt, startsAt)
          )
        )
        .limit(1);

      if (overlaps.length > 0) {
        conflict = true;
        return;
      }

      createdId = crypto.randomUUID();
      await tx.insert(schema.appointments).values({
        id: createdId,
        orgId,
        customerId,
        serviceId,
        staffId: staffId!,
        startsAt,
        endsAt,
        status: "booked",
        source,
        bookedByUserId: req.user!.id,
        priceInrSnapshot: svc.priceInr,
        notes: notes || null,
      });

      await tx.insert(schema.appointmentEvents).values({
        id: crypto.randomUUID(),
        orgId,
        appointmentId: createdId,
        type: "created",
        toValue: formatDateTimeInTz(startsAt, req.org!.timezone),
        actorType: "user",
        actorUserId: req.user!.id,
      });
    });

    if (conflict) {
      return res.status(409).json({
        error: {
          code: "SLOT_TAKEN",
          message: "That slot was just taken. Pick another time.",
        },
      });
    }

    await scheduleRemindersForAppointment(createdId, "before_appointment");
    await writeAuditLog({
      orgId,
      actorUserId: req.user!.id,
      actorType: "user",
      action: "appointment.created",
      targetType: "appointment",
      targetId: createdId,
      ip: req.ip,
    });

    return res.status(201).json({ id: createdId });
  } catch (err) {
    return next(err);
  }
});

appointmentsRouter.patch("/:id", requirePermission("appointments_write"), async (req, res, next) => {
  try {
    const parsed = updateAppointmentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid appointment update." },
      });
    }

    const db = getDb();
    const orgId = req.org!.id;
    const rows = await db
      .select()
      .from(schema.appointments)
      .where(and(eq(schema.appointments.orgId, orgId), eq(schema.appointments.id, req.params.id)))
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({
        error: { code: "NOT_FOUND", message: "Appointment not found." },
      });
    }

    const current = rows[0];
    const nextServiceId = parsed.data.serviceId || current.serviceId;
    const nextStaffId = parsed.data.staffId || current.staffId;
    const nextStartsAt = parsed.data.startsAt ? new Date(parsed.data.startsAt) : new Date(current.startsAt);

    const [svcs, bhRows, holRows, custs] = await Promise.all([
      db.select().from(schema.services).where(eq(schema.services.id, nextServiceId)).limit(1),
      db.select().from(schema.businessHours).where(eq(schema.businessHours.orgId, orgId)),
      db.select().from(schema.holidays).where(eq(schema.holidays.orgId, orgId)),
      db.select().from(schema.customers).where(eq(schema.customers.id, current.customerId)).limit(1),
    ]);

    const svc = svcs[0];
    const nextEndsAt = new Date(nextStartsAt.getTime() + (svc?.durationMinutes ?? 30) * 60_000);
    const blockEnd = new Date(
      nextStartsAt.getTime() + ((svc?.durationMinutes ?? 30) + (svc?.bufferMinutes ?? 0)) * 60_000
    );

    // Check business hours when time changed
    const timeChanged =
      parsed.data.startsAt !== undefined ||
      parsed.data.staffId !== undefined ||
      parsed.data.serviceId !== undefined;

    if (timeChanged) {
      const openOk = isWithinBusinessHours(nextStartsAt, bhRows, holRows, req.org!.timezone);
      if (!openOk) {
        return res.status(400).json({
          error: {
            code: "OUTSIDE_HOURS",
            message: "That time is outside opening hours or during a break.",
          },
        });
      }
    }

    let conflict = false;
    await db.transaction(async (tx) => {
      if (timeChanged) {
        const overlaps = await tx
          .select({ id: schema.appointments.id })
          .from(schema.appointments)
          .where(
            and(
              eq(schema.appointments.orgId, orgId),
              eq(schema.appointments.staffId, nextStaffId),
              ne(schema.appointments.id, current.id),
              inArray(schema.appointments.status, ["booked", "confirmed", "checked_in"]),
              lt(schema.appointments.startsAt, blockEnd),
              gte(schema.appointments.endsAt, nextStartsAt)
            )
          )
          .limit(1);

        if (overlaps.length > 0) {
          conflict = true;
          return;
        }
      }

      await tx
        .update(schema.appointments)
        .set({
          serviceId: nextServiceId,
          staffId: nextStaffId,
          startsAt: nextStartsAt,
          endsAt: nextEndsAt,
          notes: parsed.data.notes !== undefined ? parsed.data.notes : current.notes,
        })
        .where(eq(schema.appointments.id, current.id));

      if (timeChanged) {
        await tx.insert(schema.appointmentEvents).values({
          id: crypto.randomUUID(),
          orgId,
          appointmentId: current.id,
          type: "rescheduled",
          fromValue: formatDateTimeInTz(current.startsAt, req.org!.timezone),
          toValue: formatDateTimeInTz(nextStartsAt, req.org!.timezone),
          actorType: "user",
          actorUserId: req.user!.id,
        });
      }
    });

    if (conflict) {
      return res.status(409).json({
        error: {
          code: "SLOT_TAKEN",
          message: "That slot conflicts with another booking for this staff member.",
        },
      });
    }

    if (timeChanged) {
      await scheduleRemindersForAppointment(current.id, "before_appointment");
      if (custs[0]) {
        await SimulatedWhatsApp.send({
          orgId,
          channel: "whatsapp",
          to: custs[0].phone,
          body: `Hi ${custs[0].fullName.split(" ")[0]}, your ${svc?.name || "appointment"} at ${req.org!.name} has been moved to ${formatDateTimeInTz(nextStartsAt, req.org!.timezone)}.`,
          relatedType: "appointment",
          relatedId: current.id,
        });
      }
      await writeAuditLog({
        orgId,
        actorUserId: req.user!.id,
        actorType: "user",
        action: "appointment.rescheduled",
        targetType: "appointment",
        targetId: current.id,
        metadata: {
          from: new Date(current.startsAt).toISOString(),
          to: nextStartsAt.toISOString(),
        },
        ip: req.ip,
      });
    }

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

appointmentsRouter.patch(
  "/:id/status",
  requirePermission("appointments_status_only"),
  async (req, res, next) => {
    try {
      const parsed = updateAppointmentStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid status." },
        });
      }

      const db = getDb();
      const orgId = req.org!.id;
      const rows = await db
        .select()
        .from(schema.appointments)
        .where(and(eq(schema.appointments.orgId, orgId), eq(schema.appointments.id, req.params.id)))
        .limit(1);

      if (rows.length === 0) {
        return res.status(404).json({
          error: { code: "NOT_FOUND", message: "Appointment not found." },
        });
      }

      const appt = rows[0];
      if (
        req.membership!.role === "practitioner" &&
        req.membership!.staffId &&
        appt.staffId !== req.membership!.staffId
      ) {
        return res.status(403).json({
          error: { code: "FORBIDDEN", message: "You can only update your own appointments." },
        });
      }

      await db
        .update(schema.appointments)
        .set({
          status: parsed.data.status,
          cancelReason: parsed.data.cancelReason ?? appt.cancelReason,
        })
        .where(eq(schema.appointments.id, appt.id));

      await db.insert(schema.appointmentEvents).values({
        id: crypto.randomUUID(),
        orgId,
        appointmentId: appt.id,
        type: "status_changed",
        fromValue: appt.status,
        toValue: parsed.data.status,
        actorType: "user",
        actorUserId: req.user!.id,
      });

      if (parsed.data.status === "cancelled") {
        await cancelRemindersForAppointment(appt.id);
        await notifyOrgRoles({
          orgId,
          roles: ["owner", "manager"],
          type: "cancellation",
          title: "Appointment cancelled",
          body: `An appointment on ${formatDateTimeInTz(appt.startsAt, req.org!.timezone)} was cancelled.`,
          link: "/app/appointments",
        });
      } else if (parsed.data.status === "completed") {
        await scheduleRemindersForAppointment(appt.id, "after_completed");
      } else if (parsed.data.status === "no_show") {
        await scheduleRemindersForAppointment(appt.id, "after_no_show");
        await notifyOrgRoles({
          orgId,
          roles: ["owner", "manager"],
          type: "no_show",
          title: "No-show recorded",
          body: `A follow-up reminder has been queued to offer rebooking.`,
          link: "/app/reminders",
        });
      }

      await writeAuditLog({
        orgId,
        actorUserId: req.user!.id,
        actorType: "user",
        action: "appointment.status_changed",
        targetType: "appointment",
        targetId: appt.id,
        metadata: { from: appt.status, to: parsed.data.status },
        ip: req.ip,
      });

      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

appointmentsRouter.get("/:id/events", async (req, res, next) => {
  try {
    const db = getDb();
    const events = await db
      .select()
      .from(schema.appointmentEvents)
      .where(
        and(
          eq(schema.appointmentEvents.orgId, req.org!.id),
          eq(schema.appointmentEvents.appointmentId, req.params.id)
        )
      )
      .orderBy(desc(schema.appointmentEvents.createdAt));
    return res.json({ data: events });
  } catch (err) {
    return next(err);
  }
});
