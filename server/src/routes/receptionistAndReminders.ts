/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import { Router } from "express";
import { and, asc, desc, eq } from "drizzle-orm";
import {
  createFaqSchema,
  createReminderRuleSchema,
  updateFaqSchema,
  updateReceptionistSettingsSchema,
  updateReminderRuleSchema,
} from "../../../shared/schemas";
import { getDb, schema } from "../db";
import { processSingleReminder, runReminderJob } from "../jobs/reminders";
import { requireOrg, requirePermission, writeAuditLog } from "../middleware/auth";
import { getReceptionistBrain, loadOrgBrainContext, type AiState } from "../receptionist/brain";

export const receptionistRouter = Router();
export const remindersRouter = Router();

receptionistRouter.use(requireOrg);
remindersRouter.use(requireOrg);

// ============================================================================
// AI RECEPTIONIST SETTINGS, FAQS & TEST CONSOLE
// ============================================================================

receptionistRouter.get("/settings", async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.receptionistSettings)
      .where(eq(schema.receptionistSettings.orgId, req.org!.id))
      .limit(1);
    return res.json({ data: rows[0] ?? null });
  } catch (err) {
    return next(err);
  }
});

receptionistRouter.patch(
  "/settings",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const parsed = updateReceptionistSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Please check your AI receptionist settings.",
            fields: parsed.error.flatten().fieldErrors,
          },
        });
      }
      const db = getDb();
      await db
        .update(schema.receptionistSettings)
        .set(parsed.data)
        .where(eq(schema.receptionistSettings.orgId, req.org!.id));

      await writeAuditLog({
        orgId: req.org!.id,
        actorUserId: req.user!.id,
        actorType: "user",
        action: "receptionist.settings_updated",
        ip: req.ip,
      });

      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

receptionistRouter.get("/faqs", async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.faqs)
      .where(eq(schema.faqs.orgId, req.org!.id))
      .orderBy(asc(schema.faqs.sortOrder));
    return res.json({ data: rows });
  } catch (err) {
    return next(err);
  }
});

receptionistRouter.post(
  "/faqs",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const parsed = createFaqSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Please check the FAQ fields." },
        });
      }
      const db = getDb();
      const id = crypto.randomUUID();
      await db.insert(schema.faqs).values({
        id,
        orgId: req.org!.id,
        ...parsed.data,
      });
      return res.status(201).json({ id, ...parsed.data });
    } catch (err) {
      return next(err);
    }
  }
);

receptionistRouter.patch(
  "/faqs/:id",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const parsed = updateFaqSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid FAQ update." },
        });
      }
      const db = getDb();
      await db
        .update(schema.faqs)
        .set(parsed.data)
        .where(and(eq(schema.faqs.orgId, req.org!.id), eq(schema.faqs.id, req.params.id)));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

receptionistRouter.delete(
  "/faqs/:id",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const db = getDb();
      await db
        .delete(schema.faqs)
        .where(and(eq(schema.faqs.orgId, req.org!.id), eq(schema.faqs.id, req.params.id)));
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

receptionistRouter.post("/test", async (req, res, next) => {
  try {
    const message = String(req.body?.message || "").trim();
    if (!message) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Enter a test message." },
      });
    }
    const aiState: AiState = req.body?.aiState || { step: "idle", language: "en" };
    const ctx = await loadOrgBrainContext({
      orgId: req.org!.id,
      message,
      aiState,
      channel: "web_chat",
      forcedLanguage: req.body?.language,
    });
    if (!ctx) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Org not found." } });
    }

    const brain = getReceptionistBrain();
    const result = await brain.respond(ctx);
    return res.json({
      reply: result.reply,
      quick_replies: result.quick_replies,
      new_ai_state: result.new_ai_state,
      debug: {
        language: result.language,
        intent: result.intent,
        confidence: result.confidence,
        entities: result.entities,
        step: result.new_ai_state.step,
        actions: result.actions,
        handoff: result.handoff ?? null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// REMINDERS RULES & LOG
// ============================================================================

remindersRouter.get("/rules", async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.reminderRules)
      .where(eq(schema.reminderRules.orgId, req.org!.id))
      .orderBy(asc(schema.reminderRules.offsetMinutes));
    return res.json({ data: rows });
  } catch (err) {
    return next(err);
  }
});

remindersRouter.post(
  "/rules",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const parsed = createReminderRuleSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid reminder rule." },
        });
      }
      const db = getDb();
      const id = crypto.randomUUID();
      await db.insert(schema.reminderRules).values({
        id,
        orgId: req.org!.id,
        ...parsed.data,
      });
      return res.status(201).json({ id, ...parsed.data });
    } catch (err) {
      return next(err);
    }
  }
);

remindersRouter.patch(
  "/rules/:id",
  requirePermission("services_team_ai_manage"),
  async (req, res, next) => {
    try {
      const parsed = updateReminderRuleSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid reminder rule update." },
        });
      }
      const db = getDb();
      await db
        .update(schema.reminderRules)
        .set(parsed.data)
        .where(
          and(
            eq(schema.reminderRules.orgId, req.org!.id),
            eq(schema.reminderRules.id, req.params.id)
          )
        );
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  }
);

remindersRouter.get("/log", async (req, res, next) => {
  try {
    const db = getDb();
    const status = String(req.query.status || "all");
    const conditions = [eq(schema.reminders.orgId, req.org!.id)];
    if (status !== "all" && ["scheduled", "sent", "skipped", "cancelled"].includes(status)) {
      conditions.push(eq(schema.reminders.status, status as any));
    }

    const rows = await db
      .select({
        reminder: schema.reminders,
        customerName: schema.customers.fullName,
        ruleName: schema.reminderRules.name,
        serviceName: schema.services.name,
      })
      .from(schema.reminders)
      .innerJoin(schema.customers, eq(schema.reminders.customerId, schema.customers.id))
      .leftJoin(schema.reminderRules, eq(schema.reminders.ruleId, schema.reminderRules.id))
      .innerJoin(schema.appointments, eq(schema.reminders.appointmentId, schema.appointments.id))
      .innerJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
      .where(and(...conditions))
      .orderBy(desc(schema.reminders.scheduledFor))
      .limit(100);

    return res.json({
      data: rows.map((r) => ({
        ...r.reminder,
        customerName: r.customerName,
        ruleName: r.ruleName || "Reminder",
        serviceName: r.serviceName,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

remindersRouter.post("/:id/send-now", async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select({ id: schema.reminders.id })
      .from(schema.reminders)
      .where(
        and(eq(schema.reminders.orgId, req.org!.id), eq(schema.reminders.id, req.params.id))
      )
      .limit(1);
    if (rows.length === 0) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Reminder not found." } });
    }
    const result = await processSingleReminder(rows[0].id);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

remindersRouter.post("/run-now", async (_req, res, next) => {
  try {
    const result = await runReminderJob();
    return res.json({ processed: result.processed, sent: result.processed, skipped: 0 });
  } catch (err) {
    return next(err);
  }
});
