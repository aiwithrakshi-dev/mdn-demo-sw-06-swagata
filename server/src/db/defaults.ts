/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import type { OrgType } from "../../../shared/constants";
import { getDb, schema } from "./index";

export function getDefaultReminderRules(orgId: string) {
  return [
    {
      id: crypto.randomUUID(),
      orgId,
      name: "Booking confirmation",
      trigger: "before_appointment" as const,
      offsetMinutes: 0,
      channel: "whatsapp" as const,
      templateEn:
        "Hi {customer_first_name}, your {service} with {staff} at {business_name} is confirmed for {date} at {time}. Need to change it? Chat here: {chat_link}",
      templateKn:
        "ನಮಸ್ಕಾರ {customer_first_name}, {business_name} ನಲ್ಲಿ {staff} ಅವರೊಂದಿಗೆ ನಿಮ್ಮ {service} {date} ರಂದು {time} ಕ್ಕೆ ದೃಢೀಕರಿಸಲಾಗಿದೆ. ಬದಲಾಯಿಸಲು: {chat_link}",
      templateHi:
        "नमस्ते {customer_first_name}, {business_name} में {staff} के साथ आपका {service} {date} को {time} बजे कन्फर्म है। बदलने के लिए: {chat_link}",
      isActive: true,
    },
    {
      id: crypto.randomUUID(),
      orgId,
      name: "24-hour reminder",
      trigger: "before_appointment" as const,
      offsetMinutes: 24 * 60,
      channel: "whatsapp" as const,
      templateEn:
        "Hi {customer_first_name}, a reminder of your {service} with {staff} at {business_name} tomorrow at {time}. Reply 1 to confirm or 2 to reschedule.",
      templateKn:
        "ನಮಸ್ಕಾರ {customer_first_name}, ನಾಳೆ {time} ಕ್ಕೆ {business_name} ನಲ್ಲಿ {staff} ಅವರೊಂದಿಗೆ ನಿಮ್ಮ {service} ಇದೆ. ದೃಢೀಕರಿಸಲು 1 ಅಥವಾ ಬದಲಾಯಿಸಲು 2 ಎಂದು ಉತ್ತರಿಸಿ.",
      templateHi:
        "नमस्ते {customer_first_name}, कल {time} बजे {business_name} में {staff} के साथ आपके {service} का रिमाइंडर। कन्फर्म के लिए 1 या रीशेड्यूल के लिए 2 लिखें।",
      isActive: true,
    },
    {
      id: crypto.randomUUID(),
      orgId,
      name: "2-hour reminder",
      trigger: "before_appointment" as const,
      offsetMinutes: 120,
      channel: "sms" as const,
      templateEn:
        "Reminder: Your {service} with {staff} at {business_name} starts in 2 hours at {time}.",
      templateKn:
        "ರಿಮೈಂಡರ್: {business_name} ನಲ್ಲಿ {staff} ಅವರೊಂದಿಗೆ ನಿಮ್ಮ {service} 2 ಗಂಟೆಗಳಲ್ಲಿ ({time}) ಪ್ರಾರಂಭವಾಗುತ್ತದೆ.",
      templateHi:
        "रिमाइंडर: {business_name} में {staff} के साथ आपका {service} 2 घंटे में ({time}) शुरू होगा।",
      isActive: true,
    },
    {
      id: crypto.randomUUID(),
      orgId,
      name: "Post-visit thank you",
      trigger: "after_completed" as const,
      offsetMinutes: 180,
      channel: "whatsapp" as const,
      templateEn:
        "Thank you for visiting {business_name}, {customer_first_name}! We hope your {service} went well. Book your next visit any time: {chat_link}",
      templateKn:
        "{business_name} ಗೆ ಭೇಟಿ ನೀಡಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು {customer_first_name}! ನಿಮ್ಮ {service} ಚೆನ್ನಾಗಿ ಆಯಿತೆಂದು ಭಾವಿಸುತ್ತೇವೆ. ಮುಂದಿನ ಭೇಟಿಗಾಗಿ: {chat_link}",
      templateHi:
        "{business_name} आने के लिए धन्यवाद {customer_first_name}! उम्मीद है आपका {service} अच्छा रहा। अगली बुकिंग के लिए: {chat_link}",
      isActive: true,
    },
    {
      id: crypto.randomUUID(),
      orgId,
      name: "No-show follow-up",
      trigger: "after_no_show" as const,
      offsetMinutes: 60,
      channel: "whatsapp" as const,
      templateEn:
        "Hi {customer_first_name}, we missed you for your {service} at {business_name} today. Would you like to pick a new time? {chat_link}",
      templateKn:
        "ನಮಸ್ಕಾರ {customer_first_name}, ಇಂದು {business_name} ನಲ್ಲಿ ನಿಮ್ಮ {service} ಗೆ ಬರಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲವೇ? ಹೊಸ ಸಮಯ ಬುಕ್ ಮಾಡಲು: {chat_link}",
      templateHi:
        "नमस्ते {customer_first_name}, आज {business_name} में आपका {service} छूट गया। क्या आप नया समय चुनना चाहेंगे? {chat_link}",
      isActive: true,
    },
  ];
}

export function getDefaultServicesForType(type: OrgType) {
  if (type === "salon") {
    return [
      { name: "Women's haircut", description: "Consultation, wash, cut and blow-dry", aliases: ["haircut", "cut", "trim", "ಹೇರ್ ಕಟ್", "हेयरकट"], durationMinutes: 45, bufferMinutes: 10, priceInr: 700 },
      { name: "Men's haircut", description: "Precision cut and styling", aliases: ["mens cut", "gents haircut", "hair cut"], durationMinutes: 30, bufferMinutes: 5, priceInr: 350 },
      { name: "Beard styling", description: "Trim, shaping and hot towel", aliases: ["beard", "shave", "trim"], durationMinutes: 20, bufferMinutes: 5, priceInr: 250 },
      { name: "Hair spa", description: "Deep conditioning scalp massage and steam", aliases: ["spa", "hair treatment", "ಸ್ಪಾ", "हेयर स्पा"], durationMinutes: 60, bufferMinutes: 10, priceInr: 1500 },
      { name: "Global colour", description: "Full root-to-tip ammonia-free colour", aliases: ["colour", "color", "hair color", "dye"], durationMinutes: 120, bufferMinutes: 15, priceInr: 4500 },
      { name: "Classic facial", description: "Cleansing, exfoliation and hydrating mask", aliases: ["facial", "cleanup", "skin", "ಫೇಶಿಯಲ್", "फेशियल"], durationMinutes: 60, bufferMinutes: 10, priceInr: 1800 },
      { name: "Bridal trial", description: "Complete bridal makeup and hair preview", aliases: ["bridal", "wedding", "makeup", "ಮದುವೆ"], durationMinutes: 90, bufferMinutes: 15, priceInr: 3500 },
    ];
  }
  if (type === "gym") {
    return [
      { name: "Free trial session", description: "Guided 60-minute floor tour and workout", aliases: ["trial", "free trial", "demo", "ಟ್ರಯಲ್", "ट्रायल"], durationMinutes: 60, bufferMinutes: 10, priceInr: 0 },
      { name: "Personal training", description: "1-on-1 strength and conditioning session", aliases: ["pt", "trainer", "personal", "workout", "ಟ್ರೈನಿಂಗ್", "पर्सनल ट्रेनिंग"], durationMinutes: 60, bufferMinutes: 10, priceInr: 800 },
      { name: "Body composition check", description: "InBody scan with fat and muscle breakdown", aliases: ["inbody", "bca", "body check", "scan"], durationMinutes: 20, bufferMinutes: 5, priceInr: 300 },
      { name: "Yoga class", description: "Small-group mobility and pranayama class", aliases: ["yoga", "mobility", "stretching", "ಯೋಗ", "योग"], durationMinutes: 60, bufferMinutes: 10, priceInr: 400 },
      { name: "Nutrition consult", description: "Custom Indian meal plan and macro guidance", aliases: ["diet", "nutrition", "meal plan", "ಡಯಟ್", "डाइट"], durationMinutes: 30, bufferMinutes: 10, priceInr: 700 },
    ];
  }
  return [
    { name: "Consultation", description: "Oral examination and treatment plan", aliases: ["consult", "checkup", "check-up", "dental check", "ತಪಾಸಣೆ", "जांच"], durationMinutes: 20, bufferMinutes: 5, priceInr: 300 },
    { name: "Scaling and polishing", description: "Ultrasonic teeth cleaning and stain removal", aliases: ["cleaning", "scaling", "polishing", "teeth cleaning", "ಕ್ಲೀನಿಂಗ್", "सफाई"], durationMinutes: 40, bufferMinutes: 10, priceInr: 1200 },
    { name: "Tooth filling", description: "Tooth-coloured composite restoration", aliases: ["filling", "cavity", "tooth decay", "ಫಿಲ್ಲಿಂಗ್", "फिलिंग"], durationMinutes: 45, bufferMinutes: 10, priceInr: 1500 },
    { name: "Root canal sitting", description: "Painless rotary endodontic sitting", aliases: ["root canal", "rct", "tooth pain", "ರೂಟ್ ಕೆನಾಲ್", "रूट कैनाल"], durationMinutes: 60, bufferMinutes: 10, priceInr: 4500 },
    { name: "Braces review", description: "Monthly orthodontic wire adjustment", aliases: ["braces", "ortho", "aligners", "ಬ್ರೇಸಸ್"], durationMinutes: 30, bufferMinutes: 5, priceInr: 800 },
    { name: "Teeth whitening", description: "In-clinic LED enamel brightening", aliases: ["whitening", "bleaching", "white teeth"], durationMinutes: 60, bufferMinutes: 10, priceInr: 6000 },
    { name: "Kids check-up", description: "Gentle paediatric dental exam and fluoride", aliases: ["kids", "child", "pediatric", "ಮಕ್ಕಳ"], durationMinutes: 20, bufferMinutes: 5, priceInr: 400 },
  ];
}

export function getDefaultFaqsForType(type: OrgType, orgName: string) {
  const base = [
    {
      question: "Is parking available?",
      answerEn: `Yes, free two-wheeler and car parking is available right outside ${orgName}.`,
      answerKn: `ಹೌದು, ${orgName} ಮುಂಭಾಗದಲ್ಲಿ ದ್ವಿಚಕ್ರ ಮತ್ತು ಕಾರ್ ಪಾರ್ಕಿಂಗ್ ಉಚಿತವಾಗಿ ಲಭ್ಯವಿದೆ.`,
      answerHi: `हाँ, ${orgName} के बाहर टू-व्हीलर और कार पार्किंग मुफ्त उपलब्ध है।`,
      keywords: ["parking", "park", "car", "bike", "ಪಾರ್ಕಿಂಗ್", "पार्किंग"],
    },
    {
      question: "What payment methods do you accept at the counter?",
      answerEn: "We accept UPI (GPay, PhonePe), debit/credit cards, and cash at the front desk.",
      answerKn: "ನಾವು ಕೌಂಟರ್‌ನಲ್ಲಿ UPI (GPay, PhonePe), ಕಾರ್ಡ್ ಮತ್ತು ನಗದು ಸ್ವೀಕರಿಸುತ್ತೇವೆ.",
      answerHi: "हम काउंटर पर UPI (GPay, PhonePe), कार्ड और नकद स्वीकार करते हैं।",
      keywords: ["payment", "upi", "gpay", "card", "cash", "pay", "ಪೇಮೆಂಟ್", "पेमेंट"],
    },
    {
      question: "What is your cancellation policy?",
      answerEn: "You can reschedule or cancel free of charge up to 2 hours before your slot.",
      answerKn: "ನಿಮ್ಮ ಸಮಯಕ್ಕೆ 2 ಗಂಟೆಗಳ ಮೊದಲು ಉಚಿತವಾಗಿ ಸಮಯ ಬದಲಾಯಿಸಬಹುದು ಅಥವಾ ರದ್ದು ಮಾಡಬಹುದು.",
      answerHi: "आप अपने समय से 2 घंटे पहले तक बिना किसी शुल्क के रीशेड्यूल या कैंसिल कर सकते हैं।",
      keywords: ["cancellation", "policy", "refund", "cancel policy"],
    },
    {
      question: "Is wheelchair access available?",
      answerEn: "Yes, we have step-free ramp access at the main entrance.",
      answerKn: "ಹೌದು, ಮುಖ್ಯ ದ್ವಾರದಲ್ಲಿ ವೀಲ್‌ಚೇರ್ ರಾಂಪ್ ಸೌಲಭ್ಯವಿದೆ.",
      answerHi: "हाँ, मुख्य प्रवेश द्वार पर व्हीलचेयर रैंप की सुविधा उपलब्ध है।",
      keywords: ["wheelchair", "accessible", "ramp", "lift", "elderly"],
    },
    {
      question: "Are you open on Sundays?",
      answerEn:
        type === "clinic"
          ? "We are closed on Sundays. We are open Monday to Saturday."
          : "Yes, we are open on Sundays! Ask for our opening hours for exact timings.",
      answerKn:
        type === "clinic"
          ? "ಭಾನುವಾರ ರಜೆ ಇರುತ್ತದೆ. ಸೋಮವಾರದಿಂದ ಶನಿವಾರದವರೆಗೆ ತೆರೆದಿರುತ್ತೇವೆ."
          : "ಹೌದು, ಭಾನುವಾರವೂ ನಾವು ತೆರೆದಿರುತ್ತೇವೆ.",
      answerHi:
        type === "clinic"
          ? "हम रविवार को बंद रहते हैं। सोमवार से शनिवार खुले रहते हैं।"
          : "हाँ, हम रविवार को भी खुले रहते हैं।",
      keywords: ["sunday", "weekend", "ಭಾನುವಾರ", "रविवार"],
    },
    {
      question: "What is the nearest landmark?",
      answerEn: "We are right on the main road next to the corner pharmacy, with a clear signboard outside.",
      answerKn: "ಮುಖ್ಯ ರಸ್ತೆಯ ಪಕ್ಕದಲ್ಲೇ ದೊಡ್ಡ ಬೋರ್ಡ್ ಇದೆ, ಸುಲಭವಾಗಿ ಗುರುತಿಸಬಹುದು.",
      answerHi: "हम मुख्य सड़क पर कॉर्नर फार्मेसी के ठीक बगल में हैं।",
      keywords: ["landmark", "find", "nearby", "near"],
    },
    {
      question: "What should I bring for my first visit?",
      answerEn:
        type === "clinic"
          ? "Please bring any recent X-rays, prescriptions, or a list of current medications."
          : type === "gym"
            ? "Bring clean indoor sports shoes, a water bottle, and a small hand towel."
            : "No special prep needed—just arrive 5 minutes early and share any style reference photos you like.",
      answerKn: "ದಯವಿಟ್ಟು 5 ನಿಮಿಷ ಮುಂಚೆ ಬನ್ನಿ. ಹಳೆಯ ವರದಿಗಳಿದ್ದರೆ ಜೊತೆಗೆ ತನ್ನಿ.",
      answerHi: "कृपया 5 मिनट पहले आ जाएँ और यदि कोई पुरानी रिपोर्ट या रेफरेंस हो तो साथ लाएँ।",
      keywords: ["bring", "first visit", "prepare", "shoes", "xray", "prescription"],
    },
    {
      question: "Do you accept walk-ins?",
      answerEn: "Walk-ins are welcome, though booking ahead guarantees zero waiting time.",
      answerKn: "ನೇರ ಭೇಟಿಯೂ ಸ್ವಾಗತ, ಆದರೆ ಮುಂಚೆ ಬುಕ್ ಮಾಡಿದರೆ ಕಾಯುವ ಅಗತ್ಯವಿರುವುದಿಲ್ಲ.",
      answerHi: "वॉक-इन का स्वागत है, लेकिन पहले से बुकिंग करने पर इंतजार नहीं करना पड़ता।",
      keywords: ["walk-in", "walkin", "without booking", "waiting"],
    },
    {
      question: "Do you accept insurance or corporate plans?",
      answerEn:
        type === "clinic"
          ? "We provide itemized GST bills and clinical notes that you can submit for reimbursement."
          : "We provide GST invoices for corporate wellness reimbursement where applicable.",
      answerKn: "ರೀಇಂಬರ್ಸ್‌ಮೆಂಟ್‌ಗಾಗಿ ನಾವು ಸಂಪೂರ್ಣ ಬಿಲ್ ನೀಡುತ್ತೇವೆ.",
      answerHi: "हम रीइंबर्समेंट के लिए पूरा बिल प्रदान करते हैं।",
      keywords: ["insurance", "claim", "reimbursement", "bill", "gst", "corporate"],
    },
    {
      question: "Which languages do your staff speak?",
      answerEn: "Our team speaks English, Kannada, and Hindi comfortably.",
      answerKn: "ನಮ್ಮ ಸಿಬ್ಬಂದಿ ಕನ್ನಡ, ಇಂಗ್ಲಿಷ್ ಮತ್ತು ಹಿಂದಿ ಮಾತನಾಡುತ್ತಾರೆ.",
      answerHi: "हमारी टीम हिंदी, कन्नड़ और अंग्रेज़ी बोलती है।",
      keywords: ["language", "kannada", "hindi", "english", "ಕನ್ನಡ", "हिंदी"],
    },
  ];
  return base;
}

export async function provisionNewOrganizationDefaults(params: {
  orgId: string;
  orgName: string;
  type: OrgType;
  ownerName: string;
}) {
  const db = getDb();
  const { orgId, orgName, type, ownerName } = params;

  // 1. Business hours
  const hours = Array.from({ length: 7 }, (_, weekday) => {
    if (type === "clinic") {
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
    if (type === "salon") {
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

  // 2. Default services
  const svcDefs = getDefaultServicesForType(type);
  const serviceRows = svcDefs.map((s, i) => ({
    id: crypto.randomUUID(),
    orgId,
    name: s.name,
    description: s.description,
    aliases: s.aliases,
    durationMinutes: s.durationMinutes,
    bufferMinutes: s.bufferMinutes,
    priceInr: s.priceInr,
    isBookableOnline: true,
    sortOrder: i,
  }));
  await db.insert(schema.services).values(serviceRows);

  // 3. Default staff member (the owner)
  const staffId = crypto.randomUUID();
  const title = type === "clinic" ? "Lead Doctor" : type === "salon" ? "Senior Stylist" : "Head Coach";
  await db.insert(schema.staff).values({
    id: staffId,
    orgId,
    fullName: ownerName,
    title,
    languages: ["en", "kn", "hi"],
    isActive: true,
    sortOrder: 0,
  });

  await db.insert(schema.staffHours).values(
    hours
      .filter((h) => !h.isClosed && h.opensAt && h.closesAt)
      .map((h) => ({
        id: crypto.randomUUID(),
        orgId,
        staffId,
        weekday: h.weekday,
        startsAt: h.opensAt!,
        endsAt: h.closesAt!,
      }))
  );

  await db.insert(schema.staffServices).values(
    serviceRows.map((s) => ({
      orgId,
      staffId,
      serviceId: s.id,
    }))
  );

  // 4. Receptionist settings
  const persona = type === "clinic" ? "Asha" : type === "salon" ? "Meera" : "Kavya";
  await db.insert(schema.receptionistSettings).values({
    id: crypto.randomUUID(),
    orgId,
    displayName: `${persona} from ${orgName}`,
    greetingEn: `Hello! I'm ${persona} from ${orgName}. I can book appointments, share prices, or answer questions.`,
    greetingKn: `ನಮಸ್ಕಾರ! ನಾನು ${orgName} ಇಂದ ${persona}. ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಲು ಅಥವಾ ದರ ತಿಳಿಯಲು ನನಗೆ ಕೇಳಿ.`,
    greetingHi: `नमस्ते! मैं ${orgName} से ${persona} हूँ। आप अपॉइंटमेंट बुक कर सकते हैं या कोई भी सवाल पूछ सकते हैं।`,
    tone: "warm",
    languagesEnabled: ["en", "kn", "hi"],
    canBook: true,
    canReschedule: true,
    canCancel: true,
    minLeadMinutes: 60,
    maxDaysAhead: 30,
    handoffKeywords: ["manager", "complaint", "refund", "urgent"],
    afterHoursMessage: `We are currently closed, but I can book your next slot at ${orgName} right away.`,
    emergencyMessage:
      "If this is a medical emergency, please call 112 (or 108 for an ambulance) immediately. Our team has been alerted.",
  });

  // 5. FAQs
  const faqDefs = getDefaultFaqsForType(type, orgName);
  await db.insert(schema.faqs).values(
    faqDefs.map((f, i) => ({
      id: crypto.randomUUID(),
      orgId,
      question: f.question,
      answerEn: f.answerEn,
      answerKn: f.answerKn,
      answerHi: f.answerHi,
      keywords: f.keywords,
      isActive: true,
      sortOrder: i,
    }))
  );

  // 6. Default reminder rules
  await db.insert(schema.reminderRules).values(getDefaultReminderRules(orgId));
}
