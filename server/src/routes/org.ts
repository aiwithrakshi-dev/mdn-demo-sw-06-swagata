/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import { Router } from "express";
import { and, asc, eq, isNull } from "drizzle-orm";
import {
  createHolidaySchema,
  updateBusinessHoursSchema,
  updateOrgProfileSchema,
} from "../../../shared/schemas";
import { getDb, schema } from "../db";
import { resetOrgDemoData } from "../db/seed";
import {
  clearSessionCookie,
  requireOrg,
  requirePermission,
  requireRole,
  writeAuditLog,
} from "../middleware/auth";

export const orgRouter = Router();

orgRouter.use(requireOrg);

orgRouter.get("/", async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.id, req.org!.id))
      .limit(1);
    return res.json({ data: rows[0] });
  } catch (err) {
    return next(err);
  }
});

orgRouter.patch("/", requireRole("owner"), async (req, res, next) => {
  try {
    const parsed = updateOrgProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Please check the business settings fields.",
          fields: parsed.error.flatten().fieldErrors,
        },
      });
    }
    const db = getDb();
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(parsed.data)) {
      if (v !== undefined) clean[k] = v === "" ? null : v;
    }
    await db
      .update(schema.organizations)
      .set(clean)
      .where(eq(schema.organizations.id, req.org!.id));

    await writeAuditLog({
      orgId: req.org!.id,
      actorUserId: req.user!.id,
      actorType: "user",
      action: "organization.updated",
      targetType: "organization",
      targetId: req.org!.id,
      metadata: clean,
      ip: req.ip,
    });

    const updated = await db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.id, req.org!.id))
      .limit(1);
    return res.json({ data: updated[0] });
  } catch (err) {
    return next(err);
  }
});

orgRouter.get("/hours", async (req, res, next) => {
  try {
    const db = getDb();
    const [hours, holidays] = await Promise.all([
      db
        .select()
        .from(schema.businessHours)
        .where(eq(schema.businessHours.orgId, req.org!.id))
        .orderBy(asc(schema.businessHours.weekday)),
      db
        .select()
        .from(schema.holidays)
        .where(eq(schema.holidays.orgId, req.org!.id))
        .orderBy(asc(schema.holidays.date)),
    ]);
    return res.json({ hours, holidays });
  } catch (err) {
    return next(err);
  }
});

orgRouter.put("/hours", requireRole("owner", "manager"), async (req, res, next) => {
  try {
    const parsed = updateBusinessHoursSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Provide valid hours for all 7 days." },
      });
    }
    const db = getDb();
    for (const item of parsed.data.hours) {
      await db
        .insert(schema.businessHours)
        .values({
          id: crypto.randomUUID(),
          orgId: req.org!.id,
          weekday: item.weekday,
          isClosed: item.isClosed,
          opensAt: item.isClosed ? null : item.opensAt ?? "09:00",
          closesAt: item.isClosed ? null : item.closesAt ?? "19:00",
          breakStartsAt: item.isClosed ? null : item.breakStartsAt ?? null,
          breakEndsAt: item.isClosed ? null : item.breakEndsAt ?? null,
        })
        .onDuplicateKeyUpdate({
          set: {
            isClosed: item.isClosed,
            opensAt: item.isClosed ? null : item.opensAt ?? "09:00",
            closesAt: item.isClosed ? null : item.closesAt ?? "19:00",
            breakStartsAt: item.isClosed ? null : item.breakStartsAt ?? null,
            breakEndsAt: item.isClosed ? null : item.breakEndsAt ?? null,
          },
        });
    }

    await writeAuditLog({
      orgId: req.org!.id,
      actorUserId: req.user!.id,
      actorType: "user",
      action: "organization.hours_updated",
      ip: req.ip,
    });

    const hours = await db
      .select()
      .from(schema.businessHours)
      .where(eq(schema.businessHours.orgId, req.org!.id))
      .orderBy(asc(schema.businessHours.weekday));
    return res.json({ hours });
  } catch (err) {
    return next(err);
  }
});

orgRouter.post("/holidays", requireRole("owner", "manager"), async (req, res, next) => {
  try {
    const parsed = createHolidaySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid holiday details." },
      });
    }
    const db = getDb();
    const id = crypto.randomUUID();
    await db.insert(schema.holidays).values({
      id,
      orgId: req.org!.id,
      date: parsed.data.date,
      label: parsed.data.label,
      isClosed: parsed.data.isClosed,
      opensAt: parsed.data.isClosed ? null : parsed.data.opensAt ?? null,
      closesAt: parsed.data.isClosed ? null : parsed.data.closesAt ?? null,
    });
    return res.status(201).json({ id, ...parsed.data });
  } catch (err) {
    return next(err);
  }
});

orgRouter.delete("/holidays/:id", requireRole("owner", "manager"), async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .delete(schema.holidays)
      .where(and(eq(schema.holidays.orgId, req.org!.id), eq(schema.holidays.id, req.params.id)));
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

orgRouter.post("/onboarding/complete", requireRole("owner"), async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .update(schema.organizations)
      .set({ onboardingCompletedAt: new Date() })
      .where(eq(schema.organizations.id, req.org!.id));
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

orgRouter.post("/demo-reset", requireRole("owner"), async (req, res, next) => {
  try {
    if (!req.org!.isDemo) {
      return res.status(400).json({
        error: { code: "NOT_DEMO_ORG", message: "Only demo workspaces can be reset." },
      });
    }
    await resetOrgDemoData(req.org!.id, req.user!.id);
    await writeAuditLog({
      orgId: req.org!.id,
      actorUserId: req.user!.id,
      actorType: "user",
      action: "organization.demo_reset",
      ip: req.ip,
    });
    return res.json({ ok: true, message: "Demo workspace reset to fresh sample data." });
  } catch (err) {
    return next(err);
  }
});

orgRouter.get(
  "/export/customers.csv",
  requirePermission("customers_delete_export"),
  async (req, res, next) => {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(schema.customers)
        .where(and(eq(schema.customers.orgId, req.org!.id), isNull(schema.customers.deletedAt)))
        .orderBy(asc(schema.customers.fullName));

      const escape = (v: unknown) => {
        const s = String(v ?? "");
        if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
        return s;
      };

      const header = [
        "Full Name",
        "Phone",
        "Email",
        "Preferred Language",
        "Tags",
        "Reminder Consent",
        "Source",
        "Visits",
        "No-shows",
      ];
      const lines = [header.join(",")];
      for (const c of rows) {
        lines.push(
          [
            escape(c.fullName),
            escape(c.phone),
            escape(c.email ?? ""),
            escape(c.preferredLanguage),
            escape((c.tags || []).join("; ")),
            escape(c.reminderConsent ? "Yes" : "No"),
            escape(c.source),
            escape(c.visitCount),
            escape(c.noShowCount),
          ].join(",")
        );
      }

      await writeAuditLog({
        orgId: req.org!.id,
        actorUserId: req.user!.id,
        actorType: "user",
        action: "customers.csv_exported",
        metadata: { count: rows.length },
        ip: req.ip,
      });

      // UTF-8 BOM ensures Kannada & Hindi characters open cleanly in Excel & LibreOffice
      const csv = "\uFEFF" + lines.join("\r\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${req.org!.slug}-customers.csv"`
      );
      return res.send(csv);
    } catch (err) {
      return next(err);
    }
  }
);

orgRouter.delete("/", requireRole("owner"), async (req, res, next) => {
  try {
    const confirmName = String(req.body?.confirmName || "").trim();
    if (confirmName !== req.org!.name) {
      return res.status(400).json({
        error: {
          code: "CONFIRM_MISMATCH",
          message: `Type "${req.org!.name}" exactly to confirm deletion.`,
        },
      });
    }
    const db = getDb();
    await db.delete(schema.organizations).where(eq(schema.organizations.id, req.org!.id));
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});
