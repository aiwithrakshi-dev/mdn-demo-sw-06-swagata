/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { and, asc, desc, eq, gt, isNull, sql } from "drizzle-orm";
import {
  maskPhone,
  normalizeIndianPhone,
  type LanguageCode,
} from "../../../shared/constants";
import {
  publicChatMessageSchema,
  replyMessageSchema,
  simulateCallSchema,
} from "../../../shared/schemas";
import { getChannelAdapter } from "../channels";
import { config } from "../config";
import { getDb, schema } from "../db";
import {
  generateToken,
  hashToken,
  notifyOrgRoles,
  requireOrg,
  writeAuditLog,
} from "../middleware/auth";
import {
  executeBrainActions,
  getReceptionistBrain,
  loadOrgBrainContext,
  type AiState,
} from "../receptionist/brain";
import { isWithinBusinessHours } from "../receptionist/slotFinder";

export const inboxRouter = Router();
export const callsRouter = Router();
export const publicChatRouter = Router();

inboxRouter.use(requireOrg);
callsRouter.use(requireOrg);

// ============================================================================
// INBOX
// ============================================================================

inboxRouter.get("/", async (req, res, next) => {
  try {
    const db = getDb();
    const orgId = req.org!.id;
    const status = String(req.query.status || "all");
    const channel = String(req.query.channel || "all");
    const assignedToMe = req.query.assignedToMe === "true";

    const conditions = [eq(schema.conversations.orgId, orgId)];
    if (status !== "all" && ["open", "needs_human", "resolved"].includes(status)) {
      conditions.push(eq(schema.conversations.status, status as any));
    }
    if (channel !== "all" && ["web_chat", "whatsapp", "instagram"].includes(channel)) {
      conditions.push(eq(schema.conversations.channel, channel as any));
    }
    if (assignedToMe || req.membership!.role === "practitioner") {
      conditions.push(eq(schema.conversations.assignedUserId, req.user!.id));
    }

    const rows = await db
      .select({
        conv: schema.conversations,
        customerName: schema.customers.fullName,
        customerPhone: schema.customers.phone,
      })
      .from(schema.conversations)
      .leftJoin(schema.customers, eq(schema.conversations.customerId, schema.customers.id))
      .where(and(...conditions))
      .orderBy(desc(schema.conversations.lastMessageAt))
      .limit(80);

    const isFrontDesk = req.membership!.role === "front_desk";
    return res.json({
      data: rows.map((r) => ({
        ...r.conv,
        customerName: r.customerName || "Website visitor",
        customerPhone: r.customerPhone
          ? isFrontDesk
            ? maskPhone(r.customerPhone)
            : r.customerPhone
          : null,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

inboxRouter.get("/:id", async (req, res, next) => {
  try {
    const db = getDb();
    const orgId = req.org!.id;
    const rows = await db
      .select()
      .from(schema.conversations)
      .where(and(eq(schema.conversations.orgId, orgId), eq(schema.conversations.id, req.params.id)))
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({
        error: { code: "NOT_FOUND", message: "Conversation not found." },
      });
    }
    const conv = rows[0];

    const [msgs, customerRows, nextApptRows] = await Promise.all([
      db
        .select({
          msg: schema.messages,
          authorName: schema.users.fullName,
        })
        .from(schema.messages)
        .leftJoin(schema.users, eq(schema.messages.authorUserId, schema.users.id))
        .where(eq(schema.messages.conversationId, conv.id))
        .orderBy(asc(schema.messages.createdAt)),
      conv.customerId
        ? db
            .select()
            .from(schema.customers)
            .where(and(eq(schema.customers.orgId, orgId), eq(schema.customers.id, conv.customerId)))
            .limit(1)
        : Promise.resolve([]),
      conv.customerId
        ? db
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
                eq(schema.appointments.orgId, orgId),
                eq(schema.appointments.customerId, conv.customerId),
                gt(schema.appointments.startsAt, new Date())
              )
            )
            .orderBy(asc(schema.appointments.startsAt))
            .limit(1)
        : Promise.resolve([]),
    ]);

    return res.json({
      data: {
        ...conv,
        messages: msgs.map((m) => ({ ...m.msg, authorName: m.authorName })),
        customer: customerRows[0] ?? null,
        nextAppointment: nextApptRows[0]
          ? {
              ...nextApptRows[0].appt,
              serviceName: nextApptRows[0].serviceName,
              staffName: nextApptRows[0].staffName,
            }
          : null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

inboxRouter.patch("/:id", async (req, res, next) => {
  try {
    const db = getDb();
    const orgId = req.org!.id;
    const updates: Record<string, unknown> = {};
    if (["open", "needs_human", "resolved"].includes(req.body?.status)) {
      updates.status = req.body.status;
      if (req.body.status === "resolved") updates.aiPaused = false;
    }
    if (typeof req.body?.aiPaused === "boolean") {
      updates.aiPaused = req.body.aiPaused;
      if (req.body.aiPaused) updates.handledBy = "mixed";
    }
    if (req.body?.assignedUserId !== undefined) {
      updates.assignedUserId = req.body.assignedUserId || null;
    }

    await db
      .update(schema.conversations)
      .set(updates)
      .where(and(eq(schema.conversations.orgId, orgId), eq(schema.conversations.id, req.params.id)));

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

inboxRouter.post("/:id/read", async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .update(schema.conversations)
      .set({ unreadCount: 0 })
      .where(
        and(eq(schema.conversations.orgId, req.org!.id), eq(schema.conversations.id, req.params.id))
      );
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

inboxRouter.post("/:id/messages", async (req, res, next) => {
  try {
    const parsed = replyMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Enter a message to send." },
      });
    }

    const db = getDb();
    const orgId = req.org!.id;
    const convRows = await db
      .select()
      .from(schema.conversations)
      .where(and(eq(schema.conversations.orgId, orgId), eq(schema.conversations.id, req.params.id)))
      .limit(1);
    if (convRows.length === 0) {
      return res.status(404).json({
        error: { code: "NOT_FOUND", message: "Conversation not found." },
      });
    }
    const conv = convRows[0];

    const msgId = crypto.randomUUID();
    const now = new Date();
    const isNote = parsed.data.isInternalNote;

    await db.insert(schema.messages).values({
      id: msgId,
      orgId,
      conversationId: conv.id,
      direction: isNote ? "internal" : "outbound",
      authorType: isNote ? "note" : "user",
      authorUserId: req.user!.id,
      body: parsed.data.body,
      language: conv.language,
      deliveryStatus: "sent",
    });

    if (!isNote) {
      await db
        .update(schema.conversations)
        .set({
          lastMessageAt: now,
          lastMessagePreview: parsed.data.body.slice(0, 160),
          handledBy: "mixed",
          status: conv.status === "needs_human" ? "open" : conv.status,
          unreadCount: 0,
        })
        .where(eq(schema.conversations.id, conv.id));

      const adapter = getChannelAdapter(conv.channel === "whatsapp" ? "whatsapp" : "web_chat");
      await adapter.send({
        orgId,
        channel: conv.channel === "whatsapp" ? "whatsapp" : "web_chat",
        to: conv.customerId || conv.id,
        body: parsed.data.body,
        relatedType: "conversation",
        relatedId: conv.id,
        messageId: msgId,
      });
    }

    return res.status(201).json({ id: msgId });
  } catch (err) {
    return next(err);
  }
});

inboxRouter.post("/:id/suggest-reply", async (req, res, next) => {
  try {
    const db = getDb();
    const orgId = req.org!.id;
    const convRows = await db
      .select()
      .from(schema.conversations)
      .where(and(eq(schema.conversations.orgId, orgId), eq(schema.conversations.id, req.params.id)))
      .limit(1);
    if (convRows.length === 0) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Not found." } });
    }
    const conv = convRows[0];
    const lastCustMsg = await db
      .select()
      .from(schema.messages)
      .where(
        and(
          eq(schema.messages.conversationId, conv.id),
          eq(schema.messages.authorType, "customer")
        )
      )
      .orderBy(desc(schema.messages.createdAt))
      .limit(1);

    const ctx = await loadOrgBrainContext({
      orgId,
      message: lastCustMsg[0]?.body || "Hello",
      aiState: (conv.aiState as unknown as AiState) || { step: "idle", language: conv.language },
      channel: conv.channel,
      customerId: conv.customerId,
    });
    if (!ctx) return res.json({ suggestion: "" });

    const brain = getReceptionistBrain();
    const result = await brain.respond(ctx);
    return res.json({ suggestion: result.reply, intent: result.intent });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// CALLS & SIMULATED CALLS
// ============================================================================

callsRouter.get("/", async (req, res, next) => {
  try {
    const db = getDb();
    const orgId = req.org!.id;
    const outcome = String(req.query.outcome || "all");
    const conditions = [eq(schema.calls.orgId, orgId)];
    if (
      outcome !== "all" &&
      ["booked", "rescheduled", "cancelled", "answered", "handed_off", "missed"].includes(outcome)
    ) {
      conditions.push(eq(schema.calls.outcome, outcome as any));
    }

    const rows = await db
      .select({
        call: schema.calls,
        customerName: schema.customers.fullName,
      })
      .from(schema.calls)
      .leftJoin(schema.customers, eq(schema.calls.customerId, schema.customers.id))
      .where(and(...conditions))
      .orderBy(desc(schema.calls.startedAt))
      .limit(100);

    const isFrontDesk = req.membership!.role === "front_desk";
    return res.json({
      data: rows.map((r) => ({
        ...r.call,
        customerName: r.customerName || "Unknown caller",
        fromNumber: isFrontDesk ? maskPhone(r.call.fromNumber) : r.call.fromNumber,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

callsRouter.get("/:id", async (req, res, next) => {
  try {
    const db = getDb();
    const orgId = req.org!.id;
    const rows = await db
      .select({
        call: schema.calls,
        customerName: schema.customers.fullName,
      })
      .from(schema.calls)
      .leftJoin(schema.customers, eq(schema.calls.customerId, schema.customers.id))
      .where(and(eq(schema.calls.orgId, orgId), eq(schema.calls.id, req.params.id)))
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({
        error: { code: "NOT_FOUND", message: "Call record not found." },
      });
    }

    const turns = await db
      .select()
      .from(schema.callTurns)
      .where(eq(schema.callTurns.callId, rows[0].call.id))
      .orderBy(asc(schema.callTurns.offsetSeconds));

    return res.json({
      data: {
        ...rows[0].call,
        customerName: rows[0].customerName || "Unknown caller",
        turns,
      },
    });
  } catch (err) {
    return next(err);
  }
});

callsRouter.post("/simulate", async (req, res, next) => {
  try {
    const parsed = simulateCallSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Choose a valid call scenario." },
      });
    }

    const db = getDb();
    const orgId = req.org!.id;
    const { scenario, language, customerId } = parsed.data;

    let callerName = parsed.data.callerName?.trim() || "Ramesh Gowda";
    let callerPhone =
      (parsed.data.callerPhone && normalizeIndianPhone(parsed.data.callerPhone)) ||
      `+9190000${Math.floor(50000 + Math.random() * 40000)}`;
    let linkedCustomerId = customerId || null;

    if (customerId) {
      const cRows = await db
        .select()
        .from(schema.customers)
        .where(and(eq(schema.customers.orgId, orgId), eq(schema.customers.id, customerId)))
        .limit(1);
      if (cRows[0]) {
        callerName = cRows[0].fullName;
        callerPhone = cRows[0].phone;
      }
    }

    const callId = crypto.randomUUID();
    const now = new Date();
    const bhRows = await db
      .select()
      .from(schema.businessHours)
      .where(eq(schema.businessHours.orgId, orgId));
    const holRows = await db
      .select()
      .from(schema.holidays)
      .where(eq(schema.holidays.orgId, orgId));
    const afterHours =
      scenario === "after_hours_price" ||
      !isWithinBusinessHours(now, bhRows, holRows, req.org!.timezone);

    if (scenario === "missed_call") {
      await db.insert(schema.calls).values({
        id: callId,
        orgId,
        customerId: linkedCustomerId,
        fromNumber: callerPhone,
        startedAt: now,
        durationSeconds: 0,
        answeredBy: "missed",
        afterHours,
        language,
        outcome: "missed",
        summary: `Missed call from ${callerName} (${callerPhone}). Callback task created in Inbox.`,
        scenario,
      });

      const convId = crypto.randomUUID();
      await db.insert(schema.conversations).values({
        id: convId,
        orgId,
        customerId: linkedCustomerId,
        channel: "whatsapp",
        status: "needs_human",
        priority: "high",
        handledBy: "human",
        language,
        lastMessageAt: now,
        lastMessagePreview: `Missed call from ${callerName} (${callerPhone}) — Call back requested.`,
        unreadCount: 1,
        outcome: "handed_off",
      });
      await db.insert(schema.messages).values({
        id: crypto.randomUUID(),
        orgId,
        conversationId: convId,
        direction: "internal",
        authorType: "system",
        body: `Missed call from ${callerName} (${callerPhone}). Please call back.`,
        language,
      });

      await notifyOrgRoles({
        orgId,
        roles: ["owner", "manager", "front_desk"],
        type: "needs_human",
        title: "Missed call — call back needed",
        body: `${callerName} (${callerPhone}) called and was missed.`,
        link: `/app/calls/${callId}`,
      });

      return res.status(201).json({ id: callId, outcome: "missed" });
    }

    // Run scripted caller turns against the real ReceptionistBrain
    const svcs = await db
      .select()
      .from(schema.services)
      .where(and(eq(schema.services.orgId, orgId), isNull(schema.services.deletedAt)))
      .orderBy(asc(schema.services.sortOrder));
    const firstSvc = svcs[0]?.name || "Consultation";

    const scripts: Record<string, Record<LanguageCode, string[]>> = {
      new_booking: {
        en: [`Hi, I need to book ${firstSvc} tomorrow evening`, "1", callerName, callerPhone, "Yes, confirm"],
        kn: [`ನಮಸ್ಕಾರ, ನಾಳೆ ಸಂಜೆ ${firstSvc} ಬುಕ್ ಮಾಡಬೇಕು`, "1", callerName, callerPhone, "ದೃಢೀಕರಿಸಿ"],
        hi: [`नमस्ते, कल शाम को ${firstSvc} बुक करना है`, "1", callerName, callerPhone, "हाँ, कन्फर्म करें"],
      },
      reschedule: {
        en: ["Hi, I need to reschedule my appointment", callerPhone, "1"],
        kn: ["ನಮಸ್ಕಾರ, ನನ್ನ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಸಮಯ ಬದಲಾಯಿಸಬೇಕು", callerPhone, "1"],
        hi: ["नमस्ते, मुझे अपना अपॉइंटमेंट रीशेड्यूल करना है", callerPhone, "1"],
      },
      cancel: {
        en: ["Hi, please cancel my upcoming appointment", callerPhone, "Yes, cancel"],
        kn: ["ನಮಸ್ಕಾರ, ನನ್ನ ಬುಕಿಂಗ್ ರದ್ದು ಮಾಡಿ", callerPhone, "ಹೌದು, ರದ್ದು ಮಾಡಿ"],
        hi: ["नमस्ते, मेरा अपॉइंटमेंट कैंसिल कर दो", callerPhone, "हाँ, कैंसिल करें"],
      },
      after_hours_price: {
        en: [`How much does ${firstSvc} cost?`, "Thanks"],
        kn: [`${firstSvc} ಎಷ್ಟು ಆಗುತ್ತೆ?`, "ಧನ್ಯವಾದ"],
        hi: [`${firstSvc} का कितना शुल्क है?`, "धन्यवाद"],
      },
      faq: {
        en: ["Do you have parking and accept UPI?", "Thanks"],
        kn: ["ಪಾರ್ಕಿಂಗ್ ಇದೆಯಾ?", "ಧನ್ಯವಾದ"],
        hi: ["क्या पार्किंग उपलब्ध है?", "धन्यवाद"],
      },
      human_handoff: {
        en: ["I want to talk to a real person at the desk please."],
        kn: ["ನಾನು ಸಿಬ್ಬಂದಿಯೊಂದಿಗೆ ಮಾತನಾಡಬೇಕು."],
        hi: ["मुझे किसी इंसान से बात करनी है।"],
      },
    };

    const callerLines = scripts[scenario]?.[language] || scripts.new_booking.en;
    const brain = getReceptionistBrain();
    let aiState: AiState = { step: "idle", language };
    const turns: Array<{ speaker: "caller" | "ai"; text: string; offsetSeconds: number }> = [];
    let offset = 2;

    // Opening greeting from AI
    const initCtx = await loadOrgBrainContext({
      orgId,
      message: "hi",
      aiState,
      channel: "call",
      customerId: linkedCustomerId,
      forcedLanguage: language,
    });
    if (initCtx) {
      const openRes = await brain.respond(initCtx);
      turns.push({ speaker: "ai", text: openRes.reply, offsetSeconds: offset });
      offset += 7;
    }

    let linkedAppointmentId: string | null = null;
    let finalOutcome: "booked" | "rescheduled" | "cancelled" | "answered" | "handed_off" = "answered";

    for (const line of callerLines) {
      turns.push({ speaker: "caller", text: line, offsetSeconds: offset });
      offset += 8;

      const ctx = await loadOrgBrainContext({
        orgId,
        message: line,
        aiState,
        channel: "call",
        customerId: linkedCustomerId,
        forcedLanguage: language,
      });
      if (!ctx) break;

      const resBrain = await brain.respond(ctx);
      aiState = resBrain.new_ai_state;
      turns.push({ speaker: "ai", text: resBrain.reply, offsetSeconds: offset });
      offset += 9;

      const execRes = await executeBrainActions({
        orgId,
        callId,
        channel: "call",
        result: resBrain,
        ctx,
      });
      if (execRes.appointmentId) linkedAppointmentId = execRes.appointmentId;
      if (execRes.customerId) linkedCustomerId = execRes.customerId;

      if (resBrain.actions.some((a) => a.type === "book") && !execRes.slotConflict) {
        finalOutcome = "booked";
      } else if (resBrain.actions.some((a) => a.type === "reschedule")) {
        finalOutcome = "rescheduled";
      } else if (resBrain.actions.some((a) => a.type === "cancel")) {
        finalOutcome = "cancelled";
      } else if (resBrain.actions.some((a) => a.type === "handoff")) {
        finalOutcome = "handed_off";
      }
    }

    const summaryMap: Record<string, string> = {
      booked: `AI answered call from ${callerName} and booked ${firstSvc}.`,
      rescheduled: `AI rescheduled ${callerName}'s appointment over the phone.`,
      cancelled: `AI cancelled ${callerName}'s appointment at their request.`,
      handed_off: `${callerName} requested to speak with a human staff member.`,
      answered: `AI answered ${callerName}'s enquiry (${scenario.replace(/_/g, " ")}).`,
    };

    await db.insert(schema.calls).values({
      id: callId,
      orgId,
      customerId: linkedCustomerId,
      fromNumber: callerPhone,
      startedAt: now,
      durationSeconds: offset,
      answeredBy: "ai",
      afterHours,
      language,
      outcome: finalOutcome,
      summary: summaryMap[finalOutcome],
      appointmentId: linkedAppointmentId,
      scenario,
    });

    if (turns.length > 0) {
      await db.insert(schema.callTurns).values(
        turns.map((t) => ({
          id: crypto.randomUUID(),
          orgId,
          callId,
          speaker: t.speaker,
          text: t.text,
          offsetSeconds: t.offsetSeconds,
        }))
      );
    }

    await writeAuditLog({
      orgId,
      actorUserId: req.user!.id,
      actorType: "ai",
      action: "call.simulated",
      targetType: "call",
      targetId: callId,
      metadata: { scenario, language, outcome: finalOutcome },
      ip: req.ip,
    });

    return res.status(201).json({
      id: callId,
      outcome: finalOutcome,
      appointmentId: linkedAppointmentId,
    });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// PUBLIC CUSTOMER CHAT (/api/v1/public/*)
// ============================================================================

const publicChatLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: config.NODE_ENV === "test" ? 1000 : 60,
  message: {
    error: { code: "RATE_LIMITED", message: "Too many messages. Please pause a moment." },
  },
});

publicChatRouter.get("/orgs/:slug", async (req, res, next) => {
  try {
    const db = getDb();
    const orgs = await db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.slug, req.params.slug))
      .limit(1);

    if (orgs.length === 0) {
      return res.status(404).json({
        error: { code: "NOT_FOUND", message: "Business not found." },
      });
    }
    const org = orgs[0];
    const [settingsRows, servicesRows] = await Promise.all([
      db
        .select()
        .from(schema.receptionistSettings)
        .where(eq(schema.receptionistSettings.orgId, org.id))
        .limit(1),
      db
        .select({
          id: schema.services.id,
          name: schema.services.name,
          durationMinutes: schema.services.durationMinutes,
          priceInr: schema.services.priceInr,
        })
        .from(schema.services)
        .where(
          and(
            eq(schema.services.orgId, org.id),
            eq(schema.services.isBookableOnline, true),
            isNull(schema.services.deletedAt)
          )
        )
        .orderBy(asc(schema.services.sortOrder)),
    ]);

    return res.json({
      org: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        type: org.type,
        city: org.city,
        phone: org.phone,
        timezone: org.timezone,
      },
      receptionist: settingsRows[0]
        ? {
            displayName: settingsRows[0].displayName,
            greetingEn: settingsRows[0].greetingEn,
            greetingKn: settingsRows[0].greetingKn,
            greetingHi: settingsRows[0].greetingHi,
            languagesEnabled: settingsRows[0].languagesEnabled,
          }
        : null,
      services: servicesRows,
    });
  } catch (err) {
    return next(err);
  }
});

publicChatRouter.post("/orgs/:slug/conversations", publicChatLimiter, async (req, res, next) => {
  try {
    const db = getDb();
    const orgs = await db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.slug, req.params.slug))
      .limit(1);
    if (orgs.length === 0) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Business not found." } });
    }
    const org = orgs[0];
    const channel: "web_chat" | "whatsapp" =
      req.body?.channel === "whatsapp" ? "whatsapp" : "web_chat";
    const language: LanguageCode =
      req.body?.language === "kn" || req.body?.language === "hi" ? req.body.language : "en";

    const settingsRows = await db
      .select()
      .from(schema.receptionistSettings)
      .where(eq(schema.receptionistSettings.orgId, org.id))
      .limit(1);
    const settings = settingsRows[0];
    const greeting =
      language === "kn"
        ? settings?.greetingKn || `ನಮಸ್ಕಾರ! ${org.name} ಗೆ ಸ್ವಾಗತ.`
        : language === "hi"
          ? settings?.greetingHi || `नमस्ते! ${org.name} में आपका स्वागत है।`
          : settings?.greetingEn || `Hello! Welcome to ${org.name}. How can I help you today?`;

    const convId = crypto.randomUUID();
    const visitorToken = generateToken(24);
    const visitorTokenHash = hashToken(visitorToken);
    const now = new Date();

    await db.insert(schema.conversations).values({
      id: convId,
      orgId: org.id,
      channel,
      status: "open",
      priority: "normal",
      handledBy: "ai",
      language,
      visitorTokenHash,
      lastMessageAt: now,
      lastMessagePreview: greeting.slice(0, 140),
      unreadCount: 0,
      aiState: { step: "idle", language },
    });

    const msgId = crypto.randomUUID();
    const quickReplies =
      language === "kn"
        ? ["ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ", "ದರಗಳು", "ಸಮಯ", "ಸಿಬ್ಬಂದಿಯೊಂದಿಗೆ ಮಾತನಾಡಿ"]
        : language === "hi"
          ? ["अपॉइंटमेंट बुक करें", "सेवाओं के दाम", "खुलने का समय", "स्टाफ से बात करें"]
          : ["Book appointment", "Service prices", "Opening hours", "Talk to staff"];

    await db.insert(schema.messages).values({
      id: msgId,
      orgId: org.id,
      conversationId: convId,
      direction: "outbound",
      authorType: "ai",
      body: greeting,
      language,
      meta: { quick_replies: quickReplies },
      deliveryStatus: "read",
    });

    return res.status(201).json({
      conversationId: convId,
      visitorToken,
      messages: [
        {
          id: msgId,
          direction: "outbound",
          authorType: "ai",
          body: greeting,
          language,
          meta: { quick_replies: quickReplies },
          deliveryStatus: "read",
          createdAt: now.toISOString(),
        },
      ],
    });
  } catch (err) {
    return next(err);
  }
});

publicChatRouter.get("/conversations/:id/messages", async (req, res, next) => {
  try {
    const token = String(req.headers["x-visitor-token"] || req.query.token || "");
    if (!token) {
      return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Visitor token required." } });
    }
    const db = getDb();
    const convs = await db
      .select()
      .from(schema.conversations)
      .where(
        and(
          eq(schema.conversations.id, req.params.id),
          eq(schema.conversations.visitorTokenHash, hashToken(token))
        )
      )
      .limit(1);

    if (convs.length === 0) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Conversation not found." } });
    }

    const msgs = await db
      .select()
      .from(schema.messages)
      .where(
        and(
          eq(schema.messages.conversationId, convs[0].id),
          sql`${schema.messages.direction} != 'internal'`
        )
      )
      .orderBy(asc(schema.messages.createdAt));

    return res.json({ data: msgs, status: convs[0].status, aiPaused: convs[0].aiPaused });
  } catch (err) {
    return next(err);
  }
});

publicChatRouter.post("/conversations/:id/messages", publicChatLimiter, async (req, res, next) => {
  try {
    const token = String(req.headers["x-visitor-token"] || "");
    if (!token) {
      return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Visitor token required." } });
    }
    const parsed = publicChatMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Message must be between 1 and 1,000 characters." },
      });
    }

    const db = getDb();
    const convs = await db
      .select()
      .from(schema.conversations)
      .where(
        and(
          eq(schema.conversations.id, req.params.id),
          eq(schema.conversations.visitorTokenHash, hashToken(token))
        )
      )
      .limit(1);

    if (convs.length === 0) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Conversation not found." } });
    }
    const conv = convs[0];
    const now = new Date();
    const custMsgId = crypto.randomUUID();

    await db.insert(schema.messages).values({
      id: custMsgId,
      orgId: conv.orgId,
      conversationId: conv.id,
      direction: "inbound",
      authorType: "customer",
      body: parsed.data.body,
      language: parsed.data.language || conv.language,
      deliveryStatus: "read",
    });

    await db
      .update(schema.conversations)
      .set({
        lastMessageAt: now,
        lastMessagePreview: parsed.data.body.slice(0, 140),
        unreadCount: conv.unreadCount + 1,
      })
      .where(eq(schema.conversations.id, conv.id));

    // If staff took over ("aiPaused"), AI stays silent
    if (conv.aiPaused) {
      return res.status(201).json({
        customerMessageId: custMsgId,
        aiMessage: null,
        aiPaused: true,
      });
    }

    const ctx = await loadOrgBrainContext({
      orgId: conv.orgId,
      message: parsed.data.body,
      aiState: (conv.aiState as unknown as AiState) || { step: "idle", language: conv.language },
      channel: conv.channel,
      customerId: conv.customerId,
      forcedLanguage: parsed.data.language,
    });
    if (!ctx) {
      return res.status(500).json({ error: { code: "CONTEXT_ERROR", message: "Unable to respond." } });
    }

    const brain = getReceptionistBrain();
    const result = await brain.respond(ctx);
    const execRes = await executeBrainActions({
      orgId: conv.orgId,
      conversationId: conv.id,
      channel: conv.channel,
      result,
      ctx,
    });

    const aiMsgId = crypto.randomUUID();
    const replyBody = execRes.slotConflict
      ? "That time was just booked by someone else. Please pick another time or ask for fresh slots."
      : result.reply;

    await db.insert(schema.messages).values({
      id: aiMsgId,
      orgId: conv.orgId,
      conversationId: conv.id,
      direction: "outbound",
      authorType: "ai",
      body: replyBody,
      language: result.language,
      meta: {
        intent: result.intent,
        confidence: result.confidence,
        entities: result.entities,
        quick_replies: result.quick_replies,
        appointmentId: execRes.appointmentId,
      },
      deliveryStatus: "sent",
    });

    await db
      .update(schema.conversations)
      .set({
        language: result.language,
        aiState: result.new_ai_state as unknown as Record<string, unknown>,
        lastMessageAt: new Date(),
        lastMessagePreview: replyBody.slice(0, 140),
      })
      .where(eq(schema.conversations.id, conv.id));

    const adapter = getChannelAdapter(conv.channel === "whatsapp" ? "whatsapp" : "web_chat");
    await adapter.send({
      orgId: conv.orgId,
      channel: conv.channel === "whatsapp" ? "whatsapp" : "web_chat",
      to: conv.id,
      body: replyBody,
      relatedType: "conversation",
      relatedId: conv.id,
      messageId: aiMsgId,
    });

    return res.status(201).json({
      customerMessageId: custMsgId,
      aiMessage: {
        id: aiMsgId,
        direction: "outbound",
        authorType: "ai",
        body: replyBody,
        language: result.language,
        meta: {
          intent: result.intent,
          quick_replies: result.quick_replies,
          appointmentId: execRes.appointmentId,
        },
        deliveryStatus: "sent",
        createdAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    return next(err);
  }
});
