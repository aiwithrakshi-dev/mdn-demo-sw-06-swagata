/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatINR } from "../../../shared/constants";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch } from "../lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const STEPS = [
  "Business details",
  "Opening hours",
  "Services",
  "Team",
  "AI receptionist",
];

export default function OnboardingPage() {
  const { activeOrg, refresh } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [address, setAddress] = useState("");
  const [greetingEn, setGreetingEn] = useState(
    `Hello! Welcome to ${activeOrg?.name || "our desk"}. How can I help you today?`
  );
  const [displayName, setDisplayName] = useState(`Asha from ${activeOrg?.name || "Swagata Desk"}`);

  const { data: hoursData } = useQuery({
    queryKey: ["org", "hours"],
    queryFn: () => apiFetch<{ hours: any[] }>("/api/v1/org/hours"),
  });
  const { data: svcData } = useQuery({
    queryKey: ["services"],
    queryFn: () => apiFetch<{ data: any[] }>("/api/v1/services"),
  });
  const { data: staffData } = useQuery({
    queryKey: ["staff"],
    queryFn: () => apiFetch<{ data: any[] }>("/api/v1/team/staff"),
  });

  const handleNext = async () => {
    setSaving(true);
    try {
      if (step === 0) {
        await apiFetch("/api/v1/org", {
          method: "PATCH",
          json: { phone, city, address },
        });
      } else if (step === 4) {
        await apiFetch("/api/v1/receptionist/settings", {
          method: "PATCH",
          json: { displayName, greetingEn },
        });
        await apiFetch("/api/v1/org/onboarding/complete", { method: "POST" });
        await refresh();
        setDone(true);
        setSaving(false);
        return;
      }
      setStep((s) => s + 1);
    } catch {
      toast.error("Could not save step. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const chatUrl = `${window.location.origin}/chat/${activeOrg?.slug || ""}`;

  if (done) {
    return (
      <div className="max-w-xl mx-auto py-10">
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-[var(--success)]/12 text-[var(--success)] flex items-center justify-center mx-auto mb-4">
            <Check className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-semibold">Your front desk is ready</h1>
          <p className="text-sm text-[var(--ink-2)] mt-2">
            Share your booking chat link on Google Maps, Instagram, or WhatsApp so customers can
            book 24/7 in English, Kannada, or Hindi.
          </p>
          <div className="mt-5 flex items-center gap-2 p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--border)]">
            <code className="text-xs flex-1 truncate text-left px-1">{chatUrl}</code>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(chatUrl);
                toast.success("Booking link copied.");
              }}
            >
              <Copy className="w-3.5 h-3.5 mr-1" /> Copy
            </Button>
          </div>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Button variant="outline" onClick={() => window.open(chatUrl, "_blank")}>
              <ExternalLink className="w-4 h-4 mr-1.5" /> Open my booking chat
            </Button>
            <Button onClick={() => navigate("/app")}>Go to dashboard</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-4">
      <div className="mb-6">
        <div className="text-xs font-medium text-[var(--primary)]">
          Step {step + 1} of {STEPS.length}
        </div>
        <h1 className="text-2xl font-semibold mt-1">{STEPS[step]}</h1>
        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {STEPS.map((label, i) => (
            <div
              key={label}
              className={`h-1.5 rounded-full ${
                i <= step ? "bg-[var(--primary)]" : "bg-[var(--border)]"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        {step === 0 && (
          <>
            <div className="space-y-1.5">
              <Label>Business phone</Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 90000 01234"
              />
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <Input value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Street address &amp; landmark</Label>
              <Textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Near main circle..."
              />
            </div>
          </>
        )}

        {step === 1 && (
          <div className="space-y-2 text-sm">
            <p className="text-[var(--ink-2)]">
              We pre-filled standard opening hours for your business type. You can fine-tune them
              any time in Settings → Hours.
            </p>
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[8px]">
              {(hoursData?.hours || []).map((h: any) => (
                <div key={h.weekday} className="px-3 py-2 flex justify-between">
                  <span className="font-medium">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][h.weekday]}
                  </span>
                  <span className="text-[var(--ink-2)] tabular-nums">
                    {h.isClosed ? "Closed" : `${h.opensAt} – ${h.closesAt}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-2 text-sm">
            <p className="text-[var(--ink-2)]">
              Default services ready for AI booking ({svcData?.data.length || 0} configured):
            </p>
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[8px]">
              {(svcData?.data || []).map((s: any) => (
                <div key={s.id} className="px-3 py-2 flex justify-between">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-[var(--ink-2)] tabular-nums">
                    {s.durationMinutes} min · {formatINR(s.priceInr)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-2 text-sm">
            <p className="text-[var(--ink-2)]">
              Bookable team members ready to receive appointments:
            </p>
            <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-[8px]">
              {(staffData?.data || []).map((st: any) => (
                <div key={st.id} className="px-3 py-2 flex justify-between">
                  <span className="font-medium">{st.fullName}</span>
                  <span className="text-[var(--ink-2)]">{st.title}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <>
            <div className="space-y-1.5">
              <Label>Receptionist display name</Label>
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Opening greeting (English)</Label>
              <Textarea
                rows={3}
                value={greetingEn}
                onChange={(e) => setGreetingEn(e.target.value)}
              />
            </div>
            <p className="text-xs text-[var(--ink-2)]">
              English, ಕನ್ನಡ (Kannada), and हिंदी (Hindi) are enabled automatically.
            </p>
          </>
        )}

        <div className="pt-4 border-t border-[var(--border)] flex justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={step === 0 || saving}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            Back
          </Button>
          <Button type="button" onClick={handleNext} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
            {step === 4 ? "Finish setup" : "Save and continue"}
          </Button>
        </div>
      </div>
    </div>
  );
}
