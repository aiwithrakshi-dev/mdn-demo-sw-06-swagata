/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
export const hiTemplates = {
  greeting: (displayName: string, orgName: string) =>
    `नमस्ते! मैं ${orgName} से ${displayName} हूँ। आज मैं आपकी क्या मदद कर सकती हूँ?`,
  quickRepliesHome: ["अपॉइंटमेंट बुक करें", "सेवाओं के दाम", "खुलने का समय", "स्टाफ से बात करें"],
  askService: (serviceNames: string[]) =>
    `आप कौन सी सेवा बुक करना चाहते हैं? लोकप्रिय विकल्प: ${serviceNames.slice(0, 4).join(", ")}।`,
  ambiguousService: (matches: string[]) =>
    `क्या आपका मतलब ${matches.join(" या ")} है? कृपया एक चुनें।`,
  askDate: (serviceName: string) =>
    `बढ़िया, ${serviceName}। आपको कौन सा दिन और समय सही रहेगा? (जैसे: कल शाम या शनिवार सुबह।)`,
  offerSlots: (serviceName: string, slotLabels: string[], altNote?: string) =>
    `${altNote ? `${altNote} ` : ""}${serviceName} के लिए उपलब्ध समय:\n${slotLabels
      .map((s, i) => `${i + 1}. ${s}`)
      .join("\n")}\nआपके लिए कौन सा समय ठीक रहेगा?`,
  noSlots: (serviceName: string) =>
    `${serviceName} के लिए उस समय कोई स्लॉट खाली नहीं है। क्या आप किसी दूसरे दिन देखना चाहेंगे या हमारे स्टाफ से बात करना चाहेंगे?`,
  slotTaken: (slotLabels: string[]) =>
    `वह समय अभी किसी और ने बुक कर लिया। यहाँ तीन नए विकल्प हैं:\n${slotLabels
      .map((s, i) => `${i + 1}. ${s}`)
      .join("\n")}`,
  askName: () => `बुकिंग के लिए कृपया अपना पूरा नाम बताएँ।`,
  invalidName: () => `कृपया अपना सही पूरा नाम (कम से कम 2 अक्षर) लिखें।`,
  askPhone: (name: string) =>
    `धन्यवाद, ${name}। कन्फर्मेशन और रिमाइंडर के लिए अपना 10 अंकों का मोबाइल नंबर बताएँ।`,
  invalidPhone: () => `यह सही भारतीय मोबाइल नंबर नहीं लग रहा है। कृपया 10 अंकों का नंबर लिखें।`,
  confirmBooking: (service: string, staff: string, when: string) =>
    `${when} को ${staff} के साथ ${service} बुक किया जा रहा है। क्या मैं कन्फर्म कर दूँ?`,
  bookedSuccess: (service: string, staff: string, when: string, orgName: string) =>
    `कन्फर्म हो गया! ${orgName} में ${staff} के साथ आपका ${service} ${when} के लिए बुक है। समय से पहले हम रिमाइंडर भेज देंगे।`,
  confirmCancel: (service: string, when: string) =>
    `आपका ${service} ${when} को बुक है। क्या मैं इसे कैंसिल कर दूँ?`,
  cancelledSuccess: (service: string, when: string) =>
    `${when} का आपका ${service} कैंसिल कर दिया गया है। जब भी दोबारा बुक करना हो, मैसेज करें।`,
  rescheduleOffer: (service: string, currentWhen: string, slotLabels: string[]) =>
    `आपका ${service} अभी ${currentWhen} को है। आप कौन सा नया समय चुनना चाहेंगे?\n${slotLabels
      .map((s, i) => `${i + 1}. ${s}`)
      .join("\n")}`,
  rescheduledSuccess: (service: string, staff: string, when: string) =>
    `हो गया! ${staff} के साथ आपका ${service} अब ${when} को शिफ्ट कर दिया गया है।`,
  noUpcomingFound: () =>
    `इस मोबाइल नंबर पर कोई आने वाला अपॉइंटमेंट नहीं मिला। कृपया बुकिंग वाला 10 अंकों का नंबर बताएँ।`,
  askPhoneForLookup: () =>
    `बिल्कुल, मैं मदद करती हूँ। अपना अपॉइंटमेंट देखने के लिए 10 अंकों का मोबाइल नंबर बताएँ।`,
  priceReply: (service: string, price: string, duration: number) =>
    `${service} का शुल्क ${price} है और इसमें लगभग ${duration} मिनट लगते हैं। क्या आप स्लॉट बुक करना चाहेंगे?`,
  allPricesReply: (lines: string[]) =>
    `हमारी सेवाएँ और शुल्क:\n${lines.join("\n")}\nक्या आप इनमें से कोई बुक करना चाहेंगे?`,
  hoursReply: (summary: string, holidayNote?: string) =>
    `हमारे खुलने का समय: ${summary}।${holidayNote ? ` नोट: ${holidayNote}` : ""} क्या आप अपॉइंटमेंट बुक करना चाहेंगे?`,
  locationReply: (name: string, address: string, mapsUrl?: string | null) =>
    `${name} का पता: ${address}।${mapsUrl ? ` लोकेशन: ${mapsUrl}` : ""}`,
  handoffReply: (phone: string) =>
    `मैंने हमारी टीम को सूचित कर दिया है। एक स्टाफ सदस्य जल्द ही यहीं जवाब देंगे।${phone ? ` आप ${phone} पर कॉल भी कर सकते हैं।` : ""}`,
  emergencyReply: (_customMsg: string) =>
    `यह एक गंभीर मेडिकल इमरजेंसी लग रही है। कृपया तुरंत 112 (या एम्बुलेंस के लिए 108) पर कॉल करें। मैंने हमारी क्लिनिक टीम को भी हाई प्रायोरिटी पर अलर्ट कर दिया है।`,
  complaintReply: (phone: string) =>
    `आपके खराब अनुभव के लिए हमें खेद है। मैंने यह हमारे मैनेजर को तुरंत भेज दिया है ताकि वे आपसे बात कर सकें।${phone ? ` कॉल करें: ${phone}` : ""}`,
  thanksReply: (orgName: string) =>
    `आपका बहुत स्वागत है! ${orgName} से जुड़ने के लिए धन्यवाद। आपका दिन शुभ हो!`,
  clarifyUnknown: () =>
    `मैं आपकी सही मदद करना चाहती हूँ। क्या आप अपॉइंटमेंट बुक करना, दाम जानना या खुलने का समय पूछना चाहते हैं?`,
  confirmChips: ["कन्फर्म करें", "समय बदलें"],
  cancelChips: ["हाँ, कैंसिल करें", "बुकिंग रखें"],
};
