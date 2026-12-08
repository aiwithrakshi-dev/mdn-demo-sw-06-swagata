/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { APP_NAME, formatINR } from "../../../shared/constants";
import { BrandMark } from "../components/layout/AppShell";
import { apiFetch } from "../lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function PublicChatPage() {
  const { orgSlug } = useParams();
  const [lang, setLang] = useState<"en" | "kn" | "hi">("en");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [visitorToken, setVisitorToken] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<Array<{ from: "ai" | "user"; text: string; booked?: boolean }>>([]);
  const endRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["public-chat", orgSlug],
    queryFn: () =>
      apiFetch<{
        org: { name: string; city: string; type: string; phone: string };
        receptionist: {
          displayName: string;
          greetingEn: string;
          greetingKn: string;
          greetingHi: string;
        };
        services: Array<{ id: string; name: string; durationMinutes: number; priceInr: number }>;
      }>(`/api/v1/public/orgs/${orgSlug}`),
    enabled: Boolean(orgSlug),
    retry: false,
  });

  useEffect(() => {
    if (data?.receptionist && messages.length === 0) {
      const g =
        lang === "kn"
          ? data.receptionist.greetingKn
          : lang === "hi"
            ? data.receptionist.greetingHi
            : data.receptionist.greetingEn;
      setMessages([{ from: "ai", text: g }]);
    }
  }, [data, lang, messages.length]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || !orgSlug) return;
    setMessages((prev) => [...prev, { from: "user", text }]);
    setInput("");
    setSending(true);
    try {
      let convId = conversationId;
      let vToken = visitorToken;
      if (!convId) {
        const created = await apiFetch<{ conversationId: string; visitorToken: string }>(
          `/api/v1/public/orgs/${orgSlug}/conversations`,
          { method: "POST", json: { channel: "web_chat", language: lang } }
        );
        convId = created.conversationId;
        vToken = created.visitorToken;
        setConversationId(convId);
        setVisitorToken(vToken);
      }

      const res = await apiFetch<{ reply?: string; aiMessage?: { body: string }; appointmentId?: string }>(
        `/api/v1/public/conversations/${convId}/messages`,
        {
          method: "POST",
          headers: vToken ? { "X-Visitor-Token": vToken } : undefined,
          json: { body: text, language: lang },
        }
      );
      const replyText = res.aiMessage?.body || res.reply || "Thanks for your message!";
      setMessages((prev) => [
        ...prev,
        { from: "ai", text: replyText, booked: Boolean(res.appointmentId) },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { from: "ai", text: "Sorry, something went wrong. Please try again." },
      ]);
    } finally {
      setSending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-sm text-[var(--ink-2)]">
        Opening front desk...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg)] p-6 text-center">
        <h1 className="text-xl font-semibold">Front desk not found</h1>
        <p className="text-sm text-[var(--ink-2)] mt-1">
          Check the link or visit {APP_NAME} to create your own AI front desk.
        </p>
        <Link to="/" className="mt-4 text-sm text-[var(--primary)] underline">
          Back to {APP_NAME}
        </Link>
      </div>
    );
  }

  const quickPrompts =
    lang === "kn"
      ? ["ನಾಳೆ ಸಂಜೆ slot ಇದೆಯಾ?", "ಸೇವೆಗಳ ದರ ಎಷ್ಟು?", "Opening hours ಏನು?"]
      : lang === "hi"
        ? ["कल शाम 5 बजे appointment चाहिए", "सर्विस की कीमत क्या है?", "खुलने का समय क्या है?"]
        : ["Book an appointment tomorrow at 5 pm", "What services do you offer?", "What are your hours?"];

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col items-center justify-center p-0 sm:p-6">
      <div className="w-full max-w-2xl h-screen sm:h-[86vh] sm:rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-float flex flex-col overflow-hidden">
        <header className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2 bg-[var(--surface)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark />
            <div className="min-w-0">
              <h1 className="font-semibold text-sm truncate">{data.org.name}</h1>
              <div className="text-xs text-[var(--ink-2)] truncate">
                {data.receptionist.displayName} · Online 24/7
              </div>
            </div>
          </div>

          <div className="inline-flex rounded-[8px] border border-[var(--border)] p-0.5 bg-[var(--surface-2)]">
            {[
              { id: "en", label: "EN" },
              { id: "kn", label: "ಕನ್ನಡ" },
              { id: "hi", label: "हिंदी" },
            ].map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  setLang(l.id as any);
                  const g =
                    l.id === "kn"
                      ? data.receptionist.greetingKn
                      : l.id === "hi"
                        ? data.receptionist.greetingHi
                        : data.receptionist.greetingEn;
                  setMessages((prev) => [...prev, { from: "ai", text: g }]);
                }}
                className={`px-2 py-1 rounded-[6px] text-xs font-medium ${
                  lang === l.id ? "bg-[var(--surface)] text-[var(--ink)]" : "text-[var(--ink-2)]"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[var(--bg)]">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] px-3.5 py-2.5 rounded-[12px] text-sm whitespace-pre-wrap ${
                  m.from === "user"
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "bg-[var(--surface)] border border-[var(--border)]"
                }`}
              >
                {m.booked && (
                  <div className="flex items-center gap-1 text-xs font-semibold text-[var(--success)] mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed on calendar
                  </div>
                )}
                {m.text}
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <div className="px-4 py-2 border-t border-[var(--border)] bg-[var(--surface)] flex gap-1.5 overflow-x-auto">
          {quickPrompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void sendMessage(p)}
              className="px-2.5 py-1 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] text-xs whitespace-nowrap hover:bg-[var(--border)]/60"
            >
              {p}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="p-3 border-t border-[var(--border)] bg-[var(--surface)] flex gap-2"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message in English, ಕನ್ನಡ, or हिंदी..."
            className="flex-1 text-base sm:text-sm"
          />
          <Button type="submit" disabled={sending || !input.trim()}>
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </form>

        <div className="px-4 py-1.5 text-[11px] text-[var(--ink-2)] bg-[var(--surface-2)]/50 flex justify-between">
          <span>
            Popular:{" "}
            {data.services
              .slice(0, 2)
              .map((s) => `${s.name} (${formatINR(s.priceInr)})`)
              .join(" · ")}
          </span>
          <span>Powered by {APP_NAME}</span>
        </div>
      </div>
    </div>
  );
}
