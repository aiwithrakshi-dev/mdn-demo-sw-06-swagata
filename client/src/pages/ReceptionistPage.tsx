/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Loader2, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch } from "../lib/api";
import { ErrorState, PageHeader, TableSkeleton } from "../components/shared/Primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function ReceptionistPage() {
  const { activeOrg } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"console" | "settings" | "faqs">("console");

  // Settings state
  const [displayName, setDisplayName] = useState("");
  const [tone, setTone] = useState("warm");
  const [greetingEn, setGreetingEn] = useState("");
  const [greetingKn, setGreetingKn] = useState("");
  const [greetingHi, setGreetingHi] = useState("");
  const [autoBook, setAutoBook] = useState(true);
  const [saving, setSaving] = useState(false);

  // FAQ form
  const [faqQ, setFaqQ] = useState("");
  const [faqA, setFaqA] = useState("");
  const [faqLang, setFaqLang] = useState("en");

  // Test console
  const [testInput, setTestInput] = useState("");
  const [testMessages, setTestMessages] = useState<
    Array<{ role: "user" | "ai"; text: string; debug?: any }>
  >([]);
  const [testing, setTesting] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["receptionist", activeOrg?.id],
    queryFn: async () => {
      const [settingsRes, faqsRes] = await Promise.all([
        apiFetch<{ data: any }>("/api/v1/receptionist/settings"),
        apiFetch<{ data: any[] }>("/api/v1/receptionist/faqs"),
      ]);
      return { settings: settingsRes.data, faqs: faqsRes.data };
    },
    enabled: Boolean(activeOrg),
  });

  useEffect(() => {
    if (data?.settings) {
      setDisplayName(data.settings.displayName || "");
      setTone(data.settings.tone || "warm");
      setGreetingEn(data.settings.greetingEn || "");
      setGreetingKn(data.settings.greetingKn || "");
      setGreetingHi(data.settings.greetingHi || "");
      setAutoBook(Boolean(data.settings.autoBookEnabled));
    }
  }, [data?.settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/receptionist/settings", {
        method: "PATCH",
        json: { displayName, tone, greetingEn, greetingKn, greetingHi, autoBookEnabled: autoBook },
      });
      toast.success("AI receptionist settings saved.");
      await qc.invalidateQueries({ queryKey: ["receptionist"] });
    } catch {
      toast.error("Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faqQ.trim() || !faqA.trim()) return;
    try {
      await apiFetch("/api/v1/receptionist/faqs", {
        method: "POST",
        json: { question: faqQ, answer: faqA, language: faqLang },
      });
      toast.success("FAQ added.");
      setFaqQ("");
      setFaqA("");
      await qc.invalidateQueries({ queryKey: ["receptionist"] });
    } catch {
      toast.error("Could not add FAQ.");
    }
  };

  const handleDeleteFaq = async (id: string) => {
    await apiFetch(`/api/v1/receptionist/faqs/${id}`, { method: "DELETE" });
    toast.success("FAQ removed.");
    await qc.invalidateQueries({ queryKey: ["receptionist"] });
  };

  const runTest = async (msg: string) => {
    if (!msg.trim()) return;
    setTestMessages((prev) => [...prev, { role: "user", text: msg }]);
    setTestInput("");
    setTesting(true);
    try {
      const res = await apiFetch<{
        reply: string;
        debug: { language: string; intent: string; confidence: number; action: string };
      }>("/api/v1/receptionist/test", {
        method: "POST",
        json: { message: msg },
      });
      setTestMessages((prev) => [...prev, { role: "ai", text: res.reply, debug: res.debug }]);
    } catch {
      toast.error("Test failed.");
    } finally {
      setTesting(false);
    }
  };

  const lastDebug = [...testMessages].reverse().find((m) => m.debug)?.debug;

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <PageHeader
        title="AI receptionist"
        description="Configure multilingual greetings, FAQs, and test how your front desk responds in English, Kannada, and Hindi."
      />

      <div className="flex gap-2 border-b border-[var(--border)] pb-2">
        {[
          { id: "console", label: "Test console" },
          { id: "settings", label: "Persona & greetings" },
          { id: "faqs", label: `FAQs (${data?.faqs.length ?? 0})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`px-3.5 py-1.5 rounded-[8px] text-sm font-medium ${
              tab === t.id
                ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                : "text-[var(--ink-2)] hover:bg-[var(--surface-2)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : tab === "console" ? (
        <div className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] flex flex-col h-[500px]">
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
              <span className="text-sm font-semibold flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-[var(--primary)]" /> Live sandbox (no real bookings created)
              </span>
              <Button size="sm" variant="ghost" onClick={() => setTestMessages([])}>
                Clear
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[var(--bg)]">
              {!testMessages.length && (
                <div className="space-y-2 py-4">
                  <p className="text-xs text-[var(--ink-2)]">Try a sample prompt:</p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      "What are your opening hours?",
                      "I want to book an appointment tomorrow at 5 pm",
                      "ನಾಳೆ ಬೆಳಿಗ್ಗೆ slot ಇದೆಯಾ?",
                      "कल शाम को appointment चाहिए",
                      "I want to speak to a human manager",
                    ].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void runTest(s)}
                        className="px-3 py-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-xs hover:bg-[var(--surface-2)]"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {testMessages.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-[12px] text-sm whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                        : "bg-[var(--surface)] border border-[var(--border)]"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runTest(testInput);
              }}
              className="p-3 border-t border-[var(--border)] flex gap-2"
            >
              <Input
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                placeholder="Type in English, ಕನ್ನಡ, or हिंदी..."
              />
              <Button type="submit" disabled={testing || !testInput.trim()}>
                {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </form>
          </div>

          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
            <h3 className="text-sm font-semibold">Decision inspector</h3>
            {lastDebug ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-[var(--border)]">
                  <span className="text-[var(--ink-2)]">Detected language</span>
                  <span className="font-semibold uppercase">{lastDebug.language}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[var(--border)]">
                  <span className="text-[var(--ink-2)]">Intent</span>
                  <span className="font-semibold">{lastDebug.intent}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[var(--border)]">
                  <span className="text-[var(--ink-2)]">Confidence</span>
                  <span className="font-semibold tabular-nums">
                    {Math.round((lastDebug.confidence || 0) * 100)}%
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-[var(--ink-2)]">Action</span>
                  <span className="font-semibold">{lastDebug.action}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-2)]">
                Send a test message to inspect language detection, intent classification, and slot
                availability logic.
              </p>
            )}
          </div>
        </div>
      ) : tab === "settings" ? (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 max-w-2xl"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Display name</Label>
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Tone</Label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              >
                <option value="warm">Warm &amp; friendly</option>
                <option value="formal">Formal &amp; concise</option>
                <option value="casual">Casual &amp; energetic</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Greeting (English)</Label>
            <Textarea rows={2} value={greetingEn} onChange={(e) => setGreetingEn(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Greeting (ಕನ್ನಡ)</Label>
            <Textarea rows={2} value={greetingKn} onChange={(e) => setGreetingKn(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Greeting (हिंदी)</Label>
            <Textarea rows={2} value={greetingHi} onChange={(e) => setGreetingHi(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoBook}
              onChange={(e) => setAutoBook(e.target.checked)}
            />
            Allow AI to book appointments directly into free calendar slots
          </label>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
            Save changes
          </Button>
        </form>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleAddFaq}
            className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 h-fit"
          >
            <h3 className="text-sm font-semibold">Add FAQ</h3>
            <div className="space-y-1">
              <Label className="text-xs">Language</Label>
              <select
                value={faqLang}
                onChange={(e) => setFaqLang(e.target.value)}
                className="w-full h-9 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm"
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ</option>
                <option value="hi">हिंदी</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Customer question</Label>
              <Input value={faqQ} onChange={(e) => setFaqQ(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Answer</Label>
              <Textarea rows={3} value={faqA} onChange={(e) => setFaqA(e.target.value)} required />
            </div>
            <Button type="submit" size="sm" className="w-full">
              <Plus className="w-4 h-4 mr-1" /> Add FAQ
            </Button>
          </form>

          <div className="lg:col-span-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {(data?.faqs || []).map((f) => (
              <div key={f.id} className="p-4 flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] uppercase font-semibold text-[var(--primary)]">
                    {f.language}
                  </span>
                  <div className="font-medium text-sm mt-0.5">{f.question}</div>
                  <div className="text-xs text-[var(--ink-2)] mt-1">{f.answer}</div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-[var(--danger)]"
                  onClick={() => void handleDeleteFaq(f.id)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
