<!-- Design and developed by "https://www.mydesignnexus.in/" | Watermark: "mydesignnexus" -->
# Channel Adapters

All outbound WhatsApp, SMS, Email, and Web Chat messages pass through the `ChannelAdapter` interface in `server/src/channels/index.ts`.

## Current Implementation (Zero API Keys)
- `SimulatedWhatsApp`, `SimulatedSms`, `SimulatedEmail`, and `WebChatAdapter` persist every outbound message to `outbox_messages` so administrators can inspect them in `/admin/system` and staff see delivery ticks (`sent` → `delivered` → `read`) update realistically in the inbox and public chat.

## Plugging in Real Providers Later
To connect a live provider without changing business logic:

1. **WhatsApp (Meta Cloud API / Gupshup / Interakt):** Implement `ChannelAdapter` (`channel: "whatsapp"`), POST `message.body` to the provider's messages endpoint using an environment variable API key, and wire the provider's delivery-receipt webhook to update `messages.delivery_status`.
2. **SMS (MSG91 / Exotel / Twilio):** Implement `ChannelAdapter` (`channel: "sms"`), pass DLT-registered template IDs alongside rendered variables, and return the provider message ID.
3. **Email (Resend / Postmark / SES):** Implement `ChannelAdapter` (`channel: "email"`), send `message.subject` and `message.body` to `message.to`, and keep `outbox_messages` as an audit trail.
4. **Voice (Exotel / Twilio Voice / Plivo):** Stream speech-to-text transcripts into `ReceptionistBrain.respond()` in `server/src/receptionist/` and speak `BrainResult.reply` via TTS.
