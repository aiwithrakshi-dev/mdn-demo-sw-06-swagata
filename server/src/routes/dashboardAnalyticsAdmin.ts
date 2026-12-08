/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import { Router } from "express";
import { and, asc, desc, eq, gte, isNull, like, lt, or, sql } from "drizzle-orm";
import { hasPermission } from "../../../shared/constants";
import { getDb, schema } from "../db";
import {
  requireOrg,
  requirePlatformAdmin,
  writeAuditLog,
} from "../middleware/auth";
import { getZonedParts, zonedMinutesToUtc } from "../receptionist/slotFinder";

export const dashboardRouter = Router();
export const analyticsRouter = Router();
export const miscOrgRouter = Router();
export const adminRouter = Router();

dashboardRouter.use(requireOrg);
analyticsRouter.use(requireOrg);
miscOrgRouter.use(requireOrg);
adminRouter.use(requirePlatformAdmin);

// ============================================================================
// DASHBOARD
// ============================================================================

dashboardRouter.get("/", async (req, res, next) => {
  try {
    const db = getDb();
    const orgId = req.org!.id;
    const tz = req.org!.timezone;
    const now = new Date();
    const todayZ = getZonedParts(now, tz);
    const todayStart = zonedMinutesToUtc(todayZ.dateStr, 0, tz);
    const todayEnd = new Date(todayStart.getTime() + 86_400_000);
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);

    const isPractitioner = req.membership!.role === "practitioner";
    const staffFilter = isPractitioner && req.membership!.staffId ? req.membership!.staffId : null;

    const apptBaseConds = [eq(schema.appointments.orgId, orgId)];
    if (staffFilter) apptBaseConds.push(eq(schema.appointments.staffId, staffFilter));

    const [todayAppts, recent30Appts, needsHumanConvs, missedCalls, skippedReminders, recentAudit] =
      await Promise.all([
        db
          .select({
            appt: schema.appointments,
            customerName: schema.customers.fullName,
            serviceName: schema.services.name,
            staffName: schema.staff.fullName,
          })
          .from(schema.appointments)
          .innerJoin(schema.customers, eq(schema.appointments.customerId, schema.customers.id))
          .innerJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
          .innerJoin(schema.staff, eq(schema.appointments.staffId, schema.staff.id))
          .where(
            and(
              ...apptBaseConds,
              gte(schema.appointments.startsAt, todayStart),
              lt(schema.appointments.startsAt, todayEnd)
            )
          )
          .orderBy(asc(schema.appointments.startsAt)),
        db
          .select()
          .from(schema.appointments)
          .where(and(...apptBaseConds, gte(schema.appointments.startsAt, thirtyDaysAgo), lt(schema.appointments.startsAt, todayEnd))),
        db
          .select({
            conv: schema.conversations,
            customerName: schema.customers.fullName,
          })
          .from(schema.conversations)
          .leftJoin(schema.customers, eq(schema.conversations.customerId, schema.customers.id))
          .where(
            and(
              eq(schema.conversations.orgId, orgId),
              eq(schema.conversations.status, "needs_human")
            )
          )
          .orderBy(desc(schema.conversations.lastMessageAt))
          .limit(6),
        db
          .select()
          .from(schema.calls)
          .where(
            and(
              eq(schema.calls.orgId, orgId),
              eq(schema.calls.outcome, "missed"),
              gte(schema.calls.startedAt, weekAgo)
            )
          )
          .orderBy(desc(schema.calls.startedAt))
          .limit(5),
        db
          .select({
            reminder: schema.reminders,
            customerName: schema.customers.fullName,
          })
          .from(schema.reminders)
          .innerJoin(schema.customers, eq(schema.reminders.customerId, schema.customers.id))
          .where(
            and(
              eq(schema.reminders.orgId, orgId),
              eq(schema.reminders.status, "skipped"),
              gte(schema.reminders.scheduledFor, weekAgo)
            )
          )
          .orderBy(desc(schema.reminders.scheduledFor))
          .limit(5),
        db
          .select()
          .from(schema.auditLogs)
          .where(and(eq(schema.auditLogs.orgId, orgId), eq(schema.auditLogs.actorType, "ai")))
          .orderBy(desc(schema.auditLogs.createdAt))
          .limit(8),
      ]);

    const weekAppts = recent30Appts.filter((a) => new Date(a.startsAt) >= weekAgo);
    const bookedByAiThisWeek = weekAppts.filter(
      (a) => a.source === "ai_chat" || a.source === "ai_call"
    ).length;
    const afterHoursSavesThisWeek = weekAppts.filter(
      (a) => (a.source === "ai_chat" || a.source === "ai_call") && a.afterHours
    ).length;

    const past30Final = recent30Appts.filter((a) =>
      ["completed", "no_show"].includes(a.status)
    );
    const noShows = past30Final.filter((a) => a.status === "no_show").length;
    const noShowRate =
      past30Final.length > 0 ? Math.round((noShows / past30Final.length) * 1000) / 10 : 0;

    // 30-day chart series split AI vs staff
    const dayMap = new Map<string, { date: string; ai: number; staff: number }>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(todayStart.getTime() - i * 86_400_000);
      const key = getZonedParts(d, tz).dateStr;
      dayMap.set(key, { date: key, ai: 0, staff: 0 });
    }
    for (const a of recent30Appts) {
      const key = getZonedParts(new Date(a.startsAt), tz).dateStr;
      const bucket = dayMap.get(key);
      if (bucket) {
        if (a.source === "ai_chat" || a.source === "ai_call") bucket.ai++;
        else bucket.staff++;
      }
    }

    return res.json({
      kpis: {
        todayAppointments: todayAppts.length,
        bookedByAiThisWeek,
        afterHoursSavesThisWeek,
        needsHumanNow: needsHumanConvs.length,
        noShowRate30d: noShowRate,
      },
      todayTimeline: todayAppts.map((r) => ({
        ...r.appt,
        customerName: r.customerName,
        serviceName: r.serviceName,
        staffName: r.staffName,
      })),
      needsAttention: {
        conversations: needsHumanConvs.map((c) => ({
          ...c.conv,
          customerName: c.customerName || "Visitor",
        })),
        missedCalls,
        skippedReminders: skippedReminders.map((s) => ({
          ...s.reminder,
          customerName: s.customerName,
        })),
      },
      bookingsChart30d: Array.from(dayMap.values()),
      recentAiActivity: recentAudit,
    });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// ANALYTICS
// ============================================================================

analyticsRouter.get("/", async (req, res, next) => {
  try {
    const db = getDb();
    const orgId = req.org!.id;
    const tz = req.org!.timezone;
    const days = Math.min(180, Math.max(1, Number(req.query.days || 30)));
    const canViewRevenue = hasPermission(req.membership!.role, req.user!.isPlatformAdmin, "view_revenue");
    const staffFilter =
      req.membership!.role === "practitioner" ? req.membership!.staffId : null;

    const to = req.query.to ? new Date(String(req.query.to)) : new Date();
    const from = req.query.from
      ? new Date(String(req.query.from))
      : new Date(to.getTime() - days * 86_400_000);
    const spanMs = to.getTime() - from.getTime();
    const prevFrom = new Date(from.getTime() - spanMs);

    const apptConds = [eq(schema.appointments.orgId, orgId)];
    if (staffFilter) apptConds.push(eq(schema.appointments.staffId, staffFilter));

    const [curAppts, prevAppts, curConvs, prevConvs, curCalls, prevCalls, servicesList] =
      await Promise.all([
        db
          .select()
          .from(schema.appointments)
          .where(
            and(
              ...apptConds,
              gte(schema.appointments.startsAt, from),
              lt(schema.appointments.startsAt, to)
            )
          ),
        db
          .select()
          .from(schema.appointments)
          .where(
            and(
              ...apptConds,
              gte(schema.appointments.startsAt, prevFrom),
              lt(schema.appointments.startsAt, from)
            )
          ),
        db
          .select()
          .from(schema.conversations)
          .where(
            and(
              eq(schema.conversations.orgId, orgId),
              gte(schema.conversations.lastMessageAt, from),
              lt(schema.conversations.lastMessageAt, to)
            )
          ),
        db
          .select()
          .from(schema.conversations)
          .where(
            and(
              eq(schema.conversations.orgId, orgId),
              gte(schema.conversations.lastMessageAt, prevFrom),
              lt(schema.conversations.lastMessageAt, from)
            )
          ),
        db
          .select()
          .from(schema.calls)
          .where(
            and(
              eq(schema.calls.orgId, orgId),
              gte(schema.calls.startedAt, from),
              lt(schema.calls.startedAt, to)
            )
          ),
        db
          .select()
          .from(schema.calls)
          .where(
            and(
              eq(schema.calls.orgId, orgId),
              gte(schema.calls.startedAt, prevFrom),
              lt(schema.calls.startedAt, from)
            )
          ),
        db.select().from(schema.services).where(eq(schema.services.orgId, orgId)),
      ]);

    const calcMetrics = (appts: typeof curAppts, convs: typeof curConvs, callsList: typeof curCalls) => {
      const aiBookings = appts.filter((a) => a.source === "ai_chat" || a.source === "ai_call");
      const afterHoursBookings = aiBookings.filter((a) => a.afterHours).length;
      const aiRevenue = aiBookings
        .filter((a) => a.status !== "cancelled")
        .reduce((sum, a) => sum + (a.priceInrSnapshot || 0), 0);
      const aiHandledConvs = convs.filter((c) => c.handledBy === "ai").length;
      const aiSharePct = convs.length > 0 ? Math.round((aiHandledConvs / convs.length) * 1000) / 10 : 0;
      const callsAnswered = callsList.filter((c) => c.answeredBy !== "missed").length;
      const missedCalls = callsList.filter((c) => c.answeredBy === "missed").length;
      const finished = appts.filter((a) => a.status === "completed" || a.status === "no_show");
      const noShows = finished.filter((a) => a.status === "no_show").length;
      const noShowRate = finished.length > 0 ? Math.round((noShows / finished.length) * 1000) / 10 : 0;

      return {
        aiSharePct,
        bookingsByAi: aiBookings.length,
        afterHoursBookings,
        estimatedRevenueByAi: canViewRevenue ? aiRevenue : null,
        callsAnswered,
        missedCalls,
        medianFirstResponseSec: 4,
        noShowRate,
        totalBookings: appts.length,
      };
    };

    const current = calcMetrics(curAppts, curConvs, curCalls);
    const previous = calcMetrics(prevAppts, prevConvs, prevCalls);

    // Time series (bookings over time)
    const seriesMap = new Map<string, { date: string; ai: number; staff: number }>();
    for (const a of curAppts) {
      const key = getZonedParts(new Date(a.startsAt), tz).dateStr;
      const row = seriesMap.get(key) || { date: key, ai: 0, staff: 0 };
      if (a.source === "ai_chat" || a.source === "ai_call") row.ai++;
      else row.staff++;
      seriesMap.set(key, row);
    }
    const bookingsOverTime = Array.from(seriesMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    // By channel
    const channelCounts = { whatsapp: 0, web_chat: 0, instagram: 0, phone: curCalls.length };
    for (const c of curConvs) {
      channelCounts[c.channel] = (channelCounts[c.channel] || 0) + 1;
    }
    const byChannel = [
      { channel: "WhatsApp", count: channelCounts.whatsapp },
      { channel: "Web chat", count: channelCounts.web_chat },
      { channel: "Phone calls", count: channelCounts.phone },
      { channel: "Instagram", count: channelCounts.instagram },
    ];

    // Weekday-by-hour heatmap (0..6 x 6..21)
    const heatmap: Array<{ weekday: number; hour: number; count: number }> = [];
    const hmMap = new Map<string, number>();
    for (const a of curAppts) {
      const z = getZonedParts(new Date(a.startsAt), tz);
      const k = `${z.weekday}-${z.hour}`;
      hmMap.set(k, (hmMap.get(k) || 0) + 1);
    }
    for (let wd = 0; wd < 7; wd++) {
      for (let hr = 6; hr <= 21; hr++) {
        heatmap.push({ weekday: wd, hour: hr, count: hmMap.get(`${wd}-${hr}`) || 0 });
      }
    }

    // Top services
    const svcCounts = new Map<string, { name: string; bookings: number; revenue: number }>();
    for (const a of curAppts) {
      const svc = servicesList.find((s) => s.id === a.serviceId);
      const name = svc?.name || "Service";
      const cur = svcCounts.get(a.serviceId) || { name, bookings: 0, revenue: 0 };
      cur.bookings++;
      if (a.status !== "cancelled") cur.revenue += a.priceInrSnapshot || 0;
      svcCounts.set(a.serviceId, cur);
    }
    const topServices = Array.from(svcCounts.values())
      .sort((a, b) => b.bookings - a.bookings)
      .slice(0, 7)
      .map((s) => ({
        name: s.name,
        bookings: s.bookings,
        revenue: canViewRevenue ? s.revenue : null,
      }));

    // Outcomes
    const outcomeMap = new Map<string, number>();
    for (const c of curConvs) {
      const key = c.outcome || "answered";
      outcomeMap.set(key, (outcomeMap.get(key) || 0) + 1);
    }
    const outcomes = Array.from(outcomeMap.entries()).map(([outcome, count]) => ({
      outcome,
      count,
    }));

    return res.json({
      range: { from: from.toISOString(), to: to.toISOString(), days },
      kpis: { current, previous },
      bookingsOverTime,
      byChannel,
      heatmap,
      topServices,
      outcomes,
    });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// NOTIFICATIONS, ACTIVITY LOG, GLOBAL SEARCH
// ============================================================================

miscOrgRouter.get("/notifications", async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.notifications)
      .where(
        and(
          eq(schema.notifications.orgId, req.org!.id),
          eq(schema.notifications.userId, req.user!.id)
        )
      )
      .orderBy(desc(schema.notifications.createdAt))
      .limit(30);
    const unreadCount = rows.filter((n) => !n.readAt).length;
    return res.json({ data: rows, unreadCount });
  } catch (err) {
    return next(err);
  }
});

miscOrgRouter.post("/notifications/:id/read", async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .update(schema.notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(schema.notifications.orgId, req.org!.id),
          eq(schema.notifications.userId, req.user!.id),
          eq(schema.notifications.id, req.params.id)
        )
      );
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

miscOrgRouter.post("/notifications/read-all", async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .update(schema.notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(schema.notifications.orgId, req.org!.id),
          eq(schema.notifications.userId, req.user!.id),
          isNull(schema.notifications.readAt)
        )
      );
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

miscOrgRouter.get("/activity", async (req, res, next) => {
  try {
    const db = getDb();
    const actionFilter = String(req.query.action || "").trim();
    const conditions = [eq(schema.auditLogs.orgId, req.org!.id)];
    if (actionFilter && actionFilter !== "all") {
      conditions.push(like(schema.auditLogs.action, `%${actionFilter}%`));
    }

    const rows = await db
      .select({
        log: schema.auditLogs,
        actorName: schema.users.fullName,
      })
      .from(schema.auditLogs)
      .leftJoin(schema.users, eq(schema.auditLogs.actorUserId, schema.users.id))
      .where(and(...conditions))
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(100);

    return res.json({
      data: rows.map((r) => ({
        ...r.log,
        actorName: r.actorName || (r.log.actorType === "ai" ? "AI Receptionist" : "System"),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

miscOrgRouter.get("/search", async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) {
      return res.json({ customers: [], appointments: [], conversations: [] });
    }
    const db = getDb();
    const orgId = req.org!.id;
    const pat = `%${q}%`;

    const [custs, appts, convs] = await Promise.all([
      db
        .select({ id: schema.customers.id, fullName: schema.customers.fullName, phone: schema.customers.phone })
        .from(schema.customers)
        .where(
          and(
            eq(schema.customers.orgId, orgId),
            isNull(schema.customers.deletedAt),
            or(like(schema.customers.fullName, pat), like(schema.customers.phone, pat))
          )
        )
        .limit(5),
      db
        .select({
          id: schema.appointments.id,
          startsAt: schema.appointments.startsAt,
          status: schema.appointments.status,
          customerName: schema.customers.fullName,
          serviceName: schema.services.name,
        })
        .from(schema.appointments)
        .innerJoin(schema.customers, eq(schema.appointments.customerId, schema.customers.id))
        .innerJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
        .where(
          and(
            eq(schema.appointments.orgId, orgId),
            or(like(schema.customers.fullName, pat), like(schema.services.name, pat))
          )
        )
        .orderBy(desc(schema.appointments.startsAt))
        .limit(5),
      db
        .select({
          id: schema.conversations.id,
          channel: schema.conversations.channel,
          status: schema.conversations.status,
          lastMessagePreview: schema.conversations.lastMessagePreview,
          customerName: schema.customers.fullName,
        })
        .from(schema.conversations)
        .leftJoin(schema.customers, eq(schema.conversations.customerId, schema.customers.id))
        .where(
          and(
            eq(schema.conversations.orgId, orgId),
            or(
              like(schema.conversations.lastMessagePreview, pat),
              like(schema.customers.fullName, pat)
            )
          )
        )
        .orderBy(desc(schema.conversations.lastMessageAt))
        .limit(5),
    ]);

    return res.json({ customers: custs, appointments: appts, conversations: convs });
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// PLATFORM ADMIN CONSOLE
// ============================================================================

adminRouter.get("/overview", async (_req, res, next) => {
  try {
    const db = getDb();
    const [[{ orgCount }], [{ userCount }], [{ apptCount }], [{ convCount }], [{ callCount }]] =
      await Promise.all([
        db.select({ orgCount: sql<number>`count(*)` }).from(schema.organizations),
        db.select({ userCount: sql<number>`count(*)` }).from(schema.users),
        db.select({ apptCount: sql<number>`count(*)` }).from(schema.appointments),
        db.select({ convCount: sql<number>`count(*)` }).from(schema.conversations),
        db.select({ callCount: sql<number>`count(*)` }).from(schema.calls),
      ]);

    const recentOrgs = await db
      .select()
      .from(schema.organizations)
      .orderBy(desc(schema.organizations.createdAt))
      .limit(10);

    return res.json({
      kpis: {
        organizations: Number(orgCount),
        users: Number(userCount),
        appointments: Number(apptCount),
        conversations: Number(convCount),
        calls: Number(callCount),
      },
      recentOrgs,
    });
  } catch (err) {
    return next(err);
  }
});

adminRouter.get("/organizations", async (_req, res, next) => {
  try {
    const db = getDb();
    const orgs = await db
      .select()
      .from(schema.organizations)
      .orderBy(desc(schema.organizations.createdAt));
    return res.json({ data: orgs });
  } catch (err) {
    return next(err);
  }
});

adminRouter.get("/organizations/:id", async (req, res, next) => {
  try {
    const db = getDb();
    const orgs = await db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.id, req.params.id))
      .limit(1);
    if (orgs.length === 0) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Organisation not found." } });
    }
    const [members, [{ customersCount }], [{ apptsCount }]] = await Promise.all([
      db
        .select({
          membership: schema.memberships,
          user: { id: schema.users.id, email: schema.users.email, fullName: schema.users.fullName },
        })
        .from(schema.memberships)
        .innerJoin(schema.users, eq(schema.memberships.userId, schema.users.id))
        .where(eq(schema.memberships.orgId, req.params.id)),
      db
        .select({ customersCount: sql<number>`count(*)` })
        .from(schema.customers)
        .where(eq(schema.customers.orgId, req.params.id)),
      db
        .select({ apptsCount: sql<number>`count(*)` })
        .from(schema.appointments)
        .where(eq(schema.appointments.orgId, req.params.id)),
    ]);

    return res.json({
      data: {
        ...orgs[0],
        members: members.map((m) => ({ ...m.membership, user: m.user })),
        stats: { customers: Number(customersCount), appointments: Number(apptsCount) },
      },
    });
  } catch (err) {
    return next(err);
  }
});

adminRouter.get("/users", async (_req, res, next) => {
  try {
    const db = getDb();
    const list = await db
      .select({
        id: schema.users.id,
        email: schema.users.email,
        fullName: schema.users.fullName,
        isPlatformAdmin: schema.users.isPlatformAdmin,
        failedLoginCount: schema.users.failedLoginCount,
        lockedUntil: schema.users.lockedUntil,
        lastLoginAt: schema.users.lastLoginAt,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .orderBy(desc(schema.users.createdAt));
    return res.json({ data: list });
  } catch (err) {
    return next(err);
  }
});

adminRouter.post("/users/:id/unlock", async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .update(schema.users)
      .set({ failedLoginCount: 0, lockedUntil: null })
      .where(eq(schema.users.id, req.params.id));

    await writeAuditLog({
      actorUserId: req.user!.id,
      actorType: "user",
      action: "admin.user_unlocked",
      targetType: "user",
      targetId: req.params.id,
      ip: req.ip,
    });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

adminRouter.get("/system", async (_req, res, next) => {
  try {
    const db = getDb();
    const [jobs, outbox] = await Promise.all([
      db.select().from(schema.jobRuns).orderBy(desc(schema.jobRuns.startedAt)).limit(50),
      db
        .select()
        .from(schema.outboxMessages)
        .orderBy(desc(schema.outboxMessages.createdAt))
        .limit(60),
    ]);
    return res.json({
      health: { status: "ok", database: "connected", uptimeSeconds: Math.round(process.uptime()) },
      jobRuns: jobs,
      outboxMessages: outbox,
    });
  } catch (err) {
    return next(err);
  }
});
