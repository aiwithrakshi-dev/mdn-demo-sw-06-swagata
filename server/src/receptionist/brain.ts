/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import { and, asc, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import {
  DEFAULT_TIMEZONE,
  formatDateTimeInTz,
  formatINR,
  type LanguageCode,
} from "../../../shared/constants";
import { getChannelAdapter } from "../channels";
import { config } from "../config";
import { getDb, schema } from "../db";
import { scheduleRemindersForAppointment, cancelRemindersForAppointment } from "../jobs/reminders";
import { notifyOrgRoles, writeAuditLog } from "../middleware/auth";
import {
  detectLanguage,
  extractCleanName,
  extractPhone,
  extractServiceMatches,
  extractStaff,
  parseDateTime,
  type ServiceOption,
} from "./entities";
import { enTemplates } from "./i18n/en";
import { hiTemplates } from "./i18n/hi";
import { knTemplates } from "./i18n/kn";
import {
  findSlots,
  isWithinBusinessHours,
  type SlotBusinessHour,
  type SlotCandidate,
  type SlotExistingAppointment,
  type SlotHoliday,
  type SlotStaffMember,
} from "./slotFinder";

export type IntentType =
  | "greeting"
  | "book"
  | "reschedule"
  | "cancel"
  | "price"
  | "hours"
  | "location"
  | "faq"
  | "human"
  | "emergency"
  | "complaint"
  | "thanks"
  | "unknown";

export type ConversationStep =
  | "idle"
  | "collecting_service"
  | "collecting_date"
  | "choosing_slot"
  | "collecting_name"
  | "collecting_phone"
  | "confirming"
  | "reschedule_lookup"
  | "reschedule_choosing_slot"
  | "cancel_lookup"
  | "cancel_confirming"
  | "done"
  | "handoff";

export interface AiState {
  step: ConversationStep;
  language: LanguageCode;
  serviceId?: string;
  serviceName?: string;
  staffId?: string;
  offeredSlots?: Array<{
    staffId: string;
    staffName: string;
    startsAt: string;
    endsAt: string;
    label: string;
  }>;
  chosenSlot?: {
    staffId: string;
    staffName: string;
    startsAt: string;
    endsAt: string;
    label: string;
  };
  customerName?: string;
  customerPhone?: string;
  targetAppointmentId?: string;
  targetAppointmentSummary?: string;
  unknownStreak?: number;
  pendingServiceChoices?: Array<{ id: string; name: string }>;
}

export type BrainAction =
  | {
      type: "book";
      serviceId: string;
      staffId: string;
      startsAt: string;
      endsAt: string;
      customerName: string;
      customerPhone: string;
      language: LanguageCode;
    }
  | {
      type: "reschedule";
      appointmentId: string;
      staffId: string;
      startsAt: string;
      endsAt: string;
    }
  | {
      type: "cancel";
      appointmentId: string;
      reason: string;
    }
  | {
      type: "handoff";
      reason: string;
      priority: "normal" | "high";
    }
  | {
      type: "resolve";
    };

export interface BrainResult {
  reply: string;
  language: LanguageCode;
  intent: IntentType;
  confidence: number;
  entities: Record<string, unknown>;
  new_ai_state: AiState;
  actions: BrainAction[];
  quick_replies: string[];
  handoff?: { reason: string; priority: "normal" | "high" };
}

export interface BrainContext {
  org: {
    id: string;
    name: string;
    slug: string;
    type: "clinic" | "salon" | "gym";
    timezone: string;
    phone: string | null;
    address: string | null;
    city: string | null;
    mapsUrl: string | null;
  };
  settings: {
    displayName: string;
    greetingEn: string;
    greetingKn: string;
    greetingHi: string;
    tone: "warm" | "formal" | "brief";
    canBook: boolean;
    canReschedule: boolean;
    canCancel: boolean;
    minLeadMinutes: number;
    maxDaysAhead: number;
    handoffKeywords: string[];
    afterHoursMessage: string;
    emergencyMessage: string;
  };
  services: ServiceOption[];
  staff: SlotStaffMember[];
  businessHours: SlotBusinessHour[];
  holidays: SlotHoliday[];
  existingAppointments: SlotExistingAppointment[];
  faqs: Array<{
    id: string;
    question: string;
    answerEn: string;
    answerKn: string;
    answerHi: string;
    keywords: string[];
  }>;
  knownCustomer?: {
    id: string;
    fullName: string;
    phone: string;
    preferredLanguage: LanguageCode;
  } | null;
  upcomingCustomerAppointments?: Array<{
    id: string;
    serviceId: string;
    serviceName: string;
    staffId: string;
    staffName: string;
    startsAt: Date;
    endsAt: Date;
    durationMinutes: number;
    bufferMinutes: number;
  }>;
  message: string;
  aiState: AiState;
  channel: "web_chat" | "whatsapp" | "instagram" | "call";
  now: Date;
  forcedLanguage?: LanguageCode;
}

export interface ReceptionistBrain {
  respond(ctx: BrainContext): Promise<BrainResult>;
}

function getTemplates(lang: LanguageCode) {
  if (lang === "kn") return knTemplates;
  if (lang === "hi") return hiTemplates;
  return enTemplates;
}

const EMERGENCY_REGEX =
  /\b(severe bleeding|heavy bleeding|accident|can't breathe|cannot breathe|chest pain|unconscious|stroke|heart attack|broken jaw|emergency)\b|ರಕ್ತಸ್ರಾವ|ಅಪಘಾತ|ಉಸಿರಾಡಲು|खून बह|सांस नहीं|इमरजेंसी/i;
const COMPLAINT_REGEX =
  /\b(very bad|worst|terrible|rude|refund|complaint|cheat|scam|horrible|unprofessional)\b|ಕೆಟ್ಟ|ದೂರು|खराब|शिकायत|रिफंड/i;
const HUMAN_REGEX =
  /\b(human|person|real person|staff|manager|talk to someone|call me|agent|receptionist)\b|ಮನುಷ್ಯ|ಸಿಬ್ಬಂದಿ|ಮಾತನಾಡಬೇಕು|इंसान|स्टाफ|बात करनी/i;
const CANCEL_REGEX = /\b(cancel|cancellation|call off|drop my|raddu)\b|ರದ್ದು|कैंसिल|रद्द/i;
const RESCHEDULE_REGEX =
  /\b(reschedule|move my|change time|postpone|shift my|badalayis)\b|ಬದಲಾಯಿಸ|शिफ्ट|टाइम बदल|समय बदल/i;
const PRICE_REGEX =
  /\b(price|cost|how much|fee|fees|charges|rate|rates|tariffs?|eshtu|kitna)\b|ಎಷ್ಟು|ದರ|कितना|दाम|फीस/i;
const HOURS_REGEX =
  /\b(hours|timing|timings|open|close|closing|sunday|saturday|when are you open|working hours)\b|ಸಮಯ|ಓಪನ್|ಭಾನುವಾರ|खुला|समय|संडे/i;
const LOCATION_REGEX =
  /\b(where|address|location|directions|landmark|map|located|vilasa|pata)\b|ವಿಳಾಸ|ಎಲ್ಲಿದೆ|पता|लोकेशन/i;
const GREETING_REGEX =
  /^(hi|hello|hey|good morning|good afternoon|good evening|namaste|namaskara|hii+|helo)\b|ನಮಸ್ಕಾರ|नमस्ते/i;
const THANKS_REGEX =
  /\b(thanks|thank you|thx|bye|goodbye|ok thanks|dhanyavada|dhanyawad|shukriya)\b|ಧನ್ಯವಾದ|धन्यवाद|शुक्रिया/i;
const BOOK_REGEX =
  /\b(book|appointment|slot|schedule|visit|checkup|check-up|trial|session|beku|chahiye)\b|ಅಪಾಯಿಂಟ್|ಬುಕ್|ಬೇಕು|अपॉइंटमेंट|बुक|चाहिए/i;
const YES_REGEX =
  /^(yes|yeah|yep|confirm|ok|okay|sure|go ahead|book it|yes, cancel|houdu|haan|ji)\b|ದೃಢೀಕರಿಸಿ|ಹೌದು|हाँ|कन्फर्म/i;
const NO_REGEX =
  /^(no|nope|change|change time|different|cancel|keep booking|illa|nahi)\b|ಬದಲಾಯಿಸಿ|ಬೇಡ|ಉಳಿಸಿ|नहीं|बदलें|रखें/i;

export function detectIntent(
  text: string,
  orgType: "clinic" | "salon" | "gym",
  handoffKeywords: string[],
  faqs: BrainContext["faqs"],
  services: ServiceOption[]
): { intent: IntentType; confidence: number; matchedFaq?: BrainContext["faqs"][number] } {
  const lower = text.toLowerCase().trim();

  if (orgType === "clinic" && EMERGENCY_REGEX.test(text)) {
    return { intent: "emergency", confidence: 0.98 };
  }
  if (COMPLAINT_REGEX.test(text)) {
    return { intent: "complaint", confidence: 0.92 };
  }
  if (
    HUMAN_REGEX.test(text) ||
    handoffKeywords.some((kw) => kw && lower.includes(kw.toLowerCase()))
  ) {
    return { intent: "human", confidence: 0.93 };
  }
  if (CANCEL_REGEX.test(text)) {
    return { intent: "cancel", confidence: 0.9 };
  }
  if (RESCHEDULE_REGEX.test(text)) {
    return { intent: "reschedule", confidence: 0.9 };
  }
  if (PRICE_REGEX.test(text)) {
    return { intent: "price", confidence: 0.88 };
  }
  if (HOURS_REGEX.test(text)) {
    return { intent: "hours", confidence: 0.88 };
  }
  if (LOCATION_REGEX.test(text)) {
    return { intent: "location", confidence: 0.88 };
  }

  // Check FAQs
  for (const faq of faqs) {
    const hits = (faq.keywords || []).filter((kw) => kw && lower.includes(kw.toLowerCase()));
    if (hits.length > 0) {
      return { intent: "faq", confidence: 0.86, matchedFaq: faq };
    }
  }

  if (BOOK_REGEX.test(text) || extractServiceMatches(text, services).length > 0) {
    return { intent: "book", confidence: 0.87 };
  }
  if (THANKS_REGEX.test(text)) {
    return { intent: "thanks", confidence: 0.9 };
  }
  if (GREETING_REGEX.test(text)) {
    return { intent: "greeting", confidence: 0.95 };
  }
  return { intent: "unknown", confidence: 0.35 };
}

function summarizeHours(hours: SlotBusinessHour[]): string {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const openDays = hours.filter((h) => !h.isClosed && h.opensAt && h.closesAt);
  if (openDays.length === 0) return "Please check with our front desk";
  return openDays
    .map((h) => {
      const brk =
        h.breakStartsAt && h.breakEndsAt ? ` (break ${h.breakStartsAt}–${h.breakEndsAt})` : "";
      return `${days[h.weekday]} ${h.opensAt}–${h.closesAt}${brk}`;
    })
    .slice(0, 4)
    .join(", ");
}

function pickSlotFromMessage(
  text: string,
  slots: NonNullable<AiState["offeredSlots"]>
): NonNullable<AiState["offeredSlots"]>[number] | null {
  const trimmed = text.trim().toLowerCase();
  if (trimmed === "1" || /\b(first|1st|option 1)\b/.test(trimmed)) return slots[0] ?? null;
  if (trimmed === "2" || /\b(second|2nd|option 2)\b/.test(trimmed)) return slots[1] ?? null;
  if (trimmed === "3" || /\b(third|3rd|option 3)\b/.test(trimmed)) return slots[2] ?? null;

  for (const s of slots) {
    if (trimmed === s.label.toLowerCase() || s.label.toLowerCase().includes(trimmed)) {
      return s;
    }
  }
  return null;
}

export class RuleBrain implements ReceptionistBrain {
  async respond(ctx: BrainContext): Promise<BrainResult> {
    const text = ctx.message.trim();
    const prevState: AiState = {
      ...ctx.aiState,
      step: ctx.aiState?.step || "idle",
      language: ctx.forcedLanguage || ctx.aiState?.language || "en",
    };

    const lang: LanguageCode = ctx.forcedLanguage || detectLanguage(text, prevState.language);
    const t = getTemplates(lang);
    const tz = ctx.org.timezone || DEFAULT_TIMEZONE;
    const isAfterHours = !isWithinBusinessHours(ctx.now, ctx.businessHours, ctx.holidays, tz);

    const detected = detectIntent(
      text,
      ctx.org.type,
      ctx.settings.handoffKeywords,
      ctx.faqs,
      ctx.services
    );
    const serviceMatches = extractServiceMatches(text, ctx.services);
    const staffMatch = extractStaff(text, ctx.staff);
    const phoneMatch = extractPhone(text);
    const dt = parseDateTime(text, ctx.now, tz);

    const entities: Record<string, unknown> = {
      language: lang,
      services: serviceMatches.map((s) => s.name),
      staff: staffMatch?.fullName ?? null,
      phone: phoneMatch,
      hasExplicitDate: dt.hasExplicitDate,
      hasExplicitTime: dt.hasExplicitTime,
      preferredWindow: dt.preferredWindow,
    };

    const makeResult = (
      reply: string,
      intent: IntentType,
      confidence: number,
      newState: AiState,
      actions: BrainAction[] = [],
      quickReplies: string[] = [],
      handoff?: { reason: string; priority: "normal" | "high" }
    ): BrainResult => {
      let finalReply = reply;
      if (isAfterHours && prevState.step === "idle" && intent !== "emergency" && ctx.settings.afterHoursMessage) {
        finalReply = `${ctx.settings.afterHoursMessage}\n\n${reply}`;
      }
      return {
        reply: finalReply,
        language: lang,
        intent,
        confidence,
        entities,
        new_ai_state: { ...newState, language: lang },
        actions,
        quick_replies: quickReplies.slice(0, 4),
        handoff,
      };
    };

    // 1. Always-priority intents: emergency, complaint, human handoff
    if (detected.intent === "emergency") {
      return makeResult(
        t.emergencyReply(ctx.settings.emergencyMessage),
        "emergency",
        0.99,
        { ...prevState, step: "handoff" },
        [{ type: "handoff", reason: "Medical emergency reported by customer", priority: "high" }],
        [],
        { reason: "Medical emergency", priority: "high" }
      );
    }

    if (detected.intent === "complaint") {
      return makeResult(
        t.complaintReply(ctx.org.phone || ""),
        "complaint",
        0.93,
        { ...prevState, step: "handoff" },
        [{ type: "handoff", reason: "Customer complaint", priority: "high" }],
        [],
        { reason: "Customer complaint", priority: "high" }
      );
    }

    if (detected.intent === "human") {
      return makeResult(
        t.handoffReply(ctx.org.phone || ""),
        "human",
        0.94,
        { ...prevState, step: "handoff" },
        [{ type: "handoff", reason: "Customer requested human staff", priority: "normal" }],
        [],
        { reason: "Customer requested human staff", priority: "normal" }
      );
    }

    // 2. Side-questions (price, hours, location, faq) answered WITHOUT losing booking progress
    const inBookingFlow = [
      "collecting_service",
      "collecting_date",
      "choosing_slot",
      "collecting_name",
      "collecting_phone",
      "confirming",
    ].includes(prevState.step);

    if (detected.intent === "price") {
      const targetSvc =
        serviceMatches[0] || ctx.services.find((s) => s.id === prevState.serviceId);
      const reply = targetSvc
        ? t.priceReply(targetSvc.name, formatINR(targetSvc.priceInr), targetSvc.durationMinutes)
        : t.allPricesReply(
            ctx.services
              .slice(0, 6)
              .map((s) => `${s.name}: ${formatINR(s.priceInr)} (${s.durationMinutes} min)`)
          );
      return makeResult(
        reply,
        "price",
        0.9,
        inBookingFlow ? prevState : { ...prevState, step: "idle", serviceId: targetSvc?.id, serviceName: targetSvc?.name },
        [],
        targetSvc ? [`Book ${targetSvc.name}`, ...t.quickRepliesHome.slice(2, 4)] : t.quickRepliesHome
      );
    }

    if (detected.intent === "hours") {
      const nextHoliday = ctx.holidays.find((h) => h.date >= new Date().toISOString().slice(0, 10));
      const holidayNote = nextHoliday
        ? `${nextHoliday.label} on ${nextHoliday.date} (${nextHoliday.isClosed ? "closed" : `${nextHoliday.opensAt}–${nextHoliday.closesAt}`})`
        : undefined;
      return makeResult(
        t.hoursReply(summarizeHours(ctx.businessHours), holidayNote),
        "hours",
        0.9,
        inBookingFlow ? prevState : { ...prevState, step: "idle" },
        [],
        t.quickRepliesHome
      );
    }

    if (detected.intent === "location") {
      const addr = [ctx.org.address, ctx.org.city].filter(Boolean).join(", ") || ctx.org.name;
      return makeResult(
        t.locationReply(ctx.org.name, addr, ctx.org.mapsUrl),
        "location",
        0.9,
        inBookingFlow ? prevState : { ...prevState, step: "idle" },
        [],
        t.quickRepliesHome
      );
    }

    if (detected.intent === "faq" && detected.matchedFaq) {
      const faq = detected.matchedFaq;
      const ans =
        lang === "kn" && faq.answerKn
          ? faq.answerKn
          : lang === "hi" && faq.answerHi
            ? faq.answerHi
            : faq.answerEn;
      return makeResult(
        ans,
        "faq",
        0.88,
        inBookingFlow ? prevState : { ...prevState, step: "idle" },
        [],
        t.quickRepliesHome
      );
    }

    // 3. Active state machine steps
    if (prevState.step === "confirming" && prevState.chosenSlot && prevState.serviceId) {
      if (YES_REGEX.test(text)) {
        const custName = prevState.customerName || ctx.knownCustomer?.fullName || "Guest";
        const custPhone = prevState.customerPhone || ctx.knownCustomer?.phone || "";
        const when = formatDateTimeInTz(prevState.chosenSlot.startsAt, tz);
        return makeResult(
          t.bookedSuccess(
            prevState.serviceName || "Appointment",
            prevState.chosenSlot.staffName,
            when,
            ctx.org.name
          ),
          "book",
          0.97,
          { step: "done", language: lang },
          [
            {
              type: "book",
              serviceId: prevState.serviceId,
              staffId: prevState.chosenSlot.staffId,
              startsAt: prevState.chosenSlot.startsAt,
              endsAt: prevState.chosenSlot.endsAt,
              customerName: custName,
              customerPhone: custPhone,
              language: lang,
            },
          ],
          t.quickRepliesHome
        );
      }
      if (NO_REGEX.test(text)) {
        return makeResult(
          t.askDate(prevState.serviceName || "your appointment"),
          "book",
          0.85,
          { ...prevState, step: "collecting_date", chosenSlot: undefined, offeredSlots: undefined },
          [],
          ["Tomorrow morning", "Tomorrow evening", "This weekend"]
        );
      }
    }

    if (prevState.step === "cancel_confirming" && prevState.targetAppointmentId) {
      if (YES_REGEX.test(text)) {
        return makeResult(
          t.cancelledSuccess(prevState.serviceName || "Appointment", prevState.targetAppointmentSummary || ""),
          "cancel",
          0.95,
          { step: "done", language: lang },
          [
            {
              type: "cancel",
              appointmentId: prevState.targetAppointmentId,
              reason: "Cancelled by customer via chat",
            },
          ],
          t.quickRepliesHome
        );
      }
      return makeResult(
        t.thanksReply(ctx.org.name),
        "thanks",
        0.85,
        { step: "idle", language: lang },
        [],
        t.quickRepliesHome
      );
    }

    if (prevState.step === "collecting_phone") {
      if (!phoneMatch) {
        return makeResult(t.invalidPhone(), "book", 0.7, prevState);
      }
      const nextState: AiState = {
        ...prevState,
        customerPhone: phoneMatch,
        step: "confirming",
      };
      const slot = prevState.chosenSlot!;
      return makeResult(
        t.confirmBooking(
          prevState.serviceName || "Appointment",
          slot.staffName,
          formatDateTimeInTz(slot.startsAt, tz)
        ),
        "book",
        0.92,
        nextState,
        [],
        t.confirmChips
      );
    }

    if (prevState.step === "collecting_name") {
      const cleanName = extractCleanName(text);
      if (!cleanName) {
        return makeResult(t.invalidName(), "book", 0.7, prevState);
      }
      const knownPhone = prevState.customerPhone || ctx.knownCustomer?.phone || phoneMatch;
      if (knownPhone) {
        const slot = prevState.chosenSlot!;
        return makeResult(
          t.confirmBooking(
            prevState.serviceName || "Appointment",
            slot.staffName,
            formatDateTimeInTz(slot.startsAt, tz)
          ),
          "book",
          0.92,
          { ...prevState, customerName: cleanName, customerPhone: knownPhone, step: "confirming" },
          [],
          t.confirmChips
        );
      }
      return makeResult(
        t.askPhone(cleanName),
        "book",
        0.9,
        { ...prevState, customerName: cleanName, step: "collecting_phone" }
      );
    }

    if (prevState.step === "choosing_slot" && prevState.offeredSlots?.length) {
      const picked = pickSlotFromMessage(text, prevState.offeredSlots);
      if (picked) {
        const knownName = prevState.customerName || ctx.knownCustomer?.fullName;
        const knownPhone = prevState.customerPhone || ctx.knownCustomer?.phone || phoneMatch;
        if (knownName && knownPhone) {
          return makeResult(
            t.confirmBooking(
              prevState.serviceName || "Appointment",
              picked.staffName,
              formatDateTimeInTz(picked.startsAt, tz)
            ),
            "book",
            0.94,
            {
              ...prevState,
              chosenSlot: picked,
              customerName: knownName,
              customerPhone: knownPhone,
              step: "confirming",
            },
            [],
            t.confirmChips
          );
        }
        return makeResult(
          t.askName(),
          "book",
          0.9,
          { ...prevState, chosenSlot: picked, step: "collecting_name" }
        );
      }
    }

    if (prevState.step === "reschedule_choosing_slot" && prevState.offeredSlots?.length && prevState.targetAppointmentId) {
      const picked = pickSlotFromMessage(text, prevState.offeredSlots);
      if (picked) {
        return makeResult(
          t.rescheduledSuccess(
            prevState.serviceName || "Appointment",
            picked.staffName,
            formatDateTimeInTz(picked.startsAt, tz)
          ),
          "reschedule",
          0.95,
          { step: "done", language: lang },
          [
            {
              type: "reschedule",
              appointmentId: prevState.targetAppointmentId,
              staffId: picked.staffId,
              startsAt: picked.startsAt,
              endsAt: picked.endsAt,
            },
          ],
          t.quickRepliesHome
        );
      }
    }

    // 4. Cancel / Reschedule lookup flows
    if (detected.intent === "cancel" || prevState.step === "cancel_lookup") {
      const upcoming = ctx.upcomingCustomerAppointments?.[0];
      if (!upcoming) {
        if (!phoneMatch && !ctx.knownCustomer?.phone) {
          return makeResult(
            t.askPhoneForLookup(),
            "cancel",
            0.88,
            { ...prevState, step: "cancel_lookup" }
          );
        }
        return makeResult(
          t.noUpcomingFound(),
          "cancel",
          0.8,
          { ...prevState, step: "cancel_lookup" }
        );
      }
      const when = formatDateTimeInTz(upcoming.startsAt, tz);
      return makeResult(
        t.confirmCancel(upcoming.serviceName, when),
        "cancel",
        0.92,
        {
          ...prevState,
          step: "cancel_confirming",
          targetAppointmentId: upcoming.id,
          serviceName: upcoming.serviceName,
          targetAppointmentSummary: when,
        },
        [],
        t.cancelChips
      );
    }

    if (detected.intent === "reschedule" || prevState.step === "reschedule_lookup") {
      const upcoming = ctx.upcomingCustomerAppointments?.[0];
      if (!upcoming) {
        if (!phoneMatch && !ctx.knownCustomer?.phone) {
          return makeResult(
            t.askPhoneForLookup(),
            "reschedule",
            0.88,
            { ...prevState, step: "reschedule_lookup" }
          );
        }
        return makeResult(
          t.noUpcomingFound(),
          "reschedule",
          0.8,
          { ...prevState, step: "reschedule_lookup" }
        );
      }
      const slotRes = findSlots({
        timezone: tz,
        now: ctx.now,
        serviceId: upcoming.serviceId,
        durationMinutes: upcoming.durationMinutes,
        bufferMinutes: upcoming.bufferMinutes,
        staffId: upcoming.staffId,
        from: dt.dateFrom,
        to: dt.dateTo,
        preferredWindow: dt.preferredWindow,
        preferredHourMinute: dt.preferredHourMinute,
        minLeadMinutes: ctx.settings.minLeadMinutes,
        maxDaysAhead: ctx.settings.maxDaysAhead,
        businessHours: ctx.businessHours,
        holidays: ctx.holidays,
        staffList: ctx.staff,
        existingAppointments: ctx.existingAppointments.filter((a) => a.id !== upcoming.id),
        limit: 3,
      });
      if (slotRes.slots.length === 0) {
        return makeResult(
          t.noSlots(upcoming.serviceName),
          "reschedule",
          0.8,
          { ...prevState, step: "idle" },
          [],
          t.quickRepliesHome
        );
      }
      const offered = slotRes.slots.map((s) => ({
        staffId: s.staffId,
        staffName: s.staffName,
        startsAt: s.startsAt.toISOString(),
        endsAt: s.endsAt.toISOString(),
        label: s.label,
      }));
      return makeResult(
        t.rescheduleOffer(
          upcoming.serviceName,
          formatDateTimeInTz(upcoming.startsAt, tz),
          offered.map((o) => o.label)
        ),
        "reschedule",
        0.92,
        {
          ...prevState,
          step: "reschedule_choosing_slot",
          targetAppointmentId: upcoming.id,
          serviceId: upcoming.serviceId,
          serviceName: upcoming.serviceName,
          offeredSlots: offered,
        },
        [],
        offered.map((o) => o.label)
      );
    }

    // 5. Booking flow (new or continuing)
    if (
      detected.intent === "book" ||
      prevState.step === "collecting_service" ||
      prevState.step === "collecting_date"
    ) {
      let chosenService = ctx.services.find((s) => s.id === prevState.serviceId) ?? null;
      if (serviceMatches.length === 1) {
        chosenService = serviceMatches[0];
      } else if (serviceMatches.length >= 2) {
        return makeResult(
          t.ambiguousService(serviceMatches.map((s) => s.name)),
          "book",
          0.8,
          {
            ...prevState,
            step: "collecting_service",
            pendingServiceChoices: serviceMatches.map((s) => ({ id: s.id, name: s.name })),
          },
          [],
          serviceMatches.map((s) => s.name)
        );
      }

      if (!chosenService) {
        return makeResult(
          t.askService(ctx.services.map((s) => s.name)),
          "book",
          0.85,
          { ...prevState, step: "collecting_service" },
          [],
          ctx.services.slice(0, 4).map((s) => s.name)
        );
      }

      const staffId = staffMatch?.id || prevState.staffId || null;

      if (!dt.hasExplicitDate && !dt.hasExplicitTime && prevState.step !== "collecting_date") {
        return makeResult(
          t.askDate(chosenService.name),
          "book",
          0.88,
          {
            ...prevState,
            step: "collecting_date",
            serviceId: chosenService.id,
            serviceName: chosenService.name,
            staffId: staffId ?? undefined,
          },
          [],
          ["Tomorrow morning", "Tomorrow evening", "Earliest available"]
        );
      }

      const slotRes = findSlots({
        timezone: tz,
        now: ctx.now,
        serviceId: chosenService.id,
        durationMinutes: chosenService.durationMinutes,
        bufferMinutes: chosenService.bufferMinutes,
        staffId,
        from: dt.dateFrom,
        to: dt.dateTo,
        preferredWindow: dt.preferredWindow,
        preferredHourMinute: dt.preferredHourMinute,
        minLeadMinutes: ctx.settings.minLeadMinutes,
        maxDaysAhead: ctx.settings.maxDaysAhead,
        businessHours: ctx.businessHours,
        holidays: ctx.holidays,
        staffList: ctx.staff,
        existingAppointments: ctx.existingAppointments,
        limit: 3,
      });

      if (slotRes.slots.length === 0) {
        return makeResult(
          t.noSlots(chosenService.name),
          "book",
          0.82,
          {
            ...prevState,
            step: "collecting_date",
            serviceId: chosenService.id,
            serviceName: chosenService.name,
          },
          [],
          ["Earliest available", "Talk to staff"]
        );
      }

      const offered = slotRes.slots.map((s: SlotCandidate) => ({
        staffId: s.staffId,
        staffName: s.staffName,
        startsAt: s.startsAt.toISOString(),
        endsAt: s.endsAt.toISOString(),
        label: s.label,
      }));
      const altNote = slotRes.preferredWindowWasFull
        ? "Your preferred window is full, so here are the nearest open times."
        : undefined;

      return makeResult(
        t.offerSlots(
          chosenService.name,
          offered.map((o) => o.label),
          altNote
        ),
        "book",
        0.92,
        {
          ...prevState,
          step: "choosing_slot",
          serviceId: chosenService.id,
          serviceName: chosenService.name,
          staffId: staffId ?? undefined,
          offeredSlots: offered,
        },
        [],
        offered.map((o) => o.label)
      );
    }

    // 6. Greeting / Thanks / Unknown
    if (detected.intent === "greeting") {
      const greeting =
        lang === "kn"
          ? ctx.settings.greetingKn || t.greeting(ctx.settings.displayName, ctx.org.name)
          : lang === "hi"
            ? ctx.settings.greetingHi || t.greeting(ctx.settings.displayName, ctx.org.name)
            : ctx.settings.greetingEn || t.greeting(ctx.settings.displayName, ctx.org.name);
      return makeResult(
        greeting,
        "greeting",
        0.95,
        { ...prevState, step: "idle", unknownStreak: 0 },
        [],
        t.quickRepliesHome
      );
    }

    if (detected.intent === "thanks") {
      return makeResult(
        t.thanksReply(ctx.org.name),
        "thanks",
        0.92,
        { step: "done", language: lang, unknownStreak: 0 },
        [{ type: "resolve" }],
        t.quickRepliesHome
      );
    }

    // Unknown: clarify once, hand off after two unknowns in a row
    const streak = (prevState.unknownStreak ?? 0) + 1;
    if (streak >= 2) {
      return makeResult(
        t.handoffReply(ctx.org.phone || ""),
        "unknown",
        0.4,
        { ...prevState, step: "handoff", unknownStreak: streak },
        [{ type: "handoff", reason: "AI could not understand two consecutive messages", priority: "normal" }],
        [],
        { reason: "Two consecutive unclear messages", priority: "normal" }
      );
    }

    return makeResult(
      t.clarifyUnknown(),
      "unknown",
      0.35,
      { ...prevState, unknownStreak: streak },
      [],
      t.quickRepliesHome
    );
  }
}

const llmDraftSchema = z.object({
  reply_draft: z.string().min(2).max(900),
});

export class LlmBrain implements ReceptionistBrain {
  private readonly fallback = new RuleBrain();

  async respond(ctx: BrainContext): Promise<BrainResult> {
    // Deterministic RuleBrain always computes slots, prices, state, and actions safely.
    const ruleResult = await this.fallback.respond(ctx);
    if (config.AI_PROVIDER !== "llm" || !process.env.OPENAI_API_KEY) {
      return ruleResult;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const base = process.env.OPENAI_API_BASE || "https://api.openai.com/v1";
      const resp = await fetch(`${base}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `Polish this receptionist reply in language "${ruleResult.language}" with tone "${ctx.settings.tone}". Keep ALL dates, times, staff names, and prices verbatim. Return JSON: {"reply_draft": "..."}`,
            },
            { role: "user", content: ruleResult.reply },
          ],
        }),
      });
      clearTimeout(timer);
      if (!resp.ok) return ruleResult;
      const json = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = json.choices?.[0]?.message?.content;
      if (!content) return ruleResult;
      const parsed = llmDraftSchema.safeParse(JSON.parse(content));
      if (parsed.success) {
        return { ...ruleResult, reply: parsed.data.reply_draft };
      }
    } catch {
      // Fall back cleanly to RuleBrain on timeout or invalid JSON
    }
    return ruleResult;
  }
}

export function getReceptionistBrain(): ReceptionistBrain {
  return config.AI_PROVIDER === "llm" ? new LlmBrain() : new RuleBrain();
}

export async function loadOrgBrainContext(params: {
  orgId: string;
  message: string;
  aiState: AiState;
  channel: BrainContext["channel"];
  customerId?: string | null;
  forcedLanguage?: LanguageCode;
  now?: Date;
}): Promise<BrainContext | null> {
  const db = getDb();
  const now = params.now || new Date();

  const orgs = await db
    .select()
    .from(schema.organizations)
    .where(eq(schema.organizations.id, params.orgId))
    .limit(1);
  if (orgs.length === 0) return null;
  const org = orgs[0];

  const [settingsRows, serviceRows, staffRows, bhRows, holidayRows, faqRows, shRows, stoRows, ssRows] =
    await Promise.all([
      db
        .select()
        .from(schema.receptionistSettings)
        .where(eq(schema.receptionistSettings.orgId, org.id))
        .limit(1),
      db
        .select()
        .from(schema.services)
        .where(and(eq(schema.services.orgId, org.id), isNull(schema.services.deletedAt)))
        .orderBy(asc(schema.services.sortOrder)),
      db
        .select()
        .from(schema.staff)
        .where(eq(schema.staff.orgId, org.id))
        .orderBy(asc(schema.staff.sortOrder)),
      db.select().from(schema.businessHours).where(eq(schema.businessHours.orgId, org.id)),
      db.select().from(schema.holidays).where(eq(schema.holidays.orgId, org.id)),
      db
        .select()
        .from(schema.faqs)
        .where(and(eq(schema.faqs.orgId, org.id), eq(schema.faqs.isActive, true)))
        .orderBy(asc(schema.faqs.sortOrder)),
      db.select().from(schema.staffHours).where(eq(schema.staffHours.orgId, org.id)),
      db.select().from(schema.staffTimeOff).where(eq(schema.staffTimeOff.orgId, org.id)),
      db.select().from(schema.staffServices).where(eq(schema.staffServices.orgId, org.id)),
    ]);

  const settings = settingsRows[0] || {
    displayName: "Asha",
    greetingEn: `Hello! Welcome to ${org.name}. How can I help you today?`,
    greetingKn: `ನಮಸ್ಕಾರ! ${org.name} ಗೆ ಸ್ವಾಗತ. ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?`,
    greetingHi: `नमस्ते! ${org.name} में आपका स्वागत है। मैं आपकी क्या मदद कर सकती हूँ?`,
    tone: "warm" as const,
    canBook: true,
    canReschedule: true,
    canCancel: true,
    minLeadMinutes: 60,
    maxDaysAhead: 30,
    handoffKeywords: [],
    afterHoursMessage: "We are currently closed, but I can still book your next appointment.",
    emergencyMessage:
      "Please call 112 (or 108 for an ambulance) immediately. Our team has been alerted.",
  };

  const horizon = new Date(now.getTime() + (settings.maxDaysAhead + 2) * 86_400_000);
  const appts = await db
    .select()
    .from(schema.appointments)
    .where(
      and(
        eq(schema.appointments.orgId, org.id),
        gte(schema.appointments.endsAt, now),
        lt(schema.appointments.startsAt, horizon),
        inArray(schema.appointments.status, ["booked", "confirmed", "checked_in"])
      )
    );

  // Resolve known customer either by customerId or phone mentioned in message
  let knownCustomer: BrainContext["knownCustomer"] = null;
  const mentionedPhone = extractPhone(params.message) || params.aiState.customerPhone;
  if (params.customerId) {
    const cRows = await db
      .select()
      .from(schema.customers)
      .where(and(eq(schema.customers.orgId, org.id), eq(schema.customers.id, params.customerId)))
      .limit(1);
    if (cRows[0]) {
      knownCustomer = {
        id: cRows[0].id,
        fullName: cRows[0].fullName,
        phone: cRows[0].phone,
        preferredLanguage: cRows[0].preferredLanguage,
      };
    }
  } else if (mentionedPhone) {
    const cRows = await db
      .select()
      .from(schema.customers)
      .where(and(eq(schema.customers.orgId, org.id), eq(schema.customers.phone, mentionedPhone)))
      .limit(1);
    if (cRows[0]) {
      knownCustomer = {
        id: cRows[0].id,
        fullName: cRows[0].fullName,
        phone: cRows[0].phone,
        preferredLanguage: cRows[0].preferredLanguage,
      };
    }
  }

  let upcomingCustomerAppointments: BrainContext["upcomingCustomerAppointments"] = [];
  if (knownCustomer) {
    const custAppts = appts
      .filter((a) => a.customerId === knownCustomer!.id && new Date(a.startsAt) > now)
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    upcomingCustomerAppointments = custAppts.map((a) => {
      const svc = serviceRows.find((s) => s.id === a.serviceId);
      const st = staffRows.find((s) => s.id === a.staffId);
      return {
        id: a.id,
        serviceId: a.serviceId,
        serviceName: svc?.name || "Appointment",
        staffId: a.staffId,
        staffName: st?.fullName || "Staff",
        startsAt: new Date(a.startsAt),
        endsAt: new Date(a.endsAt),
        durationMinutes: svc?.durationMinutes || 30,
        bufferMinutes: svc?.bufferMinutes || 0,
      };
    });
  }

  const staffList: SlotStaffMember[] = staffRows.map((s) => ({
    id: s.id,
    fullName: s.fullName,
    isActive: s.isActive,
    serviceIds: ssRows.filter((ss) => ss.staffId === s.id).map((ss) => ss.serviceId),
    hours: shRows
      .filter((sh) => sh.staffId === s.id)
      .map((sh) => ({ weekday: sh.weekday, startsAt: sh.startsAt, endsAt: sh.endsAt })),
    timeOff: stoRows
      .filter((to) => to.staffId === s.id)
      .map((to) => ({ startsAt: new Date(to.startsAt), endsAt: new Date(to.endsAt) })),
  }));

  return {
    org: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      type: org.type,
      timezone: org.timezone,
      phone: org.phone,
      address: org.address,
      city: org.city,
      mapsUrl: org.mapsUrl,
    },
    settings: {
      displayName: settings.displayName,
      greetingEn: settings.greetingEn,
      greetingKn: settings.greetingKn,
      greetingHi: settings.greetingHi,
      tone: settings.tone,
      canBook: settings.canBook,
      canReschedule: settings.canReschedule,
      canCancel: settings.canCancel,
      minLeadMinutes: settings.minLeadMinutes,
      maxDaysAhead: settings.maxDaysAhead,
      handoffKeywords: settings.handoffKeywords || [],
      afterHoursMessage: settings.afterHoursMessage,
      emergencyMessage: settings.emergencyMessage,
    },
    services: serviceRows
      .filter((s) => s.isBookableOnline)
      .map((s) => ({
        id: s.id,
        name: s.name,
        aliases: s.aliases || [],
        durationMinutes: s.durationMinutes,
        bufferMinutes: s.bufferMinutes,
        priceInr: s.priceInr,
      })),
    staff: staffList,
    businessHours: bhRows,
    holidays: holidayRows,
    existingAppointments: appts.map((a) => ({
      id: a.id,
      staffId: a.staffId,
      startsAt: new Date(a.startsAt),
      endsAt: new Date(a.endsAt),
      status: a.status,
    })),
    faqs: faqRows,
    knownCustomer,
    upcomingCustomerAppointments,
    message: params.message,
    aiState: params.aiState,
    channel: params.channel,
    now,
    forcedLanguage: params.forcedLanguage,
  };
}

export async function executeBrainActions(params: {
  orgId: string;
  conversationId?: string;
  callId?: string;
  channel: "web_chat" | "whatsapp" | "instagram" | "call";
  result: BrainResult;
  ctx: BrainContext;
}): Promise<{ appointmentId?: string; customerId?: string; slotConflict?: boolean }> {
  const db = getDb();
  let appointmentId: string | undefined;
  let customerId: string | undefined;
  let slotConflict = false;

  const isAfterHours = !isWithinBusinessHours(
    params.ctx.now,
    params.ctx.businessHours,
    params.ctx.holidays,
    params.ctx.org.timezone
  );

  for (const action of params.result.actions) {
    if (action.type === "book") {
      const startsAt = new Date(action.startsAt);
      const endsAt = new Date(action.endsAt);

      await db.transaction(async (tx) => {
        // Re-check overlap inside transaction
        const overlaps = await tx
          .select({ id: schema.appointments.id })
          .from(schema.appointments)
          .where(
            and(
              eq(schema.appointments.orgId, params.orgId),
              eq(schema.appointments.staffId, action.staffId),
              inArray(schema.appointments.status, ["booked", "confirmed", "checked_in"]),
              lt(schema.appointments.startsAt, endsAt),
              gte(schema.appointments.endsAt, startsAt)
            )
          )
          .limit(1);

        if (overlaps.length > 0) {
          slotConflict = true;
          return;
        }

        // Match or create customer by phone
        const existingCust = await tx
          .select()
          .from(schema.customers)
          .where(
            and(
              eq(schema.customers.orgId, params.orgId),
              eq(schema.customers.phone, action.customerPhone)
            )
          )
          .limit(1);

        if (existingCust[0]) {
          customerId = existingCust[0].id;
        } else {
          customerId = crypto.randomUUID();
          await tx.insert(schema.customers).values({
            id: customerId,
            orgId: params.orgId,
            fullName: action.customerName,
            phone: action.customerPhone,
            preferredLanguage: action.language,
            tags: [],
            reminderConsent: true,
            source: params.channel === "call" ? "call" : "chat",
          });
        }

        const svc = params.ctx.services.find((s) => s.id === action.serviceId);
        appointmentId = crypto.randomUUID();
        await tx.insert(schema.appointments).values({
          id: appointmentId,
          orgId: params.orgId,
          customerId,
          serviceId: action.serviceId,
          staffId: action.staffId,
          startsAt,
          endsAt,
          status: "booked",
          source: params.channel === "call" ? "ai_call" : "ai_chat",
          afterHours: isAfterHours,
          conversationId: params.conversationId ?? null,
          callId: params.callId ?? null,
          priceInrSnapshot: svc?.priceInr ?? 0,
        });

        await tx.insert(schema.appointmentEvents).values({
          id: crypto.randomUUID(),
          orgId: params.orgId,
          appointmentId,
          type: "created",
          toValue: `Booked via ${params.channel === "call" ? "AI call" : "AI chat"}`,
          actorType: "ai",
        });

        if (params.conversationId) {
          await tx
            .update(schema.conversations)
            .set({ customerId, outcome: "booked" })
            .where(eq(schema.conversations.id, params.conversationId));
        }
      });

      if (!slotConflict && appointmentId) {
        await scheduleRemindersForAppointment(appointmentId, "before_appointment");
        const adapter = getChannelAdapter(
          params.channel === "whatsapp" ? "whatsapp" : "web_chat"
        );
        await adapter.send({
          orgId: params.orgId,
          channel: params.channel === "whatsapp" ? "whatsapp" : "web_chat",
          to: action.customerPhone,
          body: params.result.reply,
          relatedType: "appointment",
          relatedId: appointmentId,
        });
        await notifyOrgRoles({
          orgId: params.orgId,
          roles: ["owner", "manager", "front_desk"],
          type: "ai_booking",
          title: "New appointment booked by AI",
          body: `${action.customerName} booked for ${formatDateTimeInTz(startsAt, params.ctx.org.timezone)}.`,
          link: `/app/appointments`,
        });
        await writeAuditLog({
          orgId: params.orgId,
          actorType: "ai",
          action: "appointment.created_by_ai",
          targetType: "appointment",
          targetId: appointmentId,
          metadata: { channel: params.channel, afterHours: isAfterHours },
        });
      }
    } else if (action.type === "reschedule") {
      const startsAt = new Date(action.startsAt);
      const endsAt = new Date(action.endsAt);
      await db
        .update(schema.appointments)
        .set({ staffId: action.staffId, startsAt, endsAt })
        .where(
          and(
            eq(schema.appointments.orgId, params.orgId),
            eq(schema.appointments.id, action.appointmentId)
          )
        );
      await db.insert(schema.appointmentEvents).values({
        id: crypto.randomUUID(),
        orgId: params.orgId,
        appointmentId: action.appointmentId,
        type: "rescheduled",
        toValue: formatDateTimeInTz(startsAt, params.ctx.org.timezone),
        actorType: "ai",
      });
      await scheduleRemindersForAppointment(action.appointmentId, "before_appointment");
      appointmentId = action.appointmentId;
      if (params.conversationId) {
        await db
          .update(schema.conversations)
          .set({ outcome: "rescheduled" })
          .where(eq(schema.conversations.id, params.conversationId));
      }
    } else if (action.type === "cancel") {
      await db
        .update(schema.appointments)
        .set({ status: "cancelled", cancelReason: action.reason })
        .where(
          and(
            eq(schema.appointments.orgId, params.orgId),
            eq(schema.appointments.id, action.appointmentId)
          )
        );
      await cancelRemindersForAppointment(action.appointmentId);
      await db.insert(schema.appointmentEvents).values({
        id: crypto.randomUUID(),
        orgId: params.orgId,
        appointmentId: action.appointmentId,
        type: "status_changed",
        toValue: "cancelled",
        actorType: "ai",
      });
      appointmentId = action.appointmentId;
      if (params.conversationId) {
        await db
          .update(schema.conversations)
          .set({ outcome: "cancelled" })
          .where(eq(schema.conversations.id, params.conversationId));
      }
    } else if (action.type === "handoff") {
      if (params.conversationId) {
        await db
          .update(schema.conversations)
          .set({
            status: "needs_human",
            priority: action.priority,
            outcome: "handed_off",
          })
          .where(eq(schema.conversations.id, params.conversationId));
      }
      await notifyOrgRoles({
        orgId: params.orgId,
        roles: action.priority === "high" ? ["owner", "manager", "front_desk"] : ["owner", "manager", "front_desk"],
        type: "needs_human",
        title: action.priority === "high" ? "Urgent handoff needed" : "Conversation needs human reply",
        body: action.reason,
        link: params.conversationId ? `/app/inbox/${params.conversationId}` : "/app/inbox",
      });
    } else if (action.type === "resolve") {
      if (params.conversationId) {
        await db
          .update(schema.conversations)
          .set({ status: "resolved", outcome: "answered" })
          .where(eq(schema.conversations.id, params.conversationId));
      }
    }
  }

  return { appointmentId, customerId, slotConflict };
}
