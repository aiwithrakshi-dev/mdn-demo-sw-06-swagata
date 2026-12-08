/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import { DEFAULT_TIMEZONE, normalizeIndianPhone, type LanguageCode } from "../../../shared/constants";
import { getZonedParts, zonedMinutesToUtc } from "./slotFinder";

const KANNADA_SCRIPT = /[\u0C80-\u0CFF]/;
const DEVANAGARI_SCRIPT = /[\u0900-\u097F]/;

const KANGLISH_WORDS = /\b(beku|nale|naale|ivattu|nadiddu|namaskara|eshtu|yavaga|dhanyavada|raddu|samaya|banni|illa|houdu)\b/i;
const HINGLISH_WORDS = /\b(chahiye|kal|aaj|parso|namaste|kitna|kab|dhanyawad|shukriya|baje|shaam|subah|haan|nahi)\b/i;

export function detectLanguage(text: string, fallback: LanguageCode = "en"): LanguageCode {
  if (KANNADA_SCRIPT.test(text)) return "kn";
  if (DEVANAGARI_SCRIPT.test(text)) return "hi";
  if (KANGLISH_WORDS.test(text)) return "kn";
  if (HINGLISH_WORDS.test(text)) return "hi";
  return fallback;
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export interface ServiceOption {
  id: string;
  name: string;
  aliases: string[];
  durationMinutes: number;
  bufferMinutes: number;
  priceInr: number;
}

export function extractServiceMatches(text: string, services: ServiceOption[]): ServiceOption[] {
  const lower = text.toLowerCase();
  const tokens = lower.split(/[^a-z0-9\u0C80-\u0CFF\u0900-\u097F]+/).filter((t) => t.length >= 3);

  const scored: Array<{ svc: ServiceOption; score: number }> = [];

  for (const svc of services) {
    const candidates = [svc.name.toLowerCase(), ...(svc.aliases || []).map((a) => a.toLowerCase())];
    let bestScore = 0;

    for (const cand of candidates) {
      if (!cand) continue;
      if (lower.includes(cand)) {
        bestScore = Math.max(bestScore, 100 + cand.length);
        continue;
      }
      const candWords = cand.split(/\s+/).filter((w) => w.length >= 4);
      for (const cw of candWords) {
        if (lower.includes(cw)) {
          bestScore = Math.max(bestScore, 70);
        } else {
          for (const tok of tokens) {
            if (Math.abs(tok.length - cw.length) <= 2 && levenshtein(tok, cw) <= 2) {
              bestScore = Math.max(bestScore, 55);
            }
          }
        }
      }
    }

    if (bestScore > 0) {
      scored.push({ svc, score: bestScore });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length === 0) return [];
  if (scored.length >= 2 && scored[0].score - scored[1].score <= 15 && scored[0].score < 100) {
    return [scored[0].svc, scored[1].svc];
  }
  return [scored[0].svc];
}

export function extractStaff(
  text: string,
  staffList: Array<{ id: string; fullName: string }>
): { id: string; fullName: string } | null {
  const lower = text.toLowerCase();
  for (const s of staffList) {
    const cleanName = s.fullName.toLowerCase().replace(/^(dr\.?|coach)\s+/i, "");
    const first = cleanName.split(/\s+/)[0];
    if (lower.includes(s.fullName.toLowerCase()) || (first && first.length >= 3 && lower.includes(first))) {
      return s;
    }
  }
  return null;
}

export function extractPhone(text: string): string | null {
  const match = text.match(/(?:\+?91[\s-]?)?0?[6-9]\d{2}[\s-]?\d{3}[\s-]?\d{4}/);
  if (!match) return null;
  return normalizeIndianPhone(match[0]);
}

export function extractCleanName(text: string): string | null {
  const cleaned = text
    .replace(/^(my name is|i am|this is|i'm|name:?|ನನ್ನ ಹೆಸರು|मेरा नाम)\s+/i, "")
    .replace(/[^a-zA-Z\u0C80-\u0CFF\u0900-\u097F\s.]/g, "")
    .trim();
  if (cleaned.length < 2 || cleaned.length > 80) return null;
  // Title case Latin words
  return cleaned
    .split(/\s+/)
    .map((w) => (w[0] ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export interface ParsedDateTime {
  dateFrom: Date;
  dateTo: Date;
  preferredWindow: "morning" | "afternoon" | "evening" | "after_office" | "earliest" | null;
  preferredHourMinute: { hour: number; minute: number } | null;
  hasExplicitDate: boolean;
  hasExplicitTime: boolean;
}

const WEEKDAY_NAMES: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
  ಭಾನುವಾರ: 0,
  ಸೋಮವಾರ: 1,
  ಮಂಗಳವಾರ: 2,
  ಬುಧವಾರ: 3,
  ಗುರುವಾರ: 4,
  ಶುಕ್ರವಾರ: 5,
  ಶನಿವಾರ: 6,
  रविवार: 0,
  सोमवार: 1,
  मंगलवार: 2,
  बुधवार: 3,
  गुरुवार: 4,
  शुक्रवार: 5,
  शनिवार: 6,
};

const MONTH_NAMES: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export function parseDateTime(
  text: string,
  now: Date,
  timeZone: string = DEFAULT_TIMEZONE
): ParsedDateTime {
  const lower = text.toLowerCase();
  const z = getZonedParts(now, timeZone);

  let targetDayOffset: number | null = null;
  let explicitDateStr: string | null = null;
  let spanDays = 1;

  // Relative day keywords (EN, KN, HI)
  if (/\b(day after tomorrow|nadiddu|parso)\b/i.test(lower) || text.includes("ನಾಡಿದ್ದು") || text.includes("परसों")) {
    targetDayOffset = 2;
  } else if (/\b(tomorrow|tmrw|tmr|nale|naale|kal)\b/i.test(lower) || text.includes("ನಾಳೆ") || text.includes("कल")) {
    targetDayOffset = 1;
  } else if (/\b(today|ivattu|aaj)\b/i.test(lower) || text.includes("ಇವತ್ತು") || text.includes("आज")) {
    targetDayOffset = 0;
  } else if (/\b(this weekend|weekend)\b/i.test(lower)) {
    const daysUntilSat = (6 - z.weekday + 7) % 7;
    targetDayOffset = daysUntilSat;
    spanDays = 2;
  }

  // Weekday names
  if (targetDayOffset === null) {
    for (const [name, wd] of Object.entries(WEEKDAY_NAMES)) {
      const regex = /^[a-z]+$/.test(name) ? new RegExp(`\\b${name}\\b`, "i") : new RegExp(name);
      if (regex.test(text)) {
        let diff = (wd - z.weekday + 7) % 7;
        if (diff === 0) diff = 7;
        if (/\bnext\b/i.test(lower) && diff < 7) diff += 7;
        targetDayOffset = diff;
        break;
      }
    }
  }

  // Explicit dates: "15/12", "Dec 15", "15 Dec", "15th"
  if (targetDayOffset === null) {
    const dmy = lower.match(/\b(\d{1,2})\/(\d{1,2})\b/);
    if (dmy) {
      const day = Number(dmy[1]);
      const month = Number(dmy[2]);
      const year = month < z.month || (month === z.month && day < z.day) ? z.year + 1 : z.year;
      explicitDateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  if (targetDayOffset === null && !explicitDateStr) {
    const monthMatch = lower.match(
      /\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|september|oct|october|nov|november|dec|december)\s+(\d{1,2})(?:st|nd|rd|th)?\b/
    );
    const dayMonthMatch = lower.match(
      /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|september|oct|october|nov|november|dec|december)\b/
    );
    if (monthMatch) {
      const month = MONTH_NAMES[monthMatch[1]];
      const day = Number(monthMatch[2]);
      const year = month < z.month || (month === z.month && day < z.day) ? z.year + 1 : z.year;
      explicitDateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    } else if (dayMonthMatch) {
      const day = Number(dayMonthMatch[1]);
      const month = MONTH_NAMES[dayMonthMatch[2]];
      const year = month < z.month || (month === z.month && day < z.day) ? z.year + 1 : z.year;
      explicitDateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    } else {
      const ordinal = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)\b/);
      if (ordinal) {
        const day = Number(ordinal[1]);
        if (day >= 1 && day <= 31) {
          let month = z.month;
          let year = z.year;
          if (day < z.day) {
            month += 1;
            if (month > 12) {
              month = 1;
              year += 1;
            }
          }
          explicitDateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        }
      }
    }
  }

  // Time windows
  let preferredWindow: ParsedDateTime["preferredWindow"] = null;
  if (/\b(after office|after work)\b/i.test(lower)) {
    preferredWindow = "after_office";
  } else if (/\b(morning|subah|beligge)\b/i.test(lower) || text.includes("ಬೆಳಿಗ್ಗೆ") || text.includes("सुबह")) {
    preferredWindow = "morning";
  } else if (/\b(afternoon|madhyahna|dopahar)\b/i.test(lower) || text.includes("ಮಧ್ಯಾಹ್ನ") || text.includes("दोपहर")) {
    preferredWindow = "afternoon";
  } else if (/\b(evening|sanje|shaam)\b/i.test(lower) || text.includes("ಸಂಜೆ") || text.includes("शाम")) {
    preferredWindow = "evening";
  } else if (/\b(earliest|asap|soonest|first available)\b/i.test(lower)) {
    preferredWindow = "earliest";
  }

  // Exact time: "4 pm", "4:30 pm", "16:30", "5 baje"
  let preferredHourMinute: { hour: number; minute: number } | null = null;
  const ampm = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  const hhmm24 = lower.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  const baje = lower.match(/\b(\d{1,2})\s*(?:baje|ಬಜೆ|बजे)\b/);

  if (ampm) {
    let h = Number(ampm[1]);
    const m = ampm[2] ? Number(ampm[2]) : 0;
    const mer = ampm[3];
    if (mer === "pm" && h < 12) h += 12;
    if (mer === "am" && h === 12) h = 0;
    preferredHourMinute = { hour: h, minute: m };
  } else if (hhmm24) {
    preferredHourMinute = { hour: Number(hhmm24[1]), minute: Number(hhmm24[2]) };
  } else if (baje) {
    let h = Number(baje[1]);
    if (preferredWindow === "evening" && h < 12) h += 12;
    else if (h >= 1 && h <= 7) h += 12;
    preferredHourMinute = { hour: h, minute: 0 };
  }

  const hasExplicitDate = targetDayOffset !== null || explicitDateStr !== null;
  const hasExplicitTime = preferredWindow !== null || preferredHourMinute !== null;

  let baseDateStr = explicitDateStr;
  if (!baseDateStr) {
    const offset = targetDayOffset ?? 0;
    const d = new Date(Date.UTC(z.year, z.month - 1, z.day + offset, 12, 0, 0));
    baseDateStr = getZonedParts(d, timeZone).dateStr;
  }

  const searchSpan = hasExplicitDate ? spanDays : 7;
  const dateFrom = zonedMinutesToUtc(baseDateStr, 0, timeZone);
  const dateTo = new Date(dateFrom.getTime() + searchSpan * 86_400_000 + 2 * 86_400_000); // include 2 extra days for fallback alternatives

  return {
    dateFrom,
    dateTo,
    preferredWindow,
    preferredHourMinute,
    hasExplicitDate,
    hasExplicitTime,
  };
}
