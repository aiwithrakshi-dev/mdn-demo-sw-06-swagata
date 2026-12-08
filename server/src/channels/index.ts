/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";

export interface OutboundMessage {
  orgId: string | null;
  channel: "whatsapp" | "sms" | "email" | "web_chat";
  to: string;
  subject?: string;
  body: string;
  relatedType?: string;
  relatedId?: string;
  messageId?: string;
}

export interface ChannelAdapter {
  readonly channel: OutboundMessage["channel"];
  send(message: OutboundMessage): Promise<{ outboxId: string }>;
}

function scheduleSimulatedTicks(messageId?: string) {
  if (!messageId || process.env.NODE_ENV === "test") return;
  setTimeout(async () => {
    try {
      const db = getDb();
      await db
        .update(schema.messages)
        .set({ deliveryStatus: "delivered" })
        .where(eq(schema.messages.id, messageId));
    } catch {
      // ignore background tick errors
    }
  }, 800);

  setTimeout(async () => {
    try {
      const db = getDb();
      await db
        .update(schema.messages)
        .set({ deliveryStatus: "read" })
        .where(eq(schema.messages.id, messageId));
    } catch {
      // ignore background tick errors
    }
  }, 2400);
}

class SimulatedAdapter implements ChannelAdapter {
  constructor(public readonly channel: OutboundMessage["channel"]) {}

  async send(message: OutboundMessage): Promise<{ outboxId: string }> {
    const db = getDb();
    const outboxId = crypto.randomUUID();
    await db.insert(schema.outboxMessages).values({
      id: outboxId,
      orgId: message.orgId,
      channel: this.channel,
      to: message.to,
      subject: message.subject ?? null,
      body: message.body,
      relatedType: message.relatedType ?? null,
      relatedId: message.relatedId ?? null,
    });
    scheduleSimulatedTicks(message.messageId);
    return { outboxId };
  }
}

export const SimulatedWhatsApp: ChannelAdapter = new SimulatedAdapter("whatsapp");
export const SimulatedSms: ChannelAdapter = new SimulatedAdapter("sms");
export const SimulatedEmail: ChannelAdapter = new SimulatedAdapter("email");
export const WebChatAdapter: ChannelAdapter = new SimulatedAdapter("web_chat");

export function getChannelAdapter(channel: OutboundMessage["channel"]): ChannelAdapter {
  switch (channel) {
    case "whatsapp":
      return SimulatedWhatsApp;
    case "sms":
      return SimulatedSms;
    case "email":
      return SimulatedEmail;
    case "web_chat":
    default:
      return WebChatAdapter;
  }
}
