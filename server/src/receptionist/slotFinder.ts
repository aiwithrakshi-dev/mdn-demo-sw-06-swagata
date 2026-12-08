/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import { DEFAULT_TIMEZONE, formatDateTimeInTz } from "../../../shared/constants";

export interface SlotBusinessHour {
  weekday: number; // 0 (Sun) - 6 (Sat)
  isClosed: boolean;
  opensAt: string | null; // "09:30"
  closesAt: string | null; // "19:30"
  breakStartsAt: string | null;
  breakEndsAt: string | null;
}

export interface SlotHoliday {
  date: string; // "YYYY-MM-DD"
  label: string;
  isClosed: boolean;
  opensAt: string | null;
  closesAt: string | null;
}

export interface SlotStaffMember {
  id: string;
  fullName: string;
  isActive: boolean;
  serviceIds: string[];
  hours: Array<{ weekday: number; startsAt: string; endsAt: string }>;
  timeOff: Array<{ startsAt: Date; endsAt: Date }>;
}

export interface SlotExistingAppointment {
  id: string;
  staffId: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
}

export interface SlotCandidate {
  staffId: string;
  staffName: string;
  startsAt: Date;
  endsAt: Date;
  label: string;
  inPreferredWindow: boolean;
}

export interface FindSlotsInput {
  timezone?: string;
  now: Date;
  serviceId: string;
  durationMinutes: number;
  bufferMinutes: number;
  staffId?: string | null;
  from: Date;
  to: Date;
  preferredWindow?: "morning" | "afternoon" | "evening" | "after_office" | "earliest" | null;
  preferredHourMinute?: { hour: number; minute: number } | null;
  minLeadMinutes: number;
  maxDaysAhead: number;
  businessHours: SlotBusinessHour[];
  holidays: SlotHoliday[];
  staffList: SlotStaffMember[];
  existingAppointments: SlotExistingAppointment[];
  limit?: number;
}

export interface FindSlotsResult {
  slots: SlotCandidate[];
  preferredWindowWasFull: boolean;
}

const ACTIVE_APPT_STATUSES = new Set(["booked", "confirmed", "checked_in"]);

function parseHHMM(hhmm: string | null | undefined): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Get YYYY-MM-DD and weekday (0=Sun..6=Sat) and minutes-from-midnight in target IANA timezone.
 */
export function getZonedParts(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "short",
  });
  const parts = fmt.formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  const wdMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekday = wdMap[get("weekday")] ?? 0;
  const dateStr = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { year, month, day, hour, minute, minutesOfDay: hour * 60 + minute, weekday, dateStr };
}

/**
 * Convert a local YYYY-MM-DD + minutes-from-midnight in `timeZone` to a UTC Date.
 */
export function zonedMinutesToUtc(dateStr: string, minutesOfDay: number, timeZone: string): Date {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const h = Math.floor(minutesOfDay / 60);
  const m = minutesOfDay % 60;
  // Estimate UTC timestamp assuming UTC first, then adjust by offset
  const approxUtc = new Date(Date.UTC(y, mo - 1, d, h, m, 0, 0));
  const zoned = getZonedParts(approxUtc, timeZone);
  const approxZonedMs = Date.UTC(zoned.year, zoned.month - 1, zoned.day, zoned.hour, zoned.minute, 0, 0);
  const desiredZonedMs = Date.UTC(y, mo - 1, d, h, m, 0, 0);
  const diffMs = desiredZonedMs - approxZonedMs;
  return new Date(approxUtc.getTime() + diffMs);
}

export function isWithinBusinessHours(
  date: Date,
  businessHours: SlotBusinessHour[],
  holidays: SlotHoliday[],
  timeZone: string = DEFAULT_TIMEZONE
): boolean {
  const z = getZonedParts(date, timeZone);
  const holiday = holidays.find((h) => h.date === z.dateStr);
  if (holiday) {
    if (holiday.isClosed) return false;
    const o = parseHHMM(holiday.opensAt);
    const c = parseHHMM(holiday.closesAt);
    if (o === null || c === null) return false;
    return z.minutesOfDay >= o && z.minutesOfDay < c;
  }
  const bh = businessHours.find((b) => b.weekday === z.weekday);
  if (!bh || bh.isClosed) return false;
  const o = parseHHMM(bh.opensAt);
  const c = parseHHMM(bh.closesAt);
  if (o === null || c === null) return false;
  if (z.minutesOfDay < o || z.minutesOfDay >= c) return false;
  const bs = parseHHMM(bh.breakStartsAt);
  const be = parseHHMM(bh.breakEndsAt);
  if (bs !== null && be !== null && z.minutesOfDay >= bs && z.minutesOfDay < be) {
    return false;
  }
  return true;
}

function matchesPreferredWindow(
  startMin: number,
  window: FindSlotsInput["preferredWindow"],
  exactTime: FindSlotsInput["preferredHourMinute"]
): boolean {
  if (exactTime) {
    const target = exactTime.hour * 60 + exactTime.minute;
    return Math.abs(startMin - target) <= 60;
  }
  if (!window || window === "earliest") return true;
  if (window === "morning") return startMin < 12 * 60;
  if (window === "afternoon") return startMin >= 12 * 60 && startMin < 16 * 60;
  if (window === "evening") return startMin >= 16 * 60;
  if (window === "after_office") return startMin >= 18 * 60;
  return true;
}

export function findSlots(input: FindSlotsInput): FindSlotsResult {
  const timeZone = input.timezone || DEFAULT_TIMEZONE;
  const limit = input.limit ?? 3;
  const totalNeededMin = input.durationMinutes + input.bufferMinutes;

  const earliestAllowed = new Date(input.now.getTime() + input.minLeadMinutes * 60_000);
  const latestAllowed = new Date(input.now.getTime() + input.maxDaysAhead * 86_400_000);

  const effectiveFrom = input.from > earliestAllowed ? input.from : earliestAllowed;
  const effectiveTo = input.to < latestAllowed ? input.to : latestAllowed;

  if (effectiveFrom >= effectiveTo) {
    return { slots: [], preferredWindowWasFull: false };
  }

  // Filter qualified, active staff
  const eligibleStaff = input.staffList.filter((s) => {
    if (!s.isActive) return false;
    if (input.staffId && s.id !== input.staffId) return false;
    return s.serviceIds.includes(input.serviceId);
  });

  if (eligibleStaff.length === 0) {
    return { slots: [], preferredWindowWasFull: false };
  }

  // Active appointments grouped by staffId
  const apptsByStaff = new Map<string, SlotExistingAppointment[]>();
  for (const a of input.existingAppointments) {
    if (!ACTIVE_APPT_STATUSES.has(a.status)) continue;
    const list = apptsByStaff.get(a.staffId) ?? [];
    list.push(a);
    apptsByStaff.set(a.staffId, list);
  }

  // Iterate day by day from effectiveFrom to effectiveTo
  const preferredCandidates: SlotCandidate[] = [];
  const fallbackCandidates: SlotCandidate[] = [];

  const startZoned = getZonedParts(effectiveFrom, timeZone);
  const endZoned = getZonedParts(effectiveTo, timeZone);

  const cursorDate = new Date(Date.UTC(startZoned.year, startZoned.month - 1, startZoned.day, 12, 0, 0));
  const lastDayMs = Date.UTC(endZoned.year, endZoned.month - 1, endZoned.day, 23, 59, 59);

  let dayGuard = 0;
  while (cursorDate.getTime() <= lastDayMs && dayGuard < 35) {
    dayGuard++;
    const dayZ = getZonedParts(cursorDate, timeZone);
    const holiday = input.holidays.find((h) => h.date === dayZ.dateStr);
    const bh = input.businessHours.find((b) => b.weekday === dayZ.weekday);

    let openMin: number | null = null;
    let closeMin: number | null = null;
    let breakStartMin: number | null = null;
    let breakEndMin: number | null = null;

    if (holiday) {
      if (!holiday.isClosed) {
        openMin = parseHHMM(holiday.opensAt);
        closeMin = parseHHMM(holiday.closesAt);
      }
    } else if (bh && !bh.isClosed) {
      openMin = parseHHMM(bh.opensAt);
      closeMin = parseHHMM(bh.closesAt);
      breakStartMin = parseHHMM(bh.breakStartsAt);
      breakEndMin = parseHHMM(bh.breakEndsAt);
    }

    if (openMin !== null && closeMin !== null && openMin < closeMin) {
      // Align first slot to 15-min grid
      const firstGrid = Math.ceil(openMin / 15) * 15;

      for (let slotMin = firstGrid; slotMin + input.durationMinutes <= closeMin; slotMin += 15) {
        const slotEndMin = slotMin + input.durationMinutes;
        const slotBlockEndMin = slotMin + totalNeededMin;

        // Check break overlap (service itself cannot overlap break)
        if (breakStartMin !== null && breakEndMin !== null) {
          if (slotMin < breakEndMin && slotEndMin > breakStartMin) {
            continue;
          }
        }

        const slotStartUtc = zonedMinutesToUtc(dayZ.dateStr, slotMin, timeZone);
        const slotEndUtc = new Date(slotStartUtc.getTime() + input.durationMinutes * 60_000);
        const slotBlockEndUtc = new Date(slotStartUtc.getTime() + totalNeededMin * 60_000);

        if (slotStartUtc < effectiveFrom || slotStartUtc > effectiveTo) {
          continue;
        }

        const inPref = matchesPreferredWindow(
          slotMin,
          input.preferredWindow,
          input.preferredHourMinute
        );

        for (const member of eligibleStaff) {
          // Check staff hours for weekday
          const sh = member.hours.find((h) => h.weekday === dayZ.weekday);
          if (!sh) continue;
          const staffStart = parseHHMM(sh.startsAt);
          const staffEnd = parseHHMM(sh.endsAt);
          if (staffStart === null || staffEnd === null) continue;
          if (slotMin < staffStart || slotEndMin > staffEnd) continue;

          // Check staff time off
          const onTimeOff = member.timeOff.some(
            (to) => slotStartUtc < to.endsAt && slotEndUtc > to.startsAt
          );
          if (onTimeOff) continue;

          // Check existing appointment overlaps (including buffer)
          const staffAppts = apptsByStaff.get(member.id) ?? [];
          const overlaps = staffAppts.some(
            (a) => slotStartUtc < a.endsAt && slotBlockEndUtc > a.startsAt
          );
          if (overlaps) continue;

          const candidate: SlotCandidate = {
            staffId: member.id,
            staffName: member.fullName,
            startsAt: slotStartUtc,
            endsAt: slotEndUtc,
            label: `${formatDateTimeInTz(slotStartUtc, timeZone)} with ${member.fullName}`,
            inPreferredWindow: inPref,
          };

          if (inPref) {
            preferredCandidates.push(candidate);
          } else {
            fallbackCandidates.push(candidate);
          }
        }
      }
    }

    // Move to next calendar day
    cursorDate.setUTCDate(cursorDate.getUTCDate() + 1);
  }

  // Spread suggestions across staff when no specific staff was requested
  const pickSpread = (pool: SlotCandidate[], count: number): SlotCandidate[] => {
    if (pool.length <= count) return pool;
    // Sort by exact time proximity if preferredHourMinute specified, else chronological
    const sorted = [...pool].sort((a, b) => {
      if (input.preferredHourMinute) {
        const target = input.preferredHourMinute.hour * 60 + input.preferredHourMinute.minute;
        const aZ = getZonedParts(a.startsAt, timeZone).minutesOfDay;
        const bZ = getZonedParts(b.startsAt, timeZone).minutesOfDay;
        const diff = Math.abs(aZ - target) - Math.abs(bZ - target);
        if (diff !== 0) return diff;
      }
      return a.startsAt.getTime() - b.startsAt.getTime();
    });

    const chosen: SlotCandidate[] = [];
    const usedStaff = new Set<string>();
    const usedTimes = new Set<number>();

    // First pass: prefer distinct staff and distinct start times (at least 30 min apart)
    for (const c of sorted) {
      if (chosen.length >= count) break;
      const t = c.startsAt.getTime();
      if (!input.staffId && usedStaff.has(c.staffId) && eligibleStaff.length > 1) continue;
      if ([...usedTimes].some((ut) => Math.abs(ut - t) < 30 * 60_000)) continue;
      chosen.push(c);
      usedStaff.add(c.staffId);
      usedTimes.add(t);
    }

    // Second pass: fill remaining slots from distinct start times
    for (const c of sorted) {
      if (chosen.length >= count) break;
      if (chosen.includes(c)) continue;
      const t = c.startsAt.getTime();
      if (usedTimes.has(t)) continue;
      chosen.push(c);
      usedTimes.add(t);
    }

    // Third pass: any remaining
    for (const c of sorted) {
      if (chosen.length >= count) break;
      if (chosen.includes(c)) continue;
      chosen.push(c);
    }

    return chosen.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  };

  if (preferredCandidates.length > 0) {
    return {
      slots: pickSpread(preferredCandidates, limit),
      preferredWindowWasFull: false,
    };
  }

  return {
    slots: pickSpread(fallbackCandidates, limit),
    preferredWindowWasFull: Boolean(input.preferredWindow || input.preferredHourMinute),
  };
}
