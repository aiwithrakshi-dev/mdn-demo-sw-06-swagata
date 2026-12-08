/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
export const APP_NAME = "Swagata Desk";
export const SESSION_COOKIE_NAME = "sd_session";
export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export type OrgType = "clinic" | "salon" | "gym";
export type MemberRole = "owner" | "manager" | "front_desk" | "practitioner";
export type LanguageCode = "en" | "kn" | "hi";

export interface Terminology {
  customerSingular: string;
  customerPlural: string;
  staffSingular: string;
  staffPlural: string;
  bookingSingular: string;
  bookingPlural: string;
  defaultDisplayName: string;
}

export const TERMINOLOGY_MAP: Record<OrgType, Terminology> = {
  clinic: {
    customerSingular: "Patient",
    customerPlural: "Patients",
    staffSingular: "Doctor",
    staffPlural: "Doctors",
    bookingSingular: "Appointment",
    bookingPlural: "Appointments",
    defaultDisplayName: "Asha",
  },
  salon: {
    customerSingular: "Client",
    customerPlural: "Clients",
    staffSingular: "Stylist",
    staffPlural: "Stylists",
    bookingSingular: "Appointment",
    bookingPlural: "Appointments",
    defaultDisplayName: "Meera",
  },
  gym: {
    customerSingular: "Member",
    customerPlural: "Members",
    staffSingular: "Trainer",
    staffPlural: "Trainers",
    bookingSingular: "Session",
    bookingPlural: "Sessions",
    defaultDisplayName: "Kavya",
  },
};

export function getTerminology(type: OrgType | string | undefined): Terminology {
  if (type === "salon" || type === "gym" || type === "clinic") {
    return TERMINOLOGY_MAP[type];
  }
  return TERMINOLOGY_MAP.clinic;
}

export type PermissionKey =
  | "admin_console"
  | "dashboard_analytics"
  | "view_revenue"
  | "inbox_read_reply"
  | "appointments_write"
  | "appointments_status_only"
  | "customers_view"
  | "customers_edit"
  | "customers_delete_export"
  | "services_team_ai_manage"
  | "owner_settings";

export function hasPermission(
  role: MemberRole | null | undefined,
  isPlatformAdmin: boolean,
  permission: PermissionKey
): boolean {
  if (permission === "admin_console") {
    return isPlatformAdmin;
  }
  if (!role) return false;

  switch (permission) {
    case "dashboard_analytics":
      return ["owner", "manager", "front_desk", "practitioner"].includes(role);
    case "view_revenue":
      return ["owner", "manager"].includes(role);
    case "inbox_read_reply":
      return ["owner", "manager", "front_desk", "practitioner"].includes(role);
    case "appointments_write":
      return ["owner", "manager", "front_desk"].includes(role);
    case "appointments_status_only":
      return ["owner", "manager", "front_desk", "practitioner"].includes(role);
    case "customers_view":
      return ["owner", "manager", "front_desk", "practitioner"].includes(role);
    case "customers_edit":
      return ["owner", "manager", "front_desk"].includes(role);
    case "customers_delete_export":
      return ["owner", "manager"].includes(role);
    case "services_team_ai_manage":
      return ["owner", "manager"].includes(role);
    case "owner_settings":
      return role === "owner";
    default:
      return false;
  }
}

export const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "qwerty123",
  "welcome1",
  "admin123",
  "letmein1",
  "iloveyou1",
  "abc12345",
  "passw0rd",
  "changeme1",
]);

/**
 * Format integer rupees with Indian digit grouping: ₹1,200 or ₹1,20,000
 */
export function formatINR(amount: number | null | undefined): string {
  const num = Math.round(Number(amount ?? 0));
  if (Number.isNaN(num)) return "₹0";
  const isNeg = num < 0;
  const abs = Math.abs(num).toString();
  if (abs.length <= 3) return `${isNeg ? "-" : ""}₹${abs}`;
  const lastThree = abs.slice(-3);
  const rest = abs.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${isNeg ? "-" : ""}₹${groupedRest},${lastThree}`;
}

/**
 * Mask phone for front-desk lists: +91 90000 0XXXX -> •••••• 1234
 */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "—";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return phone;
  return `•••••• ${digits.slice(-4)}`;
}

/**
 * Normalize Indian phone numbers to +91XXXXXXXXXX
 */
export function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0") && /^[6-9]/.test(digits.slice(1))) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  return null;
}

/**
 * Format UTC ISO date in the organization's timezone: "Thu 4 Dec, 4:30 pm"
 */
export function formatDateTimeInTz(
  dateInput: Date | string,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "—";
  try {
    const weekday = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short" }).format(d);
    const day = new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric" }).format(d);
    const month = new Intl.DateTimeFormat("en-GB", { timeZone, month: "short" }).format(d);
    const time = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .format(d)
      .toLowerCase();
    return `${weekday} ${day} ${month}, ${time}`;
  } catch {
    return d.toISOString();
  }
}

export function formatTimeInTz(
  dateInput: Date | string,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .format(d)
      .toLowerCase();
  } catch {
    return d.toISOString().slice(11, 16);
  }
}

export function formatDateOnlyInTz(
  dateInput: Date | string,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "—";
  try {
    const weekday = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short" }).format(d);
    const day = new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric" }).format(d);
    const month = new Intl.DateTimeFormat("en-GB", { timeZone, month: "short" }).format(d);
    return `${weekday} ${day} ${month}`;
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export const formatDateInTz = formatDateOnlyInTz;
