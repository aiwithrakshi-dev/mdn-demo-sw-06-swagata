/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import { describe, expect, it } from "vitest";
import {
  formatINR,
  hasPermission,
  maskPhone,
  normalizeIndianPhone,
} from "../../../shared/constants";
import { findSlots, type FindSlotsInput } from "../receptionist/slotFinder";
import { detectLanguage, parseDateTime } from "../receptionist/entities";

describe("Indian formatters & phone utilities", () => {
  it("formats Indian rupee amounts with lakh/crore grouping", () => {
    expect(formatINR(500)).toBe("₹500");
    expect(formatINR(1200)).toBe("₹1,200");
    expect(formatINR(120000)).toBe("₹1,20,000");
    expect(formatINR(1250000)).toBe("₹12,50,000");
  });

  it("masks phone numbers to last 4 digits", () => {
    expect(maskPhone("+919845012345")).toBe("•••••• 2345");
    expect(maskPhone(null)).toBe("—");
  });

  it("normalizes Indian phone numbers to +91XXXXXXXXXX", () => {
    expect(normalizeIndianPhone("9845012345")).toBe("+919845012345");
    expect(normalizeIndianPhone("09845012345")).toBe("+919845012345");
    expect(normalizeIndianPhone("+91 98450 12345")).toBe("+919845012345");
    expect(normalizeIndianPhone("12345")).toBeNull();
  });
});

describe("RBAC hasPermission matrix", () => {
  it("grants owners full org access but not platform admin", () => {
    expect(hasPermission("owner", false, "owner_settings")).toBe(true);
    expect(hasPermission("owner", false, "view_revenue")).toBe(true);
    expect(hasPermission("owner", false, "admin_console")).toBe(false);
  });

  it("restricts front_desk from revenue, export, and AI settings", () => {
    expect(hasPermission("front_desk", false, "appointments_write")).toBe(true);
    expect(hasPermission("front_desk", false, "view_revenue")).toBe(false);
    expect(hasPermission("front_desk", false, "customers_delete_export")).toBe(false);
    expect(hasPermission("front_desk", false, "services_team_ai_manage")).toBe(false);
  });

  it("grants platform admin access to admin_console", () => {
    expect(hasPermission(null, true, "admin_console")).toBe(true);
  });
});

describe("Multilingual language & date/time detection", () => {
  it("detects English, Kannada, Kanglish, Hindi, and Hinglish", () => {
    expect(detectLanguage("I want to book a dental cleaning tomorrow")).toBe("en");
    expect(detectLanguage("ನಾಳೆ ಸಂಜೆ 5 ಗಂಟೆಗೆ appointment ಬೇಕು")).toBe("kn");
    expect(detectLanguage("naale sanje slot ideya?")).toBe("kn");
    expect(detectLanguage("कल शाम 5 बजे अपॉइंटमेंट चाहिए")).toBe("hi");
    expect(detectLanguage("kal shaam ko appointment chahiye")).toBe("hi");
  });

  it("parses relative dates and time-of-day hints in EN/KN/HI", () => {
    const now = new Date("2026-12-03T06:00:00Z"); // 11:30 IST
    const enRes = parseDateTime("tomorrow at 5 pm", now, "Asia/Kolkata");
    expect(enRes.hasExplicitDate).toBe(true);
    expect(enRes.preferredHourMinute?.hour).toBe(17);

    const knRes = parseDateTime("ನಾಳೆ ಸಂಜೆ", now, "Asia/Kolkata");
    expect(knRes.hasExplicitDate).toBe(true);
    expect(knRes.preferredWindow).toBe("evening");

    const hiRes = parseDateTime("कल सुबह", now, "Asia/Kolkata");
    expect(hiRes.hasExplicitDate).toBe(true);
    expect(hiRes.preferredWindow).toBe("morning");
  });
});

describe("SlotFinder availability engine", () => {
  it("generates conflict-free slots and skips occupied intervals and holidays", () => {
    const baseInput: FindSlotsInput = {
      timezone: "Asia/Kolkata",
      now: new Date("2026-12-03T06:00:00Z"),
      serviceId: "svc_1",
      durationMinutes: 30,
      bufferMinutes: 15,
      from: new Date("2026-12-04T00:00:00Z"),
      to: new Date("2026-12-04T23:59:59Z"),
      minLeadMinutes: 30,
      maxDaysAhead: 30,
      businessHours: [
        {
          weekday: 5,
          isClosed: false,
          opensAt: "10:00",
          closesAt: "12:00",
          breakStartsAt: null,
          breakEndsAt: null,
        },
      ],
      holidays: [],
      staffList: [
        {
          id: "st_1",
          fullName: "Dr. Ananya",
          isActive: true,
          serviceIds: ["svc_1"],
          hours: [{ weekday: 5, startsAt: "10:00", endsAt: "12:00" }],
          timeOff: [],
        },
      ],
      existingAppointments: [
        {
          id: "appt_1",
          staffId: "st_1",
          // 10:00 - 10:45 IST = 04:30 - 05:15 UTC
          startsAt: new Date("2026-12-04T04:30:00Z"),
          endsAt: new Date("2026-12-04T05:15:00Z"),
          status: "booked",
        },
      ],
    };

    const result = findSlots(baseInput);
    expect(result.slots.length).toBeGreaterThan(0);
    // 10:00 IST must NOT be offered because it overlaps with existing appointment
    const hasTenAm = result.slots.some(
      (s) => s.startsAt.toISOString() === "2026-12-04T04:30:00.000Z"
    );
    expect(hasTenAm).toBe(false);

    // Holiday must return zero slots
    const holidayResult = findSlots({
      ...baseInput,
      holidays: [{ date: "2026-12-04", label: "Festival", isClosed: true, opensAt: null, closesAt: null }],
    });
    expect(holidayResult.slots).toHaveLength(0);
  });
});
