/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import cron from "node-cron";
import { and, eq, inArray, lte } from "drizzle-orm";
import {
  DEFAULT_TIMEZONE,
  formatDateOnlyInTz,
  formatTimeInTz,
  type LanguageCode,
} from "../../../shared/constants";
import { getChannelAdapter } from "../channels";
import { config, logger } from "../config";
import { getDb, schema } from "../db";
import { getZonedParts, zonedMinutesToUtc } from "../receptionist/slotFinder";

export function renderReminderTemplate(
  template: string,
  vars: {
    customer_first_name: string;
    business_name: string;
    service: string;
    staff: string;
    date: string;
    time: string;
    chat_link: string;
  }
): string {
  return template
    .replace(/\{customer_first_name\}/g, vars.customer_first_name)
    .replace(/\{business_name\}/g, vars.business_name)
    .replace(/\{service\}/g, vars.service)
    .replace(/\{staff\}/g, vars.staff)
    .replace(/\{date\}/g, vars.date)
    .replace(/\{time\}/g, vars.time)
    .replace(/\{chat_link\}/g, vars.chat_link);
}

/**
 * Shift times falling inside quiet hours (21:30 to 08:00 org local time) to 08:00 next morning.
 */
export function applyQuietHours(scheduledFor: Date, timeZone: string = DEFAULT_TIMEZONE): Date {
  const z = getZonedParts(scheduledFor, timeZone);
  const mins = z.minutesOfDay;
  if (mins >= 21 * 60 + 30) {
    // Shift to 08:00 next day
    const nextDay = new Date(Date.UTC(z.year, z.month - 1, z.day + 1, 12, 0, 0));
    const nextStr = getZonedParts(nextDay, timeZone).dateStr;
    return zonedMinutesToUtc(nextStr, 8 * 60, timeZone);
  }
  if (mins < 8 * 60) {
    // Shift to 08:00 same day
    return zonedMinutesToUtc(z.dateStr, 8 * 60, timeZone);
  }
  return scheduledFor;
}

export async function cancelRemindersForAppointment(appointmentId: string) {
  const db = getDb();
  await db
    .update(schema.reminders)
    .set({ status: "cancelled", skipReason: "appointment_cancelled" })
    .where(
      and(
        eq(schema.reminders.appointmentId, appointmentId),
        eq(schema.reminders.status, "scheduled")
      )
    );
}

export async function scheduleRemindersForAppointment(
  appointmentId: string,
  trigger: "before_appointment" | "after_completed" | "after_no_show" = "before_appointment"
) {
  const db = getDb();
  const appts = await db
    .select()
    .from(schema.appointments)
    .where(eq(schema.appointments.id, appointmentId))
    .limit(1);
  if (appts.length === 0) return;
  const appt = appts[0];

  const [orgs, rules] = await Promise.all([
    db.select().from(schema.organizations).where(eq(schema.organizations.id, appt.orgId)).limit(1),
    db
      .select()
      .from(schema.reminderRules)
      .where(
        and(
          eq(schema.reminderRules.orgId, appt.orgId),
          eq(schema.reminderRules.trigger, trigger),
          eq(schema.reminderRules.isActive, true)
        )
      ),
  ]);
  const org = orgs[0];
  if (!org || rules.length === 0) return;

  // Cancel any existing scheduled reminders for this appointment if rescheduling before_appointment
  if (trigger === "before_appointment") {
    await db
      .update(schema.reminders)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(schema.reminders.appointmentId, appt.id),
          eq(schema.reminders.status, "scheduled")
        )
      );
  }

  const now = new Date();
  const baseTime = trigger === "before_appointment" ? new Date(appt.startsAt) : now;

  const toInsert = [];
  for (const rule of rules) {
    let targetTime: Date;
    if (trigger === "before_appointment") {
      if (rule.offsetMinutes === 0) {
        // Immediate confirmation
        targetTime = now;
      } else {
        targetTime = new Date(baseTime.getTime() - rule.offsetMinutes * 60_000);
        if (targetTime <= now) continue; // already passed
        targetTime = applyQuietHours(targetTime, org.timezone);
      }
    } else {
      targetTime = applyQuietHours(
        new Date(baseTime.getTime() + rule.offsetMinutes * 60_000),
        org.timezone
      );
    }

    toInsert.push({
      id: crypto.randomUUID(),
      orgId: appt.orgId,
      ruleId: rule.id,
      appointmentId: appt.id,
      customerId: appt.customerId,
      channel: rule.channel,
      scheduledFor: targetTime,
      status: "scheduled" as const,
    });
  }

  if (toInsert.length > 0) {
    await db.insert(schema.reminders).values(toInsert);
  }
}

export async function processSingleReminder(reminderId: string): Promise<{ status: string; body?: string }> {
  const db = getDb();
  const rows = await db
    .select({
      reminder: schema.reminders,
      rule: schema.reminderRules,
      appt: schema.appointments,
      customer: schema.customers,
      service: schema.services,
      staff: schema.staff,
      org: schema.organizations,
    })
    .from(schema.reminders)
    .leftJoin(schema.reminderRules, eq(schema.reminders.ruleId, schema.reminderRules.id))
    .innerJoin(schema.appointments, eq(schema.reminders.appointmentId, schema.appointments.id))
    .innerJoin(schema.customers, eq(schema.reminders.customerId, schema.customers.id))
    .innerJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
    .innerJoin(schema.staff, eq(schema.appointments.staffId, schema.staff.id))
    .innerJoin(schema.organizations, eq(schema.reminders.orgId, schema.organizations.id))
    .where(eq(schema.reminders.id, reminderId))
    .limit(1);

  if (rows.length === 0) return { status: "missing" };
  const { reminder, rule, appt, customer, service, staff, org } = rows[0];

  if (appt.status === "cancelled" && rule?.trigger === "before_appointment") {
    await db
      .update(schema.reminders)
      .set({ status: "skipped", skipReason: "appointment_cancelled" })
      .where(eq(schema.reminders.id, reminder.id));
    return { status: "skipped" };
  }

  if (!customer.reminderConsent) {
    await db
      .update(schema.reminders)
      .set({ status: "skipped", skipReason: "no_consent" })
      .where(eq(schema.reminders.id, reminder.id));
    return { status: "skipped" };
  }

  const lang: LanguageCode = customer.preferredLanguage || "en";
  const rawTemplate =
    lang === "kn"
      ? rule?.templateKn || rule?.templateEn
      : lang === "hi"
        ? rule?.templateHi || rule?.templateEn
        : rule?.templateEn;

  const template =
    rawTemplate ||
    "Hi {customer_first_name}, a reminder of your {service} with {staff} at {business_name} on {date} at {time}.";

  const firstName = customer.fullName.split(/\s+/)[0] || customer.fullName;
  const renderedBody = renderReminderTemplate(template, {
    customer_first_name: firstName,
    business_name: org.name,
    service: service.name,
    staff: staff.fullName,
    date: formatDateOnlyInTz(appt.startsAt, org.timezone),
    time: formatTimeInTz(appt.startsAt, org.timezone),
    chat_link: `${config.APP_URL}/chat/${org.slug}`,
  });

  const adapter = getChannelAdapter(reminder.channel);
  const recipient = reminder.channel === "email" ? customer.email || customer.phone : customer.phone;
  await adapter.send({
    orgId: org.id,
    channel: reminder.channel,
    to: recipient,
    subject: reminder.channel === "email" ? `Reminder: ${service.name} at ${org.name}` : undefined,
    body: renderedBody,
    relatedType: "reminder",
    relatedId: reminder.id,
  });

  const now = new Date();
  await db
    .update(schema.reminders)
    .set({ status: "sent", sentAt: now, renderedBody })
    .where(eq(schema.reminders.id, reminder.id));

  await db.insert(schema.appointmentEvents).values({
    id: crypto.randomUUID(),
    orgId: org.id,
    appointmentId: appt.id,
    type: "reminder_sent",
    toValue: `${rule?.name || "Reminder"} (${reminder.channel})`,
    actorType: "system",
  });

  return { status: "sent", body: renderedBody };
}

let isReminderJobRunning = false;

export async function runReminderJob(): Promise<{ processed: number }> {
  if (isReminderJobRunning) return { processed: 0 };
  isReminderJobRunning = true;
  const startedAt = new Date();
  const jobId = crypto.randomUUID();
  let processed = 0;

  try {
    const db = getDb();
    const now = new Date();

    const due = await db
      .select({ id: schema.reminders.id })
      .from(schema.reminders)
      .where(and(eq(schema.reminders.status, "scheduled"), lte(schema.reminders.scheduledFor, now)))
      .limit(50);

    if (due.length > 0) {
      const ids = due.map((d) => d.id);
      // Atomic claim by marking updatedAt before processing
      await db
        .update(schema.reminders)
        .set({ updatedAt: now })
        .where(and(inArray(schema.reminders.id, ids), eq(schema.reminders.status, "scheduled")));

      for (const id of ids) {
        await processSingleReminder(id);
        processed++;
      }
    }

    await db.insert(schema.jobRuns).values({
      id: jobId,
      jobName: "reminders_dispatch",
      startedAt,
      finishedAt: new Date(),
      status: "ok",
      itemsProcessed: processed,
    });
  } catch (err) {
    logger.error({ err }, "Reminder job failed");
    try {
      const db = getDb();
      await db.insert(schema.jobRuns).values({
        id: jobId,
        jobName: "reminders_dispatch",
        startedAt,
        finishedAt: new Date(),
        status: "error",
        itemsProcessed: processed,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    } catch {
      // ignore
    }
  } finally {
    isReminderJobRunning = false;
  }

  return { processed };
}

let cronTask: ReturnType<typeof cron.schedule> | null = null;

export function startReminderScheduler() {
  if (cronTask || config.NODE_ENV === "test") return;
  cronTask = cron.schedule("* * * * *", () => {
    void runReminderJob();
  });
  logger.info("Reminder scheduler started (every 1 minute)");
}

export function stopReminderScheduler() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
}
