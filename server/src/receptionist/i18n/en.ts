/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
export const enTemplates = {
  greeting: (displayName: string, orgName: string) =>
    `Hello! I'm ${displayName} from ${orgName}. How can I help you today?`,
  quickRepliesHome: ["Book appointment", "Service prices", "Opening hours", "Talk to staff"],
  askService: (serviceNames: string[]) =>
    `Which service would you like to book? Popular options: ${serviceNames.slice(0, 4).join(", ")}.`,
  ambiguousService: (matches: string[]) =>
    `Did you mean ${matches.join(" or ")}? Please pick one.`,
  askDate: (serviceName: string) =>
    `Great, ${serviceName}. Which day and time of day works best for you? (For example, tomorrow evening or Saturday morning.)`,
  offerSlots: (serviceName: string, slotLabels: string[], altNote?: string) =>
    `${altNote ? `${altNote} ` : ""}Here are the available slots for ${serviceName}:\n${slotLabels
      .map((s, i) => `${i + 1}. ${s}`)
      .join("\n")}\nWhich one works best for you?`,
  noSlots: (serviceName: string) =>
    `I couldn't find an open slot for ${serviceName} in that range. Would you like to try another day, or speak with our front desk?`,
  slotTaken: (slotLabels: string[]) =>
    `That time was just booked by someone else. Here are three fresh options:\n${slotLabels
      .map((s, i) => `${i + 1}. ${s}`)
      .join("\n")}`,
  askName: () => `May I have your full name for the booking?`,
  invalidName: () => `Please share your full name (at least 2 letters) so I can confirm your booking.`,
  askPhone: (name: string) =>
    `Thanks, ${name}. What is your 10-digit mobile number for the confirmation and reminders?`,
  invalidPhone: () => `That doesn't look like a valid Indian mobile number. Please enter a 10-digit number.`,
  confirmBooking: (service: string, staff: string, when: string) =>
    `Booking ${service} with ${staff} on ${when}. Shall I confirm?`,
  bookedSuccess: (service: string, staff: string, when: string, orgName: string) =>
    `Confirmed! Your ${service} with ${staff} at ${orgName} is booked for ${when}. We'll send you a reminder ahead of time.`,
  confirmCancel: (service: string, when: string) =>
    `I found your ${service} on ${when}. Would you like me to cancel it?`,
  cancelledSuccess: (service: string, when: string) =>
    `Your ${service} on ${when} has been cancelled. Let me know whenever you'd like to rebook.`,
  rescheduleOffer: (service: string, currentWhen: string, slotLabels: string[]) =>
    `I found your ${service} currently on ${currentWhen}. Which new time would you prefer?\n${slotLabels
      .map((s, i) => `${i + 1}. ${s}`)
      .join("\n")}`,
  rescheduledSuccess: (service: string, staff: string, when: string) =>
    `All set! Your ${service} with ${staff} has been moved to ${when}.`,
  noUpcomingFound: () =>
    `I couldn't find an upcoming appointment under that phone number. Could you share the 10-digit phone number used for booking?`,
  askPhoneForLookup: () =>
    `Sure, I can help with that. Please share your 10-digit mobile number so I can look up your upcoming appointment.`,
  priceReply: (service: string, price: string, duration: number) =>
    `${service} is ${price} and takes about ${duration} minutes. Would you like to book a slot?`,
  allPricesReply: (lines: string[]) =>
    `Here are our services and prices:\n${lines.join("\n")}\nWould you like to book any of these?`,
  hoursReply: (summary: string, holidayNote?: string) =>
    `Our opening hours: ${summary}.${holidayNote ? ` Note: ${holidayNote}` : ""} Would you like to book a visit?`,
  locationReply: (name: string, address: string, mapsUrl?: string | null) =>
    `${name} is located at ${address}.${mapsUrl ? ` Directions: ${mapsUrl}` : ""}`,
  handoffReply: (phone: string) =>
    `I've notified our team and a staff member will reply to you here shortly.${phone ? ` You can also reach us at ${phone}.` : ""}`,
  emergencyReply: (customMsg: string) =>
    customMsg ||
    `This sounds like an urgent medical emergency. Please call 112 (or 108 for an ambulance) immediately. I have also alerted our clinic team with high priority.`,
  complaintReply: (phone: string) =>
    `I'm really sorry to hear about your experience. I've flagged this for our manager right away so someone from our team can reach out personally.${phone ? ` You can also call us at ${phone}.` : ""}`,
  thanksReply: (orgName: string) =>
    `You're very welcome! Thank you for contacting ${orgName}. Have a great day!`,
  clarifyUnknown: () =>
    `I want to make sure I help you properly. Are you looking to book an appointment, check prices, or know our timings?`,
  confirmChips: ["Confirm", "Change time"],
  cancelChips: ["Yes, cancel", "Keep booking"],
};
