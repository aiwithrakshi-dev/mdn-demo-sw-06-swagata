/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
export const knTemplates = {
  greeting: (displayName: string, orgName: string) =>
    `ನಮಸ್ಕಾರ! ನಾನು ${orgName} ಇಂದ ${displayName}. ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?`,
  quickRepliesHome: ["ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ", "ದರಗಳು", "ಸಮಯ", "ಸಿಬ್ಬಂದಿಯೊಂದಿಗೆ ಮಾತನಾಡಿ"],
  askService: (serviceNames: string[]) =>
    `ನಿಮಗೆ ಯಾವ ಸೇವೆ ಬೇಕು? ಲಭ್ಯವಿರುವ ಸೇವೆಗಳು: ${serviceNames.slice(0, 4).join(", ")}.`,
  ambiguousService: (matches: string[]) =>
    `ನೀವು ${matches.join(" ಅಥವಾ ")} ಬಯಸುತ್ತೀರಾ? ದಯವಿಟ್ಟು ಒಂದನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.`,
  askDate: (serviceName: string) =>
    `ಸರಿ, ${serviceName}. ನಿಮಗೆ ಯಾವ ದಿನ ಮತ್ತು ಸಮಯ ಅನುಕೂಲವಾಗುತ್ತದೆ? (ಉದಾಹರಣೆಗೆ: ನಾಳೆ ಸಂಜೆ ಅಥವಾ ಶನಿವಾರ ಬೆಳಿಗ್ಗೆ.)`,
  offerSlots: (serviceName: string, slotLabels: string[], altNote?: string) =>
    `${altNote ? `${altNote} ` : ""}${serviceName} ಗಾಗಿ ಲಭ್ಯವಿರುವ ಸಮಯಗಳು:\n${slotLabels
      .map((s, i) => `${i + 1}. ${s}`)
      .join("\n")}\nಯಾವ ಸಮಯ ನಿಮಗೆ ಸೂಕ್ತವಾಗಿದೆ?`,
  noSlots: (serviceName: string) =>
    `${serviceName} ಗಾಗಿ ಆ ದಿನ ಯಾವುದೇ ಸಮಯ ಖಾಲಿ ಇಲ್ಲ. ಬೇರೆ ದಿನ ಪ್ರಯತ್ನಿಸೋಣವೇ ಅಥವಾ ನಮ್ಮ ಸಿಬ್ಬಂದಿಯೊಂದಿಗೆ ಮಾತನಾಡಲು ಇಚ್ಛಿಸುತ್ತೀರಾ?`,
  slotTaken: (slotLabels: string[]) =>
    `ಆ ಸಮಯ ಈಗಷ್ಟೇ ಬೇರೆಯವರು ಬುಕ್ ಮಾಡಿದ್ದಾರೆ. ಇವು ಹೊಸದಾಗಿ ಲಭ್ಯವಿರುವ ಸಮಯಗಳು:\n${slotLabels
      .map((s, i) => `${i + 1}. ${s}`)
      .join("\n")}`,
  askName: () => `ಬುಕಿಂಗ್‌ಗಾಗಿ ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರನ್ನು ತಿಳಿಸಬಹುದೇ?`,
  invalidName: () => `ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರನ್ನು (ಕನಿಷ್ಠ 2 ಅಕ್ಷರಗಳು) ನಮೂದಿಸಿ.`,
  askPhone: (name: string) =>
    `ಧನ್ಯವಾದಗಳು, ${name}. ದೃಢೀಕರಣ ಮತ್ತು ರಿಮೈಂಡರ್‌ಗಾಗಿ ನಿಮ್ಮ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನೀಡಿ.`,
  invalidPhone: () => `ದಯವಿಟ್ಟು ಸರಿಯಾದ 10 ಅಂಕಿಯ ಭಾರತೀಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.`,
  confirmBooking: (service: string, staff: string, when: string) =>
    `${when} ರಂದು ${staff} ಅವರೊಂದಿಗೆ ${service} ಬುಕ್ ಮಾಡಲಾಗುತ್ತಿದೆ. ದೃಢೀಕರಿಸಲೇ?`,
  bookedSuccess: (service: string, staff: string, when: string, orgName: string) =>
    `ದೃಢೀಕರಿಸಲಾಗಿದೆ! ${orgName} ನಲ್ಲಿ ${staff} ಅವರೊಂದಿಗೆ ನಿಮ್ಮ ${service} ${when} ಕ್ಕೆ ಬುಕ್ ಆಗಿದೆ. ಸಮಯಕ್ಕೆ ಮುಂಚೆ ರಿಮೈಂಡರ್ ಕಳುಹಿಸುತ್ತೇವೆ.`,
  confirmCancel: (service: string, when: string) =>
    `${when} ರಂದು ನಿಮ್ಮ ${service} ಬುಕಿಂಗ್ ಇದೆ. ಇದನ್ನು ರದ್ದು ಮಾಡಲೇ?`,
  cancelledSuccess: (service: string, when: string) =>
    `${when} ರ ನಿಮ್ಮ ${service} ಬುಕಿಂಗ್ ರದ್ದಾಗಿದೆ. ಮತ್ತೆ ಬುಕ್ ಮಾಡಲು ಯಾವಾಗ ಬೇಕಾದರೂ ಮೆಸೇಜ್ ಮಾಡಿ.`,
  rescheduleOffer: (service: string, currentWhen: string, slotLabels: string[]) =>
    `ನಿಮ್ಮ ${service} ಪ್ರಸ್ತುತ ${currentWhen} ಕ್ಕೆ ಇದೆ. ಯಾವ ಹೊಸ ಸಮಯ ಬೇಕು?\n${slotLabels
      .map((s, i) => `${i + 1}. ${s}`)
      .join("\n")}`,
  rescheduledSuccess: (service: string, staff: string, when: string) =>
    `ಬದಲಾವಣೆ ಆಗಿದೆ! ${staff} ಅವರೊಂದಿಗೆ ನಿಮ್ಮ ${service} ಈಗ ${when} ಕ್ಕೆ ನಿಗದಿಯಾಗಿದೆ.`,
  noUpcomingFound: () =>
    `ಆ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯಲ್ಲಿ ಮುಂಬರುವ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಕಂಡುಬಂದಿಲ್ಲ. ಬುಕಿಂಗ್ ಮಾಡಿದ 10 ಅಂಕಿಯ ಸಂಖ್ಯೆಯನ್ನು ಮತ್ತೊಮ್ಮೆ ತಿಳಿಸಿ.`,
  askPhoneForLookup: () =>
    `ಖಂಡಿತ ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನಿಮ್ಮ ಬುಕಿಂಗ್ ಹುಡುಕಲು 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನೀಡಿ.`,
  priceReply: (service: string, price: string, duration: number) =>
    `${service} ದರ ${price} ಮತ್ತು ಸುಮಾರು ${duration} ನಿಮಿಷ ತೆಗೆದುಕೊಳ್ಳುತ್ತದೆ. ಬುಕ್ ಮಾಡಲು ಇಚ್ಛಿಸುತ್ತೀರಾ?`,
  allPricesReply: (lines: string[]) =>
    `ನಮ್ಮ ಸೇವೆಗಳು ಮತ್ತು ದರಗಳು:\n${lines.join("\n")}\nಇವುಗಳಲ್ಲಿ ಯಾವುದನ್ನಾದರೂ ಬುಕ್ ಮಾಡಬೇಕೇ?`,
  hoursReply: (summary: string, holidayNote?: string) =>
    `ನಮ್ಮ ಕೆಲಸದ ಸಮಯ: ${summary}.${holidayNote ? ` ಸೂಚನೆ: ${holidayNote}` : ""} ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಬೇಕೇ?`,
  locationReply: (name: string, address: string, mapsUrl?: string | null) =>
    `${name} ವಿಳಾಸ: ${address}.${mapsUrl ? ` ಮ್ಯಾಪ್ ಲಿಂಕ್: ${mapsUrl}` : ""}`,
  handoffReply: (phone: string) =>
    `ನಮ್ಮ ತಂಡಕ್ಕೆ ಮಾಹಿತಿ ನೀಡಿದ್ದೇನೆ. ಸಿಬ್ಬಂದಿಯೊಬ್ಬರು ಶೀಘ್ರದಲ್ಲೇ ಉತ್ತರಿಸುತ್ತಾರೆ.${phone ? ` ನೀವು ${phone} ಗೆ ಕರೆ ಮಾಡಬಹುದು.` : ""}`,
  emergencyReply: (_customMsg: string) =>
    `ಇದು ತುರ್ತು ವೈದ್ಯಕೀಯ ಪರಿಸ್ಥಿತಿಯಂತೆ ಕಾಣುತ್ತಿದೆ. ದಯವಿಟ್ಟು ತಕ್ಷಣ 112 (ಅಥವಾ ಆಂಬ್ಯುಲೆನ್ಸ್‌ಗಾಗಿ 108) ಗೆ ಕರೆ ಮಾಡಿ. ನಮ್ಮ ಕ್ಲಿನಿಕ್ ತಂಡಕ್ಕೂ ತಕ್ಷಣ ತಿಳಿಸಿದ್ದೇನೆ.`,
  complaintReply: (phone: string) =>
    `ನಿಮಗಾದ ಅನಾನುಕೂಲಕ್ಕೆ ಕ್ಷಮಿಸಿ. ಇದನ್ನು ನಮ್ಮ ಮ್ಯಾನೇಜರ್ ಗಮನಕ್ಕೆ ತಂದಿದ್ದೇನೆ, ಅವರು ಶೀಘ್ರದಲ್ಲೇ ಸಂಪರ್ಕಿಸುತ್ತಾರೆ.${phone ? ` ಕರೆ: ${phone}` : ""}`,
  thanksReply: (orgName: string) =>
    `ಧನ್ಯವಾದಗಳು! ${orgName} ಸಂಪರ್ಕಿಸಿದ್ದಕ್ಕಾಗಿ ವಂದನೆಗಳು. ಶುಭ ದಿನ!`,
  clarifyUnknown: () =>
    `ನಿಮಗೆ ಸರಿಯಾಗಿ ಸಹಾಯ ಮಾಡಲು, ನೀವು ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಲು, ದರ ತಿಳಿಯಲು ಅಥವಾ ಸಮಯ ಕೇಳಲು ಬಯಸುತ್ತೀರಾ?`,
  confirmChips: ["ದೃಢೀಕರಿಸಿ", "ಸಮಯ ಬದಲಾಯಿಸಿ"],
  cancelChips: ["ಹೌದು, ರದ್ದು ಮಾಡಿ", "ಬುಕಿಂಗ್ ಉಳಿಸಿ"],
};
