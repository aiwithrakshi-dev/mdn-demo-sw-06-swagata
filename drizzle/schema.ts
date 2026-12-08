/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import {
  boolean,
  datetime,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

// ============================================================================
// 1. IDENTITY & TENANCY
// ============================================================================

export const organizations = mysqlTable("organizations", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  type: mysqlEnum("type", ["clinic", "salon", "gym"]).notNull(),
  timezone: varchar("timezone", { length: 64 }).notNull().default("Asia/Kolkata"),
  phone: varchar("phone", { length: 32 }),
  email: varchar("email", { length: 160 }),
  address: text("address"),
  city: varchar("city", { length: 80 }),
  state: varchar("state", { length: 80 }),
  postalCode: varchar("postal_code", { length: 20 }),
  mapsUrl: varchar("maps_url", { length: 500 }),
  isDemo: boolean("is_demo").notNull().default(false),
  notificationSettings: json("notification_settings").$type<Record<string, unknown>>(),
  onboardingCompletedAt: timestamp("onboarding_completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 }).primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  fullName: varchar("full_name", { length: 160 }).notNull(),
  isPlatformAdmin: boolean("is_platform_admin").notNull().default(false),
  themePreference: mysqlEnum("theme_preference", ["light", "dark", "system"])
    .notNull()
    .default("light"),
  failedLoginCount: int("failed_login_count").notNull().default(0),
  lockedUntil: timestamp("locked_until"),
  lastLoginAt: timestamp("last_login_at"),
  emailVerifiedAt: timestamp("email_verified_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const memberships = mysqlTable(
  "memberships",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: mysqlEnum("role", ["owner", "manager", "front_desk", "practitioner"]).notNull(),
    staffId: varchar("staff_id", { length: 36 }),
    status: mysqlEnum("status", ["active", "invited", "disabled"]).notNull().default("active"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    uniqueIndex("memberships_org_user_uq").on(table.orgId, table.userId),
    index("memberships_user_idx").on(table.userId),
  ]
);

export const invitations = mysqlTable(
  "invitations",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 255 }).notNull(),
    role: mysqlEnum("role", ["owner", "manager", "front_desk", "practitioner"]).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    invitedBy: varchar("invited_by", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at").notNull(),
    acceptedAt: timestamp("accepted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("invitations_org_idx").on(table.orgId),
    index("invitations_token_idx").on(table.tokenHash),
  ]
);

export const sessions = mysqlTable(
  "sessions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    activeOrgId: varchar("active_org_id", { length: 36 }).references(() => organizations.id, {
      onDelete: "set null",
    }),
    userAgent: varchar("user_agent", { length: 500 }),
    ip: varchar("ip", { length: 64 }),
    expiresAt: timestamp("expires_at").notNull(),
    revokedAt: timestamp("revoked_at"),
    lastSeenAt: timestamp("last_seen_at").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("sessions_token_hash_idx").on(table.tokenHash),
    index("sessions_user_idx").on(table.userId),
  ]
);

export const passwordResetTokens = mysqlTable(
  "password_reset_tokens",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("prt_token_hash_idx").on(table.tokenHash)]
);

// ============================================================================
// 2. BUSINESS SETUP
// ============================================================================

export const businessHours = mysqlTable(
  "business_hours",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    weekday: int("weekday").notNull(), // 0 (Sun) - 6 (Sat)
    isClosed: boolean("is_closed").notNull().default(false),
    opensAt: varchar("opens_at", { length: 5 }), // "09:30"
    closesAt: varchar("closes_at", { length: 5 }), // "19:30"
    breakStartsAt: varchar("break_starts_at", { length: 5 }),
    breakEndsAt: varchar("break_ends_at", { length: 5 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [uniqueIndex("bh_org_weekday_uq").on(table.orgId, table.weekday)]
);

export const holidays = mysqlTable(
  "holidays",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
    label: varchar("label", { length: 160 }).notNull(),
    isClosed: boolean("is_closed").notNull().default(true),
    opensAt: varchar("opens_at", { length: 5 }),
    closesAt: varchar("closes_at", { length: 5 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("holidays_org_date_idx").on(table.orgId, table.date)]
);

export const services = mysqlTable(
  "services",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    aliases: json("aliases").$type<string[]>().notNull(),
    durationMinutes: int("duration_minutes").notNull(),
    bufferMinutes: int("buffer_minutes").notNull().default(0),
    priceInr: int("price_inr").notNull().default(0),
    isBookableOnline: boolean("is_bookable_online").notNull().default(true),
    sortOrder: int("sort_order").notNull().default(0),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("services_org_idx").on(table.orgId)]
);

export const staff = mysqlTable(
  "staff",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    title: varchar("title", { length: 120 }).notNull(),
    languages: json("languages").$type<string[]>().notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: int("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("staff_org_idx").on(table.orgId)]
);

export const staffHours = mysqlTable(
  "staff_hours",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    staffId: varchar("staff_id", { length: 36 })
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    weekday: int("weekday").notNull(),
    startsAt: varchar("starts_at", { length: 5 }).notNull(),
    endsAt: varchar("ends_at", { length: 5 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [uniqueIndex("sh_staff_weekday_uq").on(table.staffId, table.weekday)]
);

export const staffTimeOff = mysqlTable(
  "staff_time_off",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    staffId: varchar("staff_id", { length: 36 })
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    startsAt: datetime("starts_at").notNull(),
    endsAt: datetime("ends_at").notNull(),
    reason: varchar("reason", { length: 240 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("sto_org_staff_idx").on(table.orgId, table.staffId)]
);

export const staffServices = mysqlTable(
  "staff_services",
  {
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    staffId: varchar("staff_id", { length: 36 })
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    serviceId: varchar("service_id", { length: 36 })
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.staffId, table.serviceId] }),
    index("ss_org_idx").on(table.orgId),
  ]
);

// ============================================================================
// 3. CUSTOMERS & APPOINTMENTS
// ============================================================================

export const customers = mysqlTable(
  "customers",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 24 }).notNull(),
    email: varchar("email", { length: 160 }),
    preferredLanguage: mysqlEnum("preferred_language", ["en", "kn", "hi"]).notNull().default("en"),
    notes: text("notes"),
    tags: json("tags").$type<string[]>().notNull(),
    reminderConsent: boolean("reminder_consent").notNull().default(true),
    source: mysqlEnum("source", ["walk_in", "chat", "call", "manual"]).notNull().default("manual"),
    firstSeenAt: timestamp("first_seen_at").defaultNow().notNull(),
    lastVisitAt: timestamp("last_visit_at"),
    visitCount: int("visit_count").notNull().default(0),
    noShowCount: int("no_show_count").notNull().default(0),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    uniqueIndex("customers_org_phone_uq").on(table.orgId, table.phone),
    index("customers_org_name_idx").on(table.orgId, table.fullName),
  ]
);

export const appointments = mysqlTable(
  "appointments",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    customerId: varchar("customer_id", { length: 36 })
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    serviceId: varchar("service_id", { length: 36 })
      .notNull()
      .references(() => services.id, { onDelete: "restrict" }),
    staffId: varchar("staff_id", { length: 36 })
      .notNull()
      .references(() => staff.id, { onDelete: "restrict" }),
    startsAt: datetime("starts_at").notNull(),
    endsAt: datetime("ends_at").notNull(),
    status: mysqlEnum("status", [
      "booked",
      "confirmed",
      "checked_in",
      "completed",
      "cancelled",
      "no_show",
    ])
      .notNull()
      .default("booked"),
    source: mysqlEnum("source", ["ai_chat", "ai_call", "staff", "online"])
      .notNull()
      .default("staff"),
    afterHours: boolean("after_hours").notNull().default(false),
    bookedByUserId: varchar("booked_by_user_id", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    conversationId: varchar("conversation_id", { length: 36 }),
    callId: varchar("call_id", { length: 36 }),
    priceInrSnapshot: int("price_inr_snapshot").notNull().default(0),
    notes: text("notes"),
    cancelReason: varchar("cancel_reason", { length: 300 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("appts_org_starts_idx").on(table.orgId, table.startsAt),
    index("appts_org_staff_starts_idx").on(table.orgId, table.staffId, table.startsAt),
    index("appts_org_customer_idx").on(table.orgId, table.customerId),
  ]
);

export const appointmentEvents = mysqlTable(
  "appointment_events",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    appointmentId: varchar("appointment_id", { length: 36 })
      .notNull()
      .references(() => appointments.id, { onDelete: "cascade" }),
    type: mysqlEnum("type", [
      "created",
      "rescheduled",
      "status_changed",
      "note_added",
      "reminder_sent",
    ]).notNull(),
    fromValue: text("from_value"),
    toValue: text("to_value"),
    actorType: mysqlEnum("actor_type", ["ai", "user", "system"]).notNull(),
    actorUserId: varchar("actor_user_id", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("appt_events_appt_idx").on(table.appointmentId)]
);

// ============================================================================
// 4. CONVERSATIONS & CALLS
// ============================================================================

export const conversations = mysqlTable(
  "conversations",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    customerId: varchar("customer_id", { length: 36 }).references(() => customers.id, {
      onDelete: "set null",
    }),
    channel: mysqlEnum("channel", ["web_chat", "whatsapp", "instagram"]).notNull(),
    status: mysqlEnum("status", ["open", "needs_human", "resolved"]).notNull().default("open"),
    priority: mysqlEnum("priority", ["normal", "high"]).notNull().default("normal"),
    handledBy: mysqlEnum("handled_by", ["ai", "human", "mixed"]).notNull().default("ai"),
    aiPaused: boolean("ai_paused").notNull().default(false),
    assignedUserId: varchar("assigned_user_id", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    language: mysqlEnum("language", ["en", "kn", "hi"]).notNull().default("en"),
    visitorTokenHash: varchar("visitor_token_hash", { length: 64 }),
    lastMessageAt: timestamp("last_message_at").defaultNow().notNull(),
    lastMessagePreview: varchar("last_message_preview", { length: 240 }),
    unreadCount: int("unread_count").notNull().default(0),
    aiState: json("ai_state").$type<Record<string, unknown>>(),
    outcome: mysqlEnum("outcome", [
      "booked",
      "rescheduled",
      "cancelled",
      "answered",
      "handed_off",
      "abandoned",
    ]),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("conv_org_last_msg_idx").on(table.orgId, table.lastMessageAt),
    index("conv_org_status_idx").on(table.orgId, table.status),
  ]
);

export const messages = mysqlTable(
  "messages",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    conversationId: varchar("conversation_id", { length: 36 })
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    direction: mysqlEnum("direction", ["inbound", "outbound", "internal"]).notNull(),
    authorType: mysqlEnum("author_type", ["customer", "ai", "user", "system", "note"]).notNull(),
    authorUserId: varchar("author_user_id", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    body: text("body").notNull(),
    language: mysqlEnum("language", ["en", "kn", "hi"]).notNull().default("en"),
    meta: json("meta").$type<Record<string, unknown>>(),
    deliveryStatus: mysqlEnum("delivery_status", ["sent", "delivered", "read"])
      .notNull()
      .default("sent"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("messages_conv_created_idx").on(table.conversationId, table.createdAt)]
);

export const calls = mysqlTable(
  "calls",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    customerId: varchar("customer_id", { length: 36 }).references(() => customers.id, {
      onDelete: "set null",
    }),
    fromNumber: varchar("from_number", { length: 24 }).notNull(),
    startedAt: datetime("started_at").notNull(),
    durationSeconds: int("duration_seconds").notNull().default(0),
    answeredBy: mysqlEnum("answered_by", ["ai", "human", "missed"]).notNull().default("ai"),
    afterHours: boolean("after_hours").notNull().default(false),
    language: mysqlEnum("language", ["en", "kn", "hi"]).notNull().default("en"),
    outcome: mysqlEnum("outcome", [
      "booked",
      "rescheduled",
      "cancelled",
      "answered",
      "handed_off",
      "missed",
    ]).notNull(),
    summary: text("summary"),
    appointmentId: varchar("appointment_id", { length: 36 }).references(() => appointments.id, {
      onDelete: "set null",
    }),
    scenario: varchar("scenario", { length: 64 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("calls_org_started_idx").on(table.orgId, table.startedAt)]
);

export const callTurns = mysqlTable(
  "call_turns",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    callId: varchar("call_id", { length: 36 })
      .notNull()
      .references(() => calls.id, { onDelete: "cascade" }),
    speaker: mysqlEnum("speaker", ["caller", "ai", "staff"]).notNull(),
    text: text("text").notNull(),
    offsetSeconds: int("offset_seconds").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("call_turns_call_idx").on(table.callId, table.offsetSeconds)]
);

// ============================================================================
// 5. AI RECEPTIONIST CONFIGURATION
// ============================================================================

export const receptionistSettings = mysqlTable("receptionist_settings", {
  id: varchar("id", { length: 36 }).primaryKey(),
  orgId: varchar("org_id", { length: 36 })
    .notNull()
    .unique()
    .references(() => organizations.id, { onDelete: "cascade" }),
  displayName: varchar("display_name", { length: 160 }).notNull(),
  greetingEn: text("greeting_en").notNull(),
  greetingKn: text("greeting_kn").notNull(),
  greetingHi: text("greeting_hi").notNull(),
  tone: mysqlEnum("tone", ["warm", "formal", "brief"]).notNull().default("warm"),
  languagesEnabled: json("languages_enabled").$type<string[]>().notNull(),
  canBook: boolean("can_book").notNull().default(true),
  canReschedule: boolean("can_reschedule").notNull().default(true),
  canCancel: boolean("can_cancel").notNull().default(true),
  minLeadMinutes: int("min_lead_minutes").notNull().default(60),
  maxDaysAhead: int("max_days_ahead").notNull().default(30),
  handoffKeywords: json("handoff_keywords").$type<string[]>().notNull(),
  afterHoursMessage: text("after_hours_message").notNull(),
  emergencyMessage: text("emergency_message").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const faqs = mysqlTable(
  "faqs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    question: varchar("question", { length: 240 }).notNull(),
    answerEn: text("answer_en").notNull(),
    answerKn: text("answer_kn").notNull(),
    answerHi: text("answer_hi").notNull(),
    keywords: json("keywords").$type<string[]>().notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: int("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("faqs_org_idx").on(table.orgId)]
);

// ============================================================================
// 6. REMINDERS, NOTIFICATIONS, AUDIT, JOBS
// ============================================================================

export const reminderRules = mysqlTable(
  "reminder_rules",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 160 }).notNull(),
    trigger: mysqlEnum("trigger", [
      "before_appointment",
      "after_completed",
      "after_no_show",
    ]).notNull(),
    offsetMinutes: int("offset_minutes").notNull(),
    channel: mysqlEnum("channel", ["whatsapp", "sms", "email"]).notNull(),
    templateEn: text("template_en").notNull(),
    templateKn: text("template_kn").notNull(),
    templateHi: text("template_hi").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("rem_rules_org_idx").on(table.orgId)]
);

export const reminders = mysqlTable(
  "reminders",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    ruleId: varchar("rule_id", { length: 36 }).references(() => reminderRules.id, {
      onDelete: "set null",
    }),
    appointmentId: varchar("appointment_id", { length: 36 })
      .notNull()
      .references(() => appointments.id, { onDelete: "cascade" }),
    customerId: varchar("customer_id", { length: 36 })
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    channel: mysqlEnum("channel", ["whatsapp", "sms", "email"]).notNull(),
    scheduledFor: datetime("scheduled_for").notNull(),
    sentAt: datetime("sent_at"),
    status: mysqlEnum("status", ["scheduled", "sent", "skipped", "cancelled"])
      .notNull()
      .default("scheduled"),
    skipReason: varchar("skip_reason", { length: 120 }),
    renderedBody: text("rendered_body"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("reminders_status_sched_idx").on(table.status, table.scheduledFor),
    index("reminders_org_idx").on(table.orgId),
  ]
);

export const outboxMessages = mysqlTable(
  "outbox_messages",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).references(() => organizations.id, {
      onDelete: "cascade",
    }),
    channel: mysqlEnum("channel", ["whatsapp", "sms", "email", "web_chat"]).notNull(),
    to: varchar("to", { length: 255 }).notNull(),
    subject: varchar("subject", { length: 255 }),
    body: text("body").notNull(),
    relatedType: varchar("related_type", { length: 64 }),
    relatedId: varchar("related_id", { length: 36 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("outbox_org_created_idx").on(table.orgId, table.createdAt)]
);

export const notifications = mysqlTable(
  "notifications",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 })
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: mysqlEnum("type", [
      "needs_human",
      "ai_booking",
      "cancellation",
      "no_show",
      "invitation_accepted",
    ]).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    body: text("body").notNull(),
    link: varchar("link", { length: 255 }),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("notif_user_read_idx").on(table.userId, table.readAt)]
);

export const auditLogs = mysqlTable(
  "audit_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    orgId: varchar("org_id", { length: 36 }).references(() => organizations.id, {
      onDelete: "cascade",
    }),
    actorUserId: varchar("actor_user_id", { length: 36 }).references(() => users.id, {
      onDelete: "set null",
    }),
    actorType: mysqlEnum("actor_type", ["user", "ai", "system"]).notNull(),
    action: varchar("action", { length: 120 }).notNull(),
    targetType: varchar("target_type", { length: 64 }),
    targetId: varchar("target_id", { length: 36 }),
    metadata: json("metadata").$type<Record<string, unknown>>(),
    ip: varchar("ip", { length: 64 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("audit_org_created_idx").on(table.orgId, table.createdAt)]
);

export const jobRuns = mysqlTable(
  "job_runs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    jobName: varchar("job_name", { length: 80 }).notNull(),
    startedAt: timestamp("started_at").notNull(),
    finishedAt: timestamp("finished_at"),
    status: mysqlEnum("status", ["ok", "error"]).notNull(),
    itemsProcessed: int("items_processed").notNull().default(0),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("job_runs_name_started_idx").on(table.jobName, table.startedAt)]
);
