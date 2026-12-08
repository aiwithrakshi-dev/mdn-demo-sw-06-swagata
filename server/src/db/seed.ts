/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { faker } from "@faker-js/faker";
import { eq } from "drizzle-orm";
import { DEFAULT_TIMEZONE, type LanguageCode, type OrgType } from "../../../shared/constants";
import { getZonedParts, zonedMinutesToUtc } from "../receptionist/slotFinder";
import {
  getDefaultFaqsForType,
  getDefaultReminderRules,
  getDefaultServicesForType,
} from "./defaults";
import { closeDb, getDb, schema } from "./index";

const KARNATAKA_FIRST_NAMES = [
  "Shreya", "Mohammed", "Lakshmi", "Rahul", "Pooja", "Vikram", "Ayesha", "Sunil",
  "Deepak", "Kavitha", "Rohan", "Nandini", "Arjun", "Divya", "Karthik", "Sneha",
  "Praveen", "Anjali", "Harish", "Meghana", "Suresh", "Bhavana", "Manoj", "Rakshitha",
  "Nikhil", "Swathi", "Ganesh", "Priyanka", "Chetan", "Keerthi", "Vinay", "Aishwarya",
  "Ramesh", "Sahana", "Ashwin", "Spoorthi", "Naveen", "Chaitra", "Kiran", "Pallavi",
];

const KARNATAKA_LAST_NAMES = [
  "Hegde", "Irfan", "Narayan", "Deshpande", "Gowda", "Patil", "Khan", "Kumar",
  "Rao", "Shetty", "Kulkarni", "Bhat", "Murthy", "Naik", "Reddy", "Joshi",
  "Prasad", "Sharma", "Kamath", "Pai", "Acharya", "Shastri", "Ali", "Verma",
];

const ORG_TAGS: Record<OrgType, string[]> = {
  clinic: ["VIP", "Insurance", "Braces patient", "Senior citizen", "Referral", "Regular"],
  salon: ["VIP", "Bridal 2027", "Colour regular", "Referral", "Weekend client"],
  gym: ["Morning batch", "Evening batch", "PT client", "Annual member", "Referral", "Trial"],
};

interface DemoOrgConfig {
  slug: string;
  name: string;
  type: OrgType;
  city: string;
  state: string;
  postalCode: string;
  address: string;
  phone: string;
  email: string;
  mapsUrl: string;
  phonePrefix: number; // 1000, 2000, 3000
  staff: Array<{ fullName: string; title: string; languages: LanguageCode[] }>;
}

const DEMO_ORGS: DemoOrgConfig[] = [
  {
    slug: "kaveri-dental",
    name: "Kaveri Dental Studio",
    type: "clinic",
    city: "Hassan",
    state: "Karnataka",
    postalCode: "573201",
    address: "42 BM Road, Near Hemavathi Circle, Hassan",
    phone: "+91 90000 01000",
    email: "hello@kaveri.demo",
    mapsUrl: "https://maps.google.com/?q=Hassan+Karnataka",
    phonePrefix: 1000,
    staff: [
      { fullName: "Dr. Ananya Rao", title: "Lead Dentist", languages: ["en", "kn"] },
      { fullName: "Dr. Imran Sheikh", title: "Orthodontist", languages: ["en", "hi"] },
      { fullName: "Dr. Meghana Gowda", title: "Dentist", languages: ["en", "kn"] },
      { fullName: "Lakshmi N", title: "Dental Hygienist", languages: ["kn", "en"] },
    ],
  },
  {
    slug: "mallige-lounge",
    name: "Mallige Hair and Skin Lounge",
    type: "salon",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560011",
    address: "18 11th Main, 4th Block Jayanagar, Bengaluru",
    phone: "+91 90000 02000",
    email: "hello@mallige.demo",
    mapsUrl: "https://maps.google.com/?q=Jayanagar+Bengaluru",
    phonePrefix: 2000,
    staff: [
      { fullName: "Priya Shetty", title: "Senior Stylist", languages: ["en", "kn"] },
      { fullName: "Arjun Rao", title: "Stylist", languages: ["en", "kn", "hi"] },
      { fullName: "Kavya M", title: "Skin Therapist", languages: ["kn", "en"] },
      { fullName: "Neha Kulkarni", title: "Bridal Artist", languages: ["en", "hi"] },
      { fullName: "Ravi Kumar", title: "Barber", languages: ["kn", "hi", "en"] },
    ],
  },
  {
    slug: "ironline-fitness",
    name: "Ironline Fitness Hub",
    type: "gym",
    city: "Mysuru",
    state: "Karnataka",
    postalCode: "570009",
    address: "105 Kalidasa Road, VV Mohalla, Mysuru",
    phone: "+91 90000 03000",
    email: "hello@ironline.demo",
    mapsUrl: "https://maps.google.com/?q=VV+Mohalla+Mysuru",
    phonePrefix: 3000,
    staff: [
      { fullName: "Coach Kiran Bhat", title: "Strength Coach", languages: ["en", "kn"] },
      { fullName: "Coach Sana Ali", title: "Yoga & Mobility", languages: ["en", "hi"] },
      { fullName: "Coach Darshan P", title: "Personal Trainer", languages: ["kn", "en"] },
      { fullName: "Coach Rekha S", title: "Nutrition Specialist", languages: ["en", "kn", "hi"] },
    ],
  },
];

async function batchInsert<T>(
  table: any,
  rows: T[],
  chunkSize = 200
) {
  const db = getDb();
  for (let i = 0; i < rows.length; i += chunkSize) {
    await db.insert(table).values(rows.slice(i, i + chunkSize));
  }
}

export async function seedSingleOrganizationData(
  orgCfg: DemoOrgConfig,
  orgId: string,
  ownerUserId: string,
  seedOffset: number
) {
  faker.seed(42 + seedOffset);
  const db = getDb();
  const now = new Date();
  const tz = DEFAULT_TIMEZONE;

  // 1. Business hours
  const hours = Array.from({ length: 7 }, (_, weekday) => {
    if (orgCfg.type === "clinic") {
      return {
        id: crypto.randomUUID(),
        orgId,
        weekday,
        isClosed: weekday === 0,
        opensAt: weekday === 0 ? null : "09:30",
        closesAt: weekday === 0 ? null : "19:30",
        breakStartsAt: weekday === 0 ? null : "13:30",
        breakEndsAt: weekday === 0 ? null : "14:30",
      };
    }
    if (orgCfg.type === "salon") {
      return {
        id: crypto.randomUUID(),
        orgId,
        weekday,
        isClosed: false,
        opensAt: weekday === 2 ? "12:00" : "10:00",
        closesAt: "21:00",
        breakStartsAt: null,
        breakEndsAt: null,
      };
    }
    return {
      id: crypto.randomUUID(),
      orgId,
      weekday,
      isClosed: false,
      opensAt: weekday === 0 ? "06:00" : "05:30",
      closesAt: weekday === 0 ? "12:00" : "22:00",
      breakStartsAt: null,
      breakEndsAt: null,
    };
  });
  await db.insert(schema.businessHours).values(hours);

  // Add one upcoming holiday (14 days from today)
  const holidayDate = new Date(now.getTime() + 14 * 86_400_000);
  const holidayStr = getZonedParts(holidayDate, tz).dateStr;
  await db.insert(schema.holidays).values({
    id: crypto.randomUUID(),
    orgId,
    date: holidayStr,
    label: "Regional Festival Holiday",
    isClosed: true,
    opensAt: null,
    closesAt: null,
  });

  // 2. Services
  const svcDefs = getDefaultServicesForType(orgCfg.type);
  const serviceRows = svcDefs.map((s, idx) => ({
    id: crypto.randomUUID(),
    orgId,
    name: s.name,
    description: s.description,
    aliases: s.aliases,
    durationMinutes: s.durationMinutes,
    bufferMinutes: s.bufferMinutes,
    priceInr: s.priceInr,
    isBookableOnline: true,
    sortOrder: idx,
  }));
  await db.insert(schema.services).values(serviceRows);

  // 3. Staff, hours, services
  const staffRows = orgCfg.staff.map((st, idx) => ({
    id: crypto.randomUUID(),
    orgId,
    fullName: st.fullName,
    title: st.title,
    languages: st.languages,
    isActive: true,
    sortOrder: idx,
  }));
  await db.insert(schema.staff).values(staffRows);

  const staffHourRows: any[] = [];
  const staffServiceRows: any[] = [];
  for (const st of staffRows) {
    for (const h of hours) {
      if (!h.isClosed && h.opensAt && h.closesAt) {
        staffHourRows.push({
          id: crypto.randomUUID(),
          orgId,
          staffId: st.id,
          weekday: h.weekday,
          startsAt: h.opensAt,
          endsAt: h.closesAt,
        });
      }
    }
    for (const svc of serviceRows) {
      staffServiceRows.push({
        orgId,
        staffId: st.id,
        serviceId: svc.id,
      });
    }
  }
  await batchInsert(schema.staffHours, staffHourRows);
  await batchInsert(schema.staffServices, staffServiceRows);

  // 4. Receptionist settings & FAQs & Reminder Rules
  const persona = orgCfg.type === "clinic" ? "Asha" : orgCfg.type === "salon" ? "Meera" : "Kavya";
  await db.insert(schema.receptionistSettings).values({
    id: crypto.randomUUID(),
    orgId,
    displayName: `${persona} from ${orgCfg.name}`,
    greetingEn: `Hello! I'm ${persona} from ${orgCfg.name}. How can I help you today?`,
    greetingKn: `ನಮಸ್ಕಾರ! ನಾನು ${orgCfg.name} ಇಂದ ${persona}. ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?`,
    greetingHi: `नमस्ते! मैं ${orgCfg.name} से ${persona} हूँ। आज मैं आपकी क्या मदद कर सकती हूँ?`,
    tone: "warm",
    languagesEnabled: ["en", "kn", "hi"],
    canBook: true,
    canReschedule: true,
    canCancel: true,
    minLeadMinutes: 60,
    maxDaysAhead: 30,
    handoffKeywords: ["manager", "complaint", "refund", "urgent"],
    afterHoursMessage: `We are currently closed, but I can still book your next visit at ${orgCfg.name}.`,
    emergencyMessage:
      "This sounds like an urgent medical emergency. Please call 112 (or 108 for an ambulance) immediately. Our clinic team has been alerted.",
  });

  const faqDefs = getDefaultFaqsForType(orgCfg.type, orgCfg.name);
  await db.insert(schema.faqs).values(
    faqDefs.map((f, idx) => ({
      id: crypto.randomUUID(),
      orgId,
      question: f.question,
      answerEn: f.answerEn,
      answerKn: f.answerKn,
      answerHi: f.answerHi,
      keywords: f.keywords,
      isActive: true,
      sortOrder: idx,
    }))
  );

  const ruleRows = getDefaultReminderRules(orgId);
  await db.insert(schema.reminderRules).values(ruleRows);

  // 5. Customers (170 per org)
  const customerCount = 170;
  const tagPool = ORG_TAGS[orgCfg.type];
  const customerRows: any[] = [];
  for (let i = 0; i < customerCount; i++) {
    const fn = KARNATAKA_FIRST_NAMES[i % KARNATAKA_FIRST_NAMES.length];
    const ln = KARNATAKA_LAST_NAMES[(i * 7 + Math.floor(i / 10)) % KARNATAKA_LAST_NAMES.length];
    const fullName = `${fn} ${ln}`;
    const phoneNum = `+9190000${String(orgCfg.phonePrefix + i + 1).padStart(5, "0")}`;
    const r = faker.number.float({ min: 0, max: 1 });
    const preferredLanguage: LanguageCode = r < 0.55 ? "en" : r < 0.85 ? "kn" : "hi";
    const tags: string[] = [];
    if (faker.number.float({ min: 0, max: 1 }) < 0.4) {
      tags.push(faker.helpers.arrayElement(tagPool));
    }
    const firstSeen = new Date(now.getTime() - faker.number.int({ min: 5, max: 120 }) * 86_400_000);
    customerRows.push({
      id: crypto.randomUUID(),
      orgId,
      fullName,
      phone: phoneNum,
      email: `${fn.toLowerCase()}.${ln.toLowerCase()}${i}@customer.demo`,
      preferredLanguage,
      notes: i % 5 === 0 ? "Prefers evening slots after 5 pm." : null,
      tags,
      reminderConsent: faker.number.float({ min: 0, max: 1 }) < 0.85,
      source: faker.helpers.arrayElement(["chat", "call", "walk_in", "manual"] as const),
      firstSeenAt: firstSeen,
      lastVisitAt: null as Date | null,
      visitCount: 0,
      noShowCount: 0,
    });
  }

  // 6. Appointments (last 90 days + next 30 days, strictly ZERO overlaps per staff!)
  const appointmentRows: any[] = [];
  const appointmentEventRows: any[] = [];
  const reminderRows: any[] = [];

  const todayZ = getZonedParts(now, tz);
  const custVisits = new Map<string, { count: number; noShows: number; lastVisit: Date | null }>();

  for (let dayOffset = -90; dayOffset <= 30; dayOffset++) {
    const dayUtcNoon = new Date(Date.UTC(todayZ.year, todayZ.month - 1, todayZ.day + dayOffset, 12, 0, 0));
    const dz = getZonedParts(dayUtcNoon, tz);
    if (dz.dateStr === holidayStr) continue;
    const bh = hours.find((h) => h.weekday === dz.weekday);
    if (!bh || bh.isClosed || !bh.opensAt || !bh.closesAt) continue;

    const openMin = Number(bh.opensAt.split(":")[0]) * 60 + Number(bh.opensAt.split(":")[1]);
    const closeMin = Number(bh.closesAt.split(":")[0]) * 60 + Number(bh.closesAt.split(":")[1]);
    const breakStart = bh.breakStartsAt
      ? Number(bh.breakStartsAt.split(":")[0]) * 60 + Number(bh.breakStartsAt.split(":")[1])
      : null;
    const breakEnd = bh.breakEndsAt
      ? Number(bh.breakEndsAt.split(":")[0]) * 60 + Number(bh.breakEndsAt.split(":")[1])
      : null;

    // 6 to 12 appointments per working day (weighted higher on today & weekends for salon)
    const isToday = dayOffset === 0;
    const baseCount = isToday ? 10 : orgCfg.type === "salon" && (dz.weekday === 6 || dz.weekday === 0) ? 11 : faker.number.int({ min: 6, max: 10 });

    // Track per-staff occupied minute ranges for this day to guarantee ZERO overlaps
    const staffBusy = new Map<string, Array<[number, number]>>();
    for (const st of staffRows) staffBusy.set(st.id, []);

    for (let k = 0; k < baseCount; k++) {
      const st = staffRows[k % staffRows.length];
      const svc = faker.helpers.arrayElement(serviceRows);
      const blockMin = svc.durationMinutes + svc.bufferMinutes;

      // Try up to 12 candidate start times on 15-min grid
      let chosenStartMin: number | null = null;
      const busy = staffBusy.get(st.id)!;
      for (let attempt = 0; attempt < 15; attempt++) {
        const totalSteps = Math.floor((closeMin - blockMin - openMin) / 15);
        if (totalSteps <= 0) break;
        const step = faker.number.int({ min: 0, max: totalSteps });
        const candStart = openMin + step * 15;
        const candEnd = candStart + blockMin;

        if (breakStart !== null && breakEnd !== null) {
          if (candStart < breakEnd && candStart + svc.durationMinutes > breakStart) continue;
        }
        const overlaps = busy.some(([bs, be]) => candStart < be && candEnd > bs);
        if (!overlaps) {
          chosenStartMin = candStart;
          busy.push([candStart, candEnd]);
          break;
        }
      }

      if (chosenStartMin === null) continue;

      const startsAt = zonedMinutesToUtc(dz.dateStr, chosenStartMin, tz);
      const endsAt = new Date(startsAt.getTime() + svc.durationMinutes * 60_000);
      const cust = faker.helpers.arrayElement(customerRows);

      const isPast = startsAt < now;
      let status: "booked" | "confirmed" | "checked_in" | "completed" | "cancelled" | "no_show";
      if (isPast) {
        const sr = faker.number.float({ min: 0, max: 1 });
        status = sr < 0.82 ? "completed" : sr < 0.92 ? "cancelled" : "no_show";
      } else {
        status = faker.number.float({ min: 0, max: 1 }) < 0.65 ? "confirmed" : "booked";
      }

      const isAi = faker.number.float({ min: 0, max: 1 }) < 0.35;
      const source = isAi
        ? faker.number.float({ min: 0, max: 1 }) < 0.7
          ? ("ai_chat" as const)
          : ("ai_call" as const)
        : ("staff" as const);
      const afterHours = isAi && faker.number.float({ min: 0, max: 1 }) < 0.4;

      const apptId = crypto.randomUUID();
      appointmentRows.push({
        id: apptId,
        orgId,
        customerId: cust.id,
        serviceId: svc.id,
        staffId: st.id,
        startsAt,
        endsAt,
        status,
        source,
        afterHours,
        bookedByUserId: isAi ? null : ownerUserId,
        priceInrSnapshot: svc.priceInr,
        notes: null,
        cancelReason: status === "cancelled" ? "Customer rescheduled" : null,
      });

      if (dayOffset >= -7 && dayOffset <= 7) {
        appointmentEventRows.push({
          id: crypto.randomUUID(),
          orgId,
          appointmentId: apptId,
          type: "created" as const,
          toValue: isAi ? `Booked via ${source === "ai_call" ? "AI call" : "AI chat"}` : "Booked by staff",
          actorType: isAi ? ("ai" as const) : ("user" as const),
          actorUserId: isAi ? null : ownerUserId,
        });
      }

      // Update customer visit stats
      const stats = custVisits.get(cust.id) || { count: 0, noShows: 0, lastVisit: null };
      if (status === "completed") {
        stats.count++;
        if (!stats.lastVisit || startsAt > stats.lastVisit) stats.lastVisit = startsAt;
      } else if (status === "no_show") {
        stats.noShows++;
      }
      custVisits.set(cust.id, stats);

      // Reminders for recent past & all future appointments
      if (dayOffset >= -7 && status !== "cancelled") {
        const rule24 = ruleRows[1];
        const schedFor = new Date(startsAt.getTime() - 24 * 60 * 60_000);
        const alreadyDue = schedFor <= now;
        const skipped = alreadyDue && !cust.reminderConsent;
        reminderRows.push({
          id: crypto.randomUUID(),
          orgId,
          ruleId: rule24.id,
          appointmentId: apptId,
          customerId: cust.id,
          channel: rule24.channel,
          scheduledFor: schedFor,
          sentAt: alreadyDue && !skipped ? schedFor : null,
          status: !alreadyDue ? ("scheduled" as const) : skipped ? ("skipped" as const) : ("sent" as const),
          skipReason: skipped ? "no_consent" : null,
          renderedBody:
            alreadyDue && !skipped
              ? `Hi ${cust.fullName.split(" ")[0]}, a reminder of your ${svc.name} with ${st.fullName} at ${orgCfg.name}.`
              : null,
        });
      }
    }
  }

  // Apply computed visit stats onto customer rows
  for (const c of customerRows) {
    const st = custVisits.get(c.id);
    if (st) {
      c.visitCount = st.count;
      c.noShowCount = st.noShows;
      c.lastVisitAt = st.lastVisit;
    }
  }

  await batchInsert(schema.customers, customerRows);
  await batchInsert(schema.appointments, appointmentRows);
  await batchInsert(schema.appointmentEvents, appointmentEventRows);
  await batchInsert(schema.reminders, reminderRows);

  // 7. Conversations & messages (255 per org: 50% WA, 40% web, 10% IG; ~12 open, ~5 needs_human; EN/KN/HI/Kanglish)
  const conversationRows: any[] = [];
  const messageRows: any[] = [];
  const sampleDialogs: Record<LanguageCode, Array<{ in: string; out: string; outcome: "booked" | "answered" | "handed_off" }>> = {
    en: [
      { in: "Hi, do you have any slot tomorrow evening?", out: "Hello! Yes, we have slots at 4:30 pm, 5:15 pm and 6:00 pm tomorrow. Which one works for you?", outcome: "booked" },
      { in: "How much does a consultation cost?", out: `Consultation is ₹${serviceRows[0].priceInr} and takes ${serviceRows[0].durationMinutes} minutes. Shall I book a slot?`, outcome: "answered" },
      { in: "I need to speak with the manager about my previous bill.", out: "I've flagged this for our team and a manager will reply to you shortly.", outcome: "handed_off" },
    ],
    kn: [
      { in: "ನಮಸ್ಕಾರ, ನಾಳೆ ಸಂಜೆ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬೇಕು", out: "ನಮಸ್ಕಾರ! ನಾಳೆ ಸಂಜೆ 4:30, 5:15 ಮತ್ತು 6:00 ಕ್ಕೆ ಸಮಯ ಖಾಲಿ ಇದೆ. ಯಾವುದು ಬೇಕು?", outcome: "booked" },
      { in: "Nale morning slot ideya?", out: "ಹೌದು, ನಾಳೆ ಬೆಳಿಗ್ಗೆ 10:00 ಮತ್ತು 11:00 ಕ್ಕೆ ಸಮಯ ಲಭ್ಯವಿದೆ.", outcome: "answered" },
    ],
    hi: [
      { in: "नमस्ते, कल शाम को अपॉइंटमेंट चाहिए", out: "नमस्ते! कल शाम 4:30, 5:15 और 6:00 बजे स्लॉट उपलब्ध हैं। कौन सा बुक करूँ?", outcome: "booked" },
      { in: "संडे को खुला है क्या?", out: "हमारे खुलने के समय के बारे में पूरी जानकारी यहाँ है। क्या आप बुकिंग करना चाहेंगे?", outcome: "answered" },
    ],
  };

  for (let i = 0; i < 255; i++) {
    const convId = crypto.randomUUID();
    const cust = customerRows[i % customerRows.length];
    const chR = faker.number.float({ min: 0, max: 1 });
    const channel = chR < 0.5 ? ("whatsapp" as const) : chR < 0.9 ? ("web_chat" as const) : ("instagram" as const);
    const langR = faker.number.float({ min: 0, max: 1 });
    const language: LanguageCode = langR < 0.75 ? "en" : langR < 0.9 ? "kn" : "hi";

    let status: "open" | "needs_human" | "resolved" = "resolved";
    let priority: "normal" | "high" = "normal";
    let unreadCount = 0;
    if (i < 5) {
      status = "needs_human";
      priority = i < 2 ? "high" : "normal";
      unreadCount = faker.number.int({ min: 1, max: 3 });
    } else if (i < 17) {
      status = "open";
      unreadCount = faker.number.int({ min: 1, max: 2 });
    }

    const dlg = faker.helpers.arrayElement(sampleDialogs[language]);
    const ageHours = i < 17 ? faker.number.int({ min: 1, max: 18 }) : faker.number.int({ min: 24, max: 90 * 24 });
    const lastMsgAt = new Date(now.getTime() - ageHours * 3600_000);
    const outcome = status === "needs_human" ? ("handed_off" as const) : dlg.outcome;

    conversationRows.push({
      id: convId,
      orgId,
      customerId: cust.id,
      channel,
      status,
      priority,
      handledBy: status === "needs_human" ? ("mixed" as const) : ("ai" as const),
      aiPaused: false,
      language,
      lastMessageAt: lastMsgAt,
      lastMessagePreview: dlg.out.slice(0, 140),
      unreadCount,
      aiState: { step: status === "resolved" ? "done" : "idle", language },
      outcome,
    });

    // Add 4 realistic messages per conversation
    const t0 = new Date(lastMsgAt.getTime() - 180_000);
    const t1 = new Date(lastMsgAt.getTime() - 150_000);
    const t2 = new Date(lastMsgAt.getTime() - 60_000);
    messageRows.push(
      {
        id: crypto.randomUUID(),
        orgId,
        conversationId: convId,
        direction: "inbound" as const,
        authorType: "customer" as const,
        body: dlg.in,
        language,
        deliveryStatus: "read" as const,
        createdAt: t0,
      },
      {
        id: crypto.randomUUID(),
        orgId,
        conversationId: convId,
        direction: "outbound" as const,
        authorType: "ai" as const,
        body: dlg.out,
        language,
        deliveryStatus: "read" as const,
        createdAt: t1,
      },
      {
        id: crypto.randomUUID(),
        orgId,
        conversationId: convId,
        direction: "inbound" as const,
        authorType: "customer" as const,
        body: language === "kn" ? "5:15 ಸರಿ, ಬುಕ್ ಮಾಡಿ." : language === "hi" ? "5:15 ठीक है, बुक कर दीजिए।" : "5:15 pm works well, please confirm.",
        language,
        deliveryStatus: "read" as const,
        createdAt: t2,
      },
      {
        id: crypto.randomUUID(),
        orgId,
        conversationId: convId,
        direction: "outbound" as const,
        authorType: "ai" as const,
        body:
          status === "needs_human"
            ? "I've alerted our front desk team to follow up with you directly."
            : "Confirmed! Your booking is all set and we'll send a reminder ahead of time.",
        language,
        deliveryStatus: "read" as const,
        createdAt: lastMsgAt,
      }
    );
  }
  await batchInsert(schema.conversations, conversationRows);
  await batchInsert(schema.messages, messageRows);

  // 8. Calls & call turns (305 per org; ~30% after hours; ~4% missed)
  const callRows: any[] = [];
  const callTurnRows: any[] = [];
  for (let i = 0; i < 305; i++) {
    const callId = crypto.randomUUID();
    const cust = customerRows[(i * 3) % customerRows.length];
    const isMissed = i % 25 === 0;
    const afterHours = faker.number.float({ min: 0, max: 1 }) < 0.3;
    const language = cust.preferredLanguage as LanguageCode;
    const startedAt = new Date(now.getTime() - faker.number.int({ min: 1, max: 90 * 24 }) * 3600_000);
    const outcome = isMissed
      ? ("missed" as const)
      : faker.helpers.arrayElement(["booked", "booked", "answered", "rescheduled", "handed_off"] as const);
    const durationSeconds = isMissed ? 0 : faker.number.int({ min: 38, max: 165 });

    callRows.push({
      id: callId,
      orgId,
      customerId: cust.id,
      fromNumber: cust.phone,
      startedAt,
      durationSeconds,
      answeredBy: isMissed ? ("missed" as const) : ("ai" as const),
      afterHours,
      language,
      outcome,
      summary: isMissed
        ? "Missed incoming call; callback conversation created."
        : outcome === "booked"
          ? `AI booked ${serviceRows[0].name} for ${cust.fullName}.`
          : `AI answered ${cust.fullName}'s enquiry about timings and services.`,
      scenario: isMissed ? "missed_call" : outcome === "booked" ? "new_booking" : "faq",
    });

    if (!isMissed && i < 60) {
      callTurnRows.push(
        { id: crypto.randomUUID(), orgId, callId, speaker: "ai" as const, text: `Hello, thank you for calling ${orgCfg.name}. How can I help you today?`, offsetSeconds: 2 },
        { id: crypto.randomUUID(), orgId, callId, speaker: "caller" as const, text: `Hi, I'd like to book ${serviceRows[0].name} tomorrow evening.`, offsetSeconds: 9 },
        { id: crypto.randomUUID(), orgId, callId, speaker: "ai" as const, text: `Sure! I have 4:30 pm and 5:30 pm open with ${staffRows[0].fullName}. Which do you prefer?`, offsetSeconds: 18 },
        { id: crypto.randomUUID(), orgId, callId, speaker: "caller" as const, text: "5:30 pm works great, please book it.", offsetSeconds: 27 },
        { id: crypto.randomUUID(), orgId, callId, speaker: "ai" as const, text: "All confirmed for 5:30 pm tomorrow. You'll receive a WhatsApp confirmation shortly.", offsetSeconds: 36 }
      );
    }
  }
  await batchInsert(schema.calls, callRows);
  await batchInsert(schema.callTurns, callTurnRows);

  // 9. Notifications (20 for owner, half unread)
  const notifRows = Array.from({ length: 20 }, (_, i) => ({
    id: crypto.randomUUID(),
    orgId,
    userId: ownerUserId,
    type: faker.helpers.arrayElement(["ai_booking", "needs_human", "cancellation", "no_show"] as const),
    title: i % 2 === 0 ? "New appointment booked by AI" : "Conversation needs human reply",
    body: i % 2 === 0
      ? `${customerRows[i].fullName} booked ${serviceRows[0].name} via WhatsApp.`
      : `${customerRows[i].fullName} asked to speak with a staff member.`,
    link: i % 2 === 0 ? "/app/appointments" : "/app/inbox",
    readAt: i < 10 ? null : new Date(now.getTime() - i * 3600_000),
    createdAt: new Date(now.getTime() - i * 1800_000),
  }));
  await batchInsert(schema.notifications, notifRows);

  // 10. Audit logs (200 per org)
  const auditActions = [
    "appointment.created_by_ai",
    "appointment.rescheduled",
    "appointment.status_changed",
    "service.updated",
    "customer.created",
    "auth.login_success",
    "reminder.sent",
  ];
  const auditRows = Array.from({ length: 200 }, (_, i) => ({
    id: crypto.randomUUID(),
    orgId,
    actorUserId: i % 3 === 0 ? null : ownerUserId,
    actorType: i % 3 === 0 ? ("ai" as const) : ("user" as const),
    action: auditActions[i % auditActions.length],
    targetType: "appointment",
    targetId: appointmentRows[i % appointmentRows.length]?.id ?? null,
    metadata: { note: "Seeded activity entry", index: i },
    createdAt: new Date(now.getTime() - i * 3600_000),
  }));
  await batchInsert(schema.auditLogs, auditRows);

  return { staffRows };
}

export async function runFullSeed() {
  const db = getDb();
  const existing = await db.select().from(schema.organizations).where(eq(schema.organizations.slug, "kaveri-dental")).limit(1);
  if (existing.length > 0) {
    return { alreadySeeded: true };
  }

  const demoPasswordHash = await bcrypt.hash("Demo@12345", 12);

  // Create 8 demo users
  const userIds = {
    admin: crypto.randomUUID(),
    ownerKaveri: crypto.randomUUID(),
    managerKaveri: crypto.randomUUID(),
    deskKaveri: crypto.randomUUID(),
    ananyaKaveri: crypto.randomUUID(),
    ownerMallige: crypto.randomUUID(),
    deskMallige: crypto.randomUUID(),
    ownerIronline: crypto.randomUUID(),
  };

  await db.insert(schema.users).values([
    { id: userIds.admin, email: "admin@swagata.demo", passwordHash: demoPasswordHash, fullName: "Swagata Platform Admin", isPlatformAdmin: true, emailVerifiedAt: new Date() },
    { id: userIds.ownerKaveri, email: "owner@kaveri.demo", passwordHash: demoPasswordHash, fullName: "Dr. Rajeshwar Rao", isPlatformAdmin: false, emailVerifiedAt: new Date() },
    { id: userIds.managerKaveri, email: "manager@kaveri.demo", passwordHash: demoPasswordHash, fullName: "Meenakshi Hegde", isPlatformAdmin: false, emailVerifiedAt: new Date() },
    { id: userIds.deskKaveri, email: "desk@kaveri.demo", passwordHash: demoPasswordHash, fullName: "Savitha Gowda", isPlatformAdmin: false, emailVerifiedAt: new Date() },
    { id: userIds.ananyaKaveri, email: "ananya@kaveri.demo", passwordHash: demoPasswordHash, fullName: "Dr. Ananya Rao", isPlatformAdmin: false, emailVerifiedAt: new Date() },
    { id: userIds.ownerMallige, email: "owner@mallige.demo", passwordHash: demoPasswordHash, fullName: "Shilpa Shetty", isPlatformAdmin: false, emailVerifiedAt: new Date() },
    { id: userIds.deskMallige, email: "desk@mallige.demo", passwordHash: demoPasswordHash, fullName: "Nethra K", isPlatformAdmin: false, emailVerifiedAt: new Date() },
    { id: userIds.ownerIronline, email: "owner@ironline.demo", passwordHash: demoPasswordHash, fullName: "Vikramaditya Bhat", isPlatformAdmin: false, emailVerifiedAt: new Date() },
  ]);

  const orgIds: Record<string, string> = {};
  const orgStaff: Record<string, Array<{ id: string; fullName: string }>> = {};

  for (let idx = 0; idx < DEMO_ORGS.length; idx++) {
    const cfg = DEMO_ORGS[idx];
    const orgId = crypto.randomUUID();
    orgIds[cfg.slug] = orgId;
    await db.insert(schema.organizations).values({
      id: orgId,
      name: cfg.name,
      slug: cfg.slug,
      type: cfg.type,
      timezone: DEFAULT_TIMEZONE,
      phone: cfg.phone,
      email: cfg.email,
      address: cfg.address,
      city: cfg.city,
      state: cfg.state,
      postalCode: cfg.postalCode,
      mapsUrl: cfg.mapsUrl,
      isDemo: true,
      onboardingCompletedAt: new Date(),
    });

    const ownerId =
      cfg.slug === "kaveri-dental"
        ? userIds.ownerKaveri
        : cfg.slug === "mallige-lounge"
          ? userIds.ownerMallige
          : userIds.ownerIronline;

    const { staffRows } = await seedSingleOrganizationData(cfg, orgId, ownerId, idx * 100);
    orgStaff[cfg.slug] = staffRows;
  }

  const ananyaStaff = orgStaff["kaveri-dental"]?.find((s) => s.fullName.includes("Ananya"));

  // Create memberships (including owner@kaveri.demo as Manager at Mallige to demonstrate org switcher!)
  await db.insert(schema.memberships).values([
    { id: crypto.randomUUID(), orgId: orgIds["kaveri-dental"], userId: userIds.ownerKaveri, role: "owner", status: "active" },
    { id: crypto.randomUUID(), orgId: orgIds["mallige-lounge"], userId: userIds.ownerKaveri, role: "manager", status: "active" },
    { id: crypto.randomUUID(), orgId: orgIds["kaveri-dental"], userId: userIds.managerKaveri, role: "manager", status: "active" },
    { id: crypto.randomUUID(), orgId: orgIds["kaveri-dental"], userId: userIds.deskKaveri, role: "front_desk", status: "active" },
    { id: crypto.randomUUID(), orgId: orgIds["kaveri-dental"], userId: userIds.ananyaKaveri, role: "practitioner", staffId: ananyaStaff?.id ?? null, status: "active" },
    { id: crypto.randomUUID(), orgId: orgIds["mallige-lounge"], userId: userIds.ownerMallige, role: "owner", status: "active" },
    { id: crypto.randomUUID(), orgId: orgIds["mallige-lounge"], userId: userIds.deskMallige, role: "front_desk", status: "active" },
    { id: crypto.randomUUID(), orgId: orgIds["ironline-fitness"], userId: userIds.ownerIronline, role: "owner", status: "active" },
  ]);

  // 48 hours of reminder job runs (one per hour for readability)
  const now = new Date();
  const jobRunRows = Array.from({ length: 48 }, (_, i) => {
    const start = new Date(now.getTime() - i * 3600_000);
    return {
      id: crypto.randomUUID(),
      jobName: "reminders_dispatch",
      startedAt: start,
      finishedAt: new Date(start.getTime() + 450),
      status: "ok" as const,
      itemsProcessed: i % 4 === 0 ? 3 : 1,
    };
  });
  await batchInsert(schema.jobRuns, jobRunRows);

  return { alreadySeeded: false };
}

export async function resetOrgDemoData(orgId: string, ownerUserId: string) {
  const db = getDb();
  const orgs = await db
    .select()
    .from(schema.organizations)
    .where(eq(schema.organizations.id, orgId))
    .limit(1);
  if (orgs.length === 0) throw new Error("Organisation not found");
  const org = orgs[0];
  const cfg = DEMO_ORGS.find((d) => d.slug === org.slug) || DEMO_ORGS[0];

  // Clear org-scoped data (preserving memberships & users)
  await db.delete(schema.reminders).where(eq(schema.reminders.orgId, orgId));
  await db.delete(schema.reminderRules).where(eq(schema.reminderRules.orgId, orgId));
  await db.delete(schema.appointmentEvents).where(eq(schema.appointmentEvents.orgId, orgId));
  await db.delete(schema.calls).where(eq(schema.calls.orgId, orgId));
  await db.delete(schema.conversations).where(eq(schema.conversations.orgId, orgId));
  await db.delete(schema.appointments).where(eq(schema.appointments.orgId, orgId));
  await db.delete(schema.customers).where(eq(schema.customers.orgId, orgId));
  await db.delete(schema.staffServices).where(eq(schema.staffServices.orgId, orgId));
  await db.delete(schema.staffHours).where(eq(schema.staffHours.orgId, orgId));
  await db.delete(schema.staffTimeOff).where(eq(schema.staffTimeOff.orgId, orgId));
  await db.delete(schema.staff).where(eq(schema.staff.orgId, orgId));
  await db.delete(schema.services).where(eq(schema.services.orgId, orgId));
  await db.delete(schema.businessHours).where(eq(schema.businessHours.orgId, orgId));
  await db.delete(schema.holidays).where(eq(schema.holidays.orgId, orgId));
  await db.delete(schema.receptionistSettings).where(eq(schema.receptionistSettings.orgId, orgId));
  await db.delete(schema.faqs).where(eq(schema.faqs.orgId, orgId));
  await db.delete(schema.notifications).where(eq(schema.notifications.orgId, orgId));
  await db.delete(schema.auditLogs).where(eq(schema.auditLogs.orgId, orgId));
  await db.delete(schema.outboxMessages).where(eq(schema.outboxMessages.orgId, orgId));

  const idx = DEMO_ORGS.findIndex((d) => d.slug === cfg.slug);
  const { staffRows } = await seedSingleOrganizationData(cfg, orgId, ownerUserId, Math.max(0, idx) * 100);

  // Re-link Dr. Ananya Rao practitioner membership if kaveri-dental
  if (org.slug === "kaveri-dental") {
    const ananyaStaff = staffRows.find((s) => s.fullName.includes("Ananya"));
    const ananyaUser = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, "ananya@kaveri.demo"))
      .limit(1);
    if (ananyaStaff && ananyaUser[0]) {
      await db
        .update(schema.memberships)
        .set({ staffId: ananyaStaff.id })
        .where(eq(schema.memberships.userId, ananyaUser[0].id));
    }
  }
}

// Allow running directly via `tsx server/src/db/seed.ts`
const isDirect = process.argv[1]?.endsWith("seed.ts");
if (isDirect) {
  runFullSeed()
    .then((res) => {
      console.log(res.alreadySeeded ? "Demo data already seeded." : "Successfully seeded Swagata Desk demo data.");
      return closeDb();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
