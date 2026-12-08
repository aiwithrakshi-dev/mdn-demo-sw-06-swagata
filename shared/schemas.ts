/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import { z } from "zod";
import { COMMON_PASSWORDS } from "./constants";

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .refine((val) => /[a-zA-Z]/.test(val), "Password must contain at least one letter")
  .refine((val) => /[0-9]/.test(val), "Password must contain at least one number")
  .refine((val) => !COMMON_PASSWORDS.has(val.toLowerCase()), "This password is too common. Choose a stronger one.");

export const orgTypeSchema = z.enum(["clinic", "salon", "gym"]);
export const memberRoleSchema = z.enum(["owner", "manager", "front_desk", "practitioner"]);
export const languageSchema = z.enum(["en", "kn", "hi"]);
export const channelSchema = z.enum(["web_chat", "whatsapp", "instagram"]);
export const appointmentStatusSchema = z.enum([
  "booked",
  "confirmed",
  "checked_in",
  "completed",
  "cancelled",
  "no_show",
]);

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Enter your password"),
});

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().email("Enter a valid email address").transform((v) => v.toLowerCase()),
  password: passwordSchema,
  businessName: z.string().trim().min(2, "Enter your business name").max(120),
  businessType: orgTypeSchema,
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").transform((v) => v.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: passwordSchema,
});

export const acceptInviteSchema = z.object({
  token: z.string().min(10),
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  password: passwordSchema,
});

export const updateOrgProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(32).optional().nullable(),
  email: z.string().trim().email().max(160).optional().nullable().or(z.literal("")),
  address: z.string().trim().max(300).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  postalCode: z.string().trim().max(20).optional().nullable(),
  mapsUrl: z.string().trim().max(500).optional().nullable(),
  timezone: z.string().trim().min(3).max(64).optional(),
  notificationSettings: z.record(z.string(), z.any()).optional(),
});

export const businessHoursItemSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  isClosed: z.boolean(),
  opensAt: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  closesAt: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  breakStartsAt: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  breakEndsAt: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
});

export const updateBusinessHoursSchema = z.object({
  hours: z.array(businessHoursItemSchema).length(7),
});

export const createHolidaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  label: z.string().trim().min(1).max(120),
  isClosed: z.boolean().default(true),
  opensAt: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  closesAt: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
});

export const createServiceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  aliases: z.array(z.string().trim().min(1)).default([]),
  durationMinutes: z.number().int().min(5).max(480),
  bufferMinutes: z.number().int().min(0).max(120).default(0),
  priceInr: z.number().int().min(0).max(1000000),
  isBookableOnline: z.boolean().default(true),
  staffIds: z.array(z.string()).optional(),
});

export const updateServiceSchema = createServiceSchema.partial();

export const createStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  title: z.string().trim().min(1).max(120),
  languages: z.array(languageSchema).min(1).default(["en"]),
  isActive: z.boolean().default(true),
  serviceIds: z.array(z.string()).optional(),
});

export const updateStaffSchema = createStaffSchema.partial();

export const createCustomerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(24),
  email: z.string().trim().email().max(160).optional().nullable().or(z.literal("")),
  preferredLanguage: languageSchema.default("en"),
  notes: z.string().trim().max(2000).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).default([]),
  reminderConsent: z.boolean().default(true),
  source: z.enum(["walk_in", "chat", "call", "manual"]).default("manual"),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const createAppointmentSchema = z.object({
  customerId: z.string().min(1),
  serviceId: z.string().min(1),
  staffId: z.string().min(1).optional(),
  startsAt: z.string().datetime(),
  notes: z.string().trim().max(1000).optional().nullable(),
  source: z.enum(["ai_chat", "ai_call", "staff", "online"]).default("staff"),
});

export const updateAppointmentSchema = z.object({
  serviceId: z.string().min(1).optional(),
  staffId: z.string().min(1).optional(),
  startsAt: z.string().datetime().optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const updateAppointmentStatusSchema = z.object({
  status: appointmentStatusSchema,
  cancelReason: z.string().trim().max(300).optional().nullable(),
});

export const replyMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(1000),
  isInternalNote: z.boolean().default(false),
});

export const publicChatMessageSchema = z.object({
  body: z.string().trim().min(1, "Enter a message").max(1000),
  language: languageSchema.optional(),
});

export const simulateCallSchema = z.object({
  scenario: z.enum([
    "new_booking",
    "reschedule",
    "cancel",
    "after_hours_price",
    "faq",
    "human_handoff",
    "missed_call",
  ]),
  language: languageSchema.default("en"),
  customerId: z.string().optional().nullable(),
  callerName: z.string().trim().max(120).optional(),
  callerPhone: z.string().trim().max(24).optional(),
});

export const updateReceptionistSettingsSchema = z.object({
  displayName: z.string().trim().min(2).max(120).optional(),
  greetingEn: z.string().trim().min(5).max(500).optional(),
  greetingKn: z.string().trim().min(5).max(500).optional(),
  greetingHi: z.string().trim().min(5).max(500).optional(),
  tone: z.enum(["warm", "formal", "brief"]).optional(),
  languagesEnabled: z.array(languageSchema).min(1).optional(),
  canBook: z.boolean().optional(),
  canReschedule: z.boolean().optional(),
  canCancel: z.boolean().optional(),
  minLeadMinutes: z.number().int().min(0).max(1440).optional(),
  maxDaysAhead: z.number().int().min(1).max(180).optional(),
  handoffKeywords: z.array(z.string().trim().min(1)).optional(),
  afterHoursMessage: z.string().trim().max(500).optional(),
  emergencyMessage: z.string().trim().max(500).optional(),
});

export const createFaqSchema = z.object({
  question: z.string().trim().min(3).max(240),
  answerEn: z.string().trim().min(3).max(1000),
  answerKn: z.string().trim().max(1000).optional().default(""),
  answerHi: z.string().trim().max(1000).optional().default(""),
  keywords: z.array(z.string().trim().min(1)).default([]),
  isActive: z.boolean().default(true),
});

export const updateFaqSchema = createFaqSchema.partial();

export const createReminderRuleSchema = z.object({
  name: z.string().trim().min(2).max(120),
  trigger: z.enum(["before_appointment", "after_completed", "after_no_show"]),
  offsetMinutes: z.number().int().min(0).max(10080),
  channel: z.enum(["whatsapp", "sms", "email"]),
  templateEn: z.string().trim().min(5).max(1000),
  templateKn: z.string().trim().min(5).max(1000),
  templateHi: z.string().trim().min(5).max(1000),
  isActive: z.boolean().default(true),
});

export const updateReminderRuleSchema = createReminderRuleSchema.partial();

export const createInvitationSchema = z.object({
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  role: memberRoleSchema,
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  sort: z.string().optional(),
  q: z.string().trim().optional(),
});
