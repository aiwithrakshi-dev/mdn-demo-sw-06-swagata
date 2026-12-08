/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  Calendar,
  Check,
  Clock,
  Dumbbell,
  MessageSquare,
  Phone,
  Play,
  Scissors,
  Stethoscope,
} from "lucide-react";
import { APP_NAME } from "../../../shared/constants";
import { BrandMark } from "../components/layout/AppShell";
import { Button } from "@/components/ui/button";

export function LandingPage() {
  const [previewLang, setPreviewLang] = useState<"en" | "kn" | "hi">("en");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeChapter, setActiveChapter] = useState("ch1");

  const demoChapters = [
    { id: "ch1", label: "01 · Multilingual AI Chat", timeLabel: "0:00", startSec: 0 },
    { id: "ch2", label: "02 · Live Dashboard", timeLabel: "0:16", startSec: 16.0 },
    { id: "ch3", label: "03 · Conflict-Free Calendar", timeLabel: "0:32", startSec: 31.7 },
    { id: "ch4", label: "04 · Unified Inbox", timeLabel: "0:45", startSec: 45.1 },
    { id: "ch5", label: "05 · AI Receptionist", timeLabel: "1:01", startSec: 61.2 },
    { id: "ch6", label: "06 · AI Call Transcripts", timeLabel: "1:17", startSec: 76.6 },
    { id: "ch7", label: "07 · Reminders & Services", timeLabel: "1:29", startSec: 88.5 },
    { id: "ch8", label: "08 · Analytics & Contact", timeLabel: "1:42", startSec: 101.5 },
  ];

  function jumpToChapter(chapter: (typeof demoChapters)[number]) {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = chapter.startSec;
    setActiveChapter(chapter.id);
    void el.play();
  }

  function handleTimeUpdate() {
    const el = videoRef.current;
    if (!el) return;
    const t = el.currentTime;
    let current = demoChapters[0].id;
    for (const ch of demoChapters) {
      if (t >= ch.startSec - 0.15) current = ch.id;
    }
    setActiveChapter(current);
  }

  const previewCopy = {
    en: {
      q: "Hi, do you have a dental cleaning slot tomorrow evening around 5 pm?",
      a: "Yes! Dr. Meghana Gowda has 4:30 pm, 5:15 pm, and 6:00 pm open tomorrow. Shall I book 5:15 pm for you?",
      confirm: "Booked · Scaling & polishing · Tomorrow 5:15 pm · 24h reminder scheduled",
    },
    kn: {
      q: "ನಮಸ್ಕಾರ, ನಾಳೆ ಸಂಜೆ 5 ಗಂಟೆಗೆ dental cleaning slot ಇದೆಯಾ?",
      a: "ನಮಸ್ಕಾರ! Dr. Meghana Gowda ಅವರ ಬಳಿ ನಾಳೆ 4:30 pm, 5:15 pm ಮತ್ತು 6:00 pm ಖಾಲಿ ಇದೆ. 5:15 pm confirm ಮಾಡಲಾ?",
      confirm: "Booked · Scaling & polishing · ನಾಳೆ 5:15 pm · 24h reminder scheduled",
    },
    hi: {
      q: "नमस्ते, क्या कल शाम 5 बजे dental cleaning का slot मिलेगा?",
      a: "नमस्ते! Dr. Meghana Gowda के पास कल 4:30 pm, 5:15 pm और 6:00 pm खाली हैं। क्या 5:15 pm बुक कर दूँ?",
      confirm: "Booked · Scaling & polishing · कल 5:15 pm · 24h reminder scheduled",
    },
  }[previewLang];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-[var(--bg)]/95 backdrop-blur border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark />
            <span className="font-semibold text-base tracking-tight">{APP_NAME}</span>
          </Link>
          <div className="flex items-center gap-3">
            <a
              href="https://wa.me/918861241984"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 text-sm text-[var(--primary)] font-medium hover:underline"
            >
              <Phone className="w-3.5 h-3.5" /> WhatsApp +91 8861 241984
            </a>
            <Link to="/chat/kaveri-dental" className="hidden sm:inline text-sm text-[var(--ink-2)] hover:text-[var(--ink)]">
              Try live chat
            </Link>
            <Link to="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link to="/signup">
              <Button size="sm">Start free</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-5 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--primary)]">
            Built for Indian clinics, salons &amp; gyms
          </div>
          <h1 className="text-4xl lg:text-5xl font-bold tracking-tight leading-[1.12]">
            Your front desk, answering every message, day and night.
          </h1>
          <p className="text-base text-[var(--ink-2)] max-w-xl leading-relaxed">
            {APP_NAME} answers customer chats and phone calls in English, ಕನ್ನಡ, and हिंदी, books
            real conflict-free calendar slots, sends automated reminders, and hands tricky cases
            straight to your staff.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/signup">
              <Button size="lg" className="gap-1.5">
                Create free workspace <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link to="/login">
              <Button size="lg" variant="outline">
                Explore live demo
              </Button>
            </Link>
          </div>
        </div>

        {/* Interactive Multilingual Preview */}
        <div className="lg:col-span-6">
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-float overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Kaveri Dental Studio</div>
                <div className="text-xs text-[var(--ink-2)]">Asha · AI Receptionist</div>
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
                    onClick={() => setPreviewLang(l.id as any)}
                    className={`px-2.5 py-1 rounded-[6px] text-xs font-medium ${
                      previewLang === l.id
                        ? "bg-[var(--surface)] text-[var(--ink)]"
                        : "text-[var(--ink-2)]"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-5 space-y-3 text-sm bg-[var(--bg)]">
              <div className="flex justify-end">
                <div className="bg-[var(--primary)] text-[var(--primary-fg)] px-3.5 py-2.5 rounded-[12px] max-w-[85%]">
                  {previewCopy.q}
                </div>
              </div>
              <div className="flex justify-start">
                <div className="bg-[var(--surface)] border border-[var(--border)] px-3.5 py-2.5 rounded-[12px] max-w-[85%]">
                  {previewCopy.a}
                </div>
              </div>
              <div className="rounded-[8px] border border-[var(--success)]/30 bg-[var(--success)]/8 px-3.5 py-2.5 text-xs font-medium text-[var(--success)]">
                {previewCopy.confirm}
              </div>
            </div>
            <div className="px-4 py-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
              <span className="text-[var(--ink-2)]">Try booking a real slot in our demo clinic</span>
              <Link to="/chat/kaveri-dental" className="text-[var(--primary)] font-medium hover:underline">
                Open live chat →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Product Walkthrough Video */}
      <section
        id="product-walkthrough"
        className="max-w-6xl mx-auto px-5 py-14 border-t border-[var(--border)]"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--primary)]">
              <Play className="w-3 h-3 fill-current" /> Complete product walkthrough · 2 min 00 sec
            </div>
            <h2 className="text-2xl lg:text-3xl font-semibold tracking-tight">
              See {APP_NAME} in action
            </h2>
            <p className="text-sm text-[var(--ink-2)] leading-relaxed">
              A live screen recording of the full front-desk workflow — multilingual customer chat,
              today&apos;s schedule, conflict-free calendar, unified inbox with human takeover, AI
              decision inspector, and analytics.
            </p>
          </div>
          <Link to="/login" className="shrink-0">
            <Button variant="outline" size="sm" className="gap-1.5">
              Try it yourself <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-float overflow-hidden">
          {/* Browser chrome bar */}
          <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-strong)]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-strong)]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-strong)]" />
            </div>
            <div className="text-xs font-mono text-[var(--ink-2)] truncate">
              swagata-desk.app/app · Kaveri Dental Studio
            </div>
            <div className="text-xs text-[var(--ink-3)] hidden sm:block">1280×720 HD</div>
          </div>

          {/* Video Player */}
          <div className="relative aspect-video bg-[#13201B]">
            <video
              ref={videoRef}
              src="/demo/swagata-product-demo.mp4"
              poster="/demo/swagata-demo-poster.png"
              controls
              playsInline
              preload="metadata"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onTimeUpdate={handleTimeUpdate}
              className="w-full h-full object-contain"
            >
              Your browser does not support HTML5 video playback.
            </video>

            {!isPlaying && (
              <button
                type="button"
                onClick={() => void videoRef.current?.play()}
                aria-label="Play Swagata Desk product walkthrough video"
                className="group absolute inset-0 flex items-center justify-center bg-[#13201B]/25 hover:bg-[#13201B]/35 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 px-5 py-3 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] font-medium text-sm shadow-float group-hover:scale-[1.03] transition-transform">
                  <Play className="w-4 h-4 fill-current" />
                  Watch 2-minute walkthrough
                </span>
              </button>
            )}
          </div>

          {/* Interactive Chapter Jump Bar */}
          <div className="p-3 border-t border-[var(--border)] bg-[var(--surface)] grid grid-cols-2 sm:grid-cols-4 gap-2">
            {demoChapters.map((ch) => {
              const active = activeChapter === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => jumpToChapter(ch)}
                  className={`text-left px-3 py-2 rounded-[8px] border text-xs transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)]/8 text-[var(--primary)] font-medium"
                      : "border-[var(--border)] bg-[var(--surface-2)]/50 text-[var(--ink-2)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                  }`}
                >
                  <div className="truncate">{ch.label}</div>
                  <div className="text-[11px] font-mono opacity-75 mt-0.5">{ch.timeLabel}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3 Verticals */}
      <section className="max-w-6xl mx-auto px-5 py-14 border-t border-[var(--border)]">
        <h2 className="text-2xl font-semibold tracking-tight">
          Tailored vocabulary and defaults for your business
        </h2>
        <div className="grid md:grid-cols-3 gap-5 mt-6">
          {[
            {
              icon: <Stethoscope className="w-5 h-5 text-[var(--primary)]" />,
              title: "Clinics",
              desc: "Patients, doctors, consultations, and follow-up reminders with quiet-hours respect.",
              slug: "kaveri-dental",
            },
            {
              icon: <Scissors className="w-5 h-5 text-[var(--primary)]" />,
              title: "Salons",
              desc: "Clients, stylists, service durations, and buffers so chairs are never double-booked.",
              slug: "mallige-lounge",
            },
            {
              icon: <Dumbbell className="w-5 h-5 text-[var(--primary)]" />,
              title: "Gyms",
              desc: "Members, trainers, trial sessions, and assessments booked straight from WhatsApp or web.",
              slug: "ironline-fitness",
            },
          ].map((v) => (
            <div
              key={v.title}
              className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3"
            >
              {v.icon}
              <h3 className="text-base font-semibold">{v.title}</h3>
              <p className="text-sm text-[var(--ink-2)]">{v.desc}</p>
              <Link
                to={`/chat/${v.slug}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline"
              >
                Try {v.title.toLowerCase()} demo chat <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Core features */}
      <section className="max-w-6xl mx-auto px-5 py-14 border-t border-[var(--border)]">
        <h2 className="text-2xl font-semibold tracking-tight">Everything your front desk needs</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-6">
          {[
            {
              icon: <Bot className="w-5 h-5 text-[var(--primary)]" />,
              title: "Multilingual AI receptionist",
              desc: "Understands English, Kannada, Hindi, and Kanglish—answers FAQs and books real open slots.",
            },
            {
              icon: <Calendar className="w-5 h-5 text-[var(--primary)]" />,
              title: "Conflict-proof calendar",
              desc: "Week, day, and list views with drag-to-reschedule and zero double bookings.",
            },
            {
              icon: <MessageSquare className="w-5 h-5 text-[var(--primary)]" />,
              title: "Unified inbox with human handoff",
              desc: "See every WhatsApp, web chat, and Instagram thread in one place and take over in one click.",
            },
            {
              icon: <Phone className="w-5 h-5 text-[var(--primary)]" />,
              title: "AI call handling & transcripts",
              desc: "Logs every call with full transcripts, outcomes, and automatic follow-up bookings.",
            },
            {
              icon: <Clock className="w-5 h-5 text-[var(--primary)]" />,
              title: "Automated reminders",
              desc: "Sends 24-hour and 2-hour reminders while respecting quiet hours and opt-outs.",
            },
            {
              icon: <Check className="w-5 h-5 text-[var(--primary)]" />,
              title: "Role-based access",
              desc: "Separate views for owners, managers, front desk, and practitioners.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2"
            >
              {f.icon}
              <h3 className="text-sm font-semibold">{f.title}</h3>
              <p className="text-sm text-[var(--ink-2)]">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Early access plan */}
      <section className="max-w-4xl mx-auto px-5 py-16 border-t border-[var(--border)] text-center">
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-8 sm:p-10 space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-[var(--primary)]">
            Free during early access
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold">
            Ready to put your front desk on autopilot?
          </h2>
          <p className="text-sm text-[var(--ink-2)] max-w-lg mx-auto">
            Create your workspace in under two minutes—no credit card or external API keys required.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link to="/signup">
              <Button size="lg">Create your workspace</Button>
            </Link>
            <Link to="/login">
              <Button size="lg" variant="outline">
                Sign in to demo
              </Button>
            </Link>
            <a
              href="https://wa.me/918861241984"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button size="lg" variant="outline" className="gap-1.5 border-[var(--primary)]/40 text-[var(--primary)]">
                <MessageSquare className="w-4 h-4" /> Contact us on WhatsApp: +91 8861 241984
              </Button>
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--border)] py-8 px-5 text-xs text-[var(--ink-2)]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4">
            <span>© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</span>
            <span className="hidden sm:inline opacity-40">·</span>
            <span>
              Design and developed by{" "}
              <a
                href="https://www.mydesignnexus.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--primary)] hover:underline"
              >
                mydesignnexus (https://www.mydesignnexus.in/)
              </a>
            </span>
            <span className="hidden sm:inline opacity-40">·</span>
            <a
              href="https://wa.me/918861241984"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--primary)] hover:underline"
            >
              Contact us (WhatsApp): +91 8861 241984
            </a>
          </div>
          <div className="flex gap-4">
            <Link to="/privacy" className="hover:text-[var(--ink)]">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-[var(--ink)]">
              Terms
            </Link>
            <Link to="/login" className="hover:text-[var(--ink)]">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] py-12 px-5">
      <div className="max-w-3xl mx-auto space-y-4">
        <Link to="/" className="text-sm text-[var(--primary)] hover:underline">
          ← Back to {APP_NAME}
        </Link>
        <h1 className="text-3xl font-semibold">Privacy Policy</h1>
        <p className="text-sm text-[var(--ink-2)]">
          {APP_NAME} stores workspace, customer, appointment, and conversation records strictly
          scoped to each organization. Customer phone numbers are masked for front-desk list views,
          reminders respect WhatsApp and SMS opt-out preferences, and workspace owners can export
          their data at any time.
        </p>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] py-12 px-5">
      <div className="max-w-3xl mx-auto space-y-4">
        <Link to="/" className="text-sm text-[var(--primary)] hover:underline">
          ← Back to {APP_NAME}
        </Link>
        <h1 className="text-3xl font-semibold">Terms of Service</h1>
        <p className="text-sm text-[var(--ink-2)]">
          {APP_NAME} is provided free during early access for clinics, salons, and gyms to manage
          appointments, customer messaging, and automated reminders. Organizations are responsible
          for obtaining customer consent for messaging and maintaining accurate service schedules.
        </p>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg)] p-6 text-center">
      <div className="text-4xl font-bold text-[var(--primary)]">404</div>
      <h1 className="text-xl font-semibold mt-2">Page not found</h1>
      <p className="text-sm text-[var(--ink-2)] mt-1">
        The page you're looking for doesn't exist or was moved.
      </p>
      <Link to="/" className="mt-4">
        <Button>Back to home</Button>
      </Link>
    </div>
  );
}
