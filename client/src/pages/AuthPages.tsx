/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Dumbbell,
  Eye,
  EyeOff,
  Loader2,
  Scissors,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";
import { APP_NAME, type OrgType } from "../../../shared/constants";
import { BrandMark } from "../components/layout/AppShell";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch, ApiError } from "../lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DEMO_CHIPS = [
  { label: "Clinic owner", email: "owner@kaveri.demo" },
  { label: "Clinic front desk", email: "desk@kaveri.demo" },
  { label: "Clinic doctor", email: "ananya@kaveri.demo" },
  { label: "Salon owner", email: "owner@mallige.demo" },
  { label: "Gym owner", email: "owner@ironline.demo" },
  { label: "Platform admin", email: "admin@swagata.demo" },
];

function AuthLivePreviewPanel() {
  return (
    <div className="hidden lg:flex flex-col justify-between bg-[var(--surface-2)] border-l border-[var(--border)] p-10">
      <div className="text-sm font-medium text-[var(--primary)]">
        Live AI front desk · English, ಕನ್ನಡ, हिंदी
      </div>
      <div className="my-auto max-w-md mx-auto w-full rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-float overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">Kaveri Dental Studio</div>
            <div className="text-xs text-[var(--ink-2)]">Asha · AI Receptionist · Online 24/7</div>
          </div>
          <span className="px-2 py-0.5 rounded-[8px] text-xs bg-[var(--success)]/12 text-[var(--success)] font-medium">
            WhatsApp
          </span>
        </div>
        <div className="p-4 space-y-3 text-sm">
          <div className="flex justify-end">
            <div className="bg-[var(--primary)] text-[var(--primary-fg)] px-3.5 py-2 rounded-[12px] rounded-br-sm max-w-[85%]">
              ನಮಸ್ಕಾರ, ನಾಳೆ ಸಂಜೆ cleaning ಗೆ slot ಇದೆಯಾ?
            </div>
          </div>
          <div className="flex justify-start">
            <div className="bg-[var(--surface-2)] text-[var(--ink)] px-3.5 py-2 rounded-[12px] rounded-bl-sm max-w-[85%]">
              ನಮಸ್ಕಾರ! Scaling and polishing ಗಾಗಿ ನಾಳೆ ಸಂಜೆ 4:30 pm, 5:15 pm ಮತ್ತು 6:00 pm ಖಾಲಿ ಇದೆ. ಯಾವುದು ಬೇಕು?
            </div>
          </div>
          <div className="flex justify-end">
            <div className="bg-[var(--primary)] text-[var(--primary-fg)] px-3.5 py-2 rounded-[12px] rounded-br-sm">
              5:15 pm confirm ಮಾಡಿ
            </div>
          </div>
          <div className="rounded-[8px] border border-[var(--success)]/30 bg-[var(--success)]/8 p-3 text-xs">
            <div className="font-semibold text-[var(--success)] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Booked into calendar automatically
            </div>
            <div className="text-[var(--ink-2)] mt-1">
              Scaling &amp; polishing · Dr. Meghana Gowda · Tomorrow 5:15 pm · 24h reminder scheduled
            </div>
          </div>
        </div>
      </div>
      <div className="text-xs text-[var(--ink-2)]">
        Every enquiry answered in seconds, even after closing time.
      </div>
    </div>
  );
}

export function LoginPage() {
  const { demoMode, refresh } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ user: { isPlatformAdmin: boolean } }>("/api/v1/auth/login", {
        method: "POST",
        json: { email, password },
      });
      await refresh();
      const next = params.get("next");
      if (next && next.startsWith("/")) {
        navigate(next);
      } else if (res.user.isPlatformAdmin) {
        navigate("/admin");
      } else {
        navigate("/app");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[var(--bg)]">
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 max-w-md w-full mx-auto">
        <Link to="/" className="flex items-center gap-2.5 mb-8">
          <BrandMark />
          <span className="font-semibold text-base">{APP_NAME}</span>
        </Link>

        <h1 className="text-2xl font-semibold tracking-tight">Sign in to your front desk</h1>
        <p className="text-sm text-[var(--ink-2)] mt-1">
          Enter your email and password to open your workspace.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-[8px] border border-[var(--danger)]/30 bg-[var(--danger)]/8 text-sm text-[var(--danger)] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@kaveri.demo"
              required
              className="h-11 text-base"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="login-password">Password</Label>
              <Link to="/forgot-password" className="text-xs text-[var(--primary)] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyUp={(e) => setCapsLock(e.getModifierState("CapsLock"))}
                required
                className="h-11 text-base pr-10"
              />
              <button
                type="button"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-2)] p-1"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {capsLock && (
              <p className="text-xs text-[var(--attention)] font-medium">Caps Lock is on.</p>
            )}
          </div>

          <Button type="submit" className="w-full h-11 text-base" disabled={loading}>
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Sign in
          </Button>
        </form>

        {demoMode && (
          <div className="mt-7 pt-6 border-t border-[var(--border)]">
            <div className="text-xs font-medium text-[var(--ink-2)] mb-2.5">
              Try a demo account (fills form with Demo@12345)
            </div>
            <div className="flex flex-wrap gap-2">
              {DEMO_CHIPS.map((chip) => (
                <button
                  key={chip.email}
                  type="button"
                  onClick={() => {
                    setEmail(chip.email);
                    setPassword("Demo@12345");
                    setError(null);
                  }}
                  className="px-2.5 py-1.5 rounded-[8px] text-xs font-medium border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-2)] text-[var(--ink)] transition-colors"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-6 text-sm text-[var(--ink-2)]">
          New to {APP_NAME}?{" "}
          <Link to="/signup" className="text-[var(--primary)] font-medium hover:underline">
            Create a workspace
          </Link>
        </p>
      </div>

      <AuthLivePreviewPanel />
    </div>
  );
}

export function SignupPage() {
  const { refresh } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState<OrgType>("clinic");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pwStrength =
    password.length >= 10 && /[A-Z]/.test(password) && /[0-9]/.test(password)
      ? "Strong"
      : password.length >= 8 && /[a-zA-Z]/.test(password) && /[0-9]/.test(password)
        ? "Good"
        : "Needs 8+ chars with a letter & number";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/api/v1/auth/signup", {
        method: "POST",
        json: { fullName, email, password, businessName, businessType },
      });
      await refresh();
      toast.success("Workspace created! Let's finish your quick setup.");
      navigate("/app/onboarding");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create workspace.");
    } finally {
      setLoading(false);
    }
  };

  const types: Array<{ id: OrgType; label: string; sub: string; icon: React.ReactNode }> = [
    { id: "clinic", label: "Clinic", sub: "Patients & doctors", icon: <Stethoscope className="w-5 h-5" /> },
    { id: "salon", label: "Salon", sub: "Clients & stylists", icon: <Scissors className="w-5 h-5" /> },
    { id: "gym", label: "Gym", sub: "Members & trainers", icon: <Dumbbell className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[var(--bg)]">
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 max-w-lg w-full mx-auto">
        <Link to="/" className="flex items-center gap-2.5 mb-6">
          <BrandMark />
          <span className="font-semibold text-base">{APP_NAME}</span>
        </Link>

        <h1 className="text-2xl font-semibold tracking-tight">Create your front desk</h1>
        <p className="text-sm text-[var(--ink-2)] mt-1">
          Free during early access. Ready with services, hours, and FAQs for your business type.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-[8px] border border-[var(--danger)]/30 bg-[var(--danger)]/8 text-sm text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label>Business type</Label>
            <div className="grid grid-cols-3 gap-2.5">
              {types.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBusinessType(t.id)}
                  className={`p-3 rounded-[12px] border text-left transition-colors ${
                    businessType === t.id
                      ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  {t.icon}
                  <div className="font-semibold text-sm mt-2">{t.label}</div>
                  <div className="text-[11px] text-[var(--ink-2)]">{t.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="su-name">Your full name</Label>
              <Input
                id="su-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Dr. Ananya Rao"
                required
                className="h-11 text-base"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="su-biz">Business name</Label>
              <Input
                id="su-biz"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Narmada Dental Clinic"
                required
                className="h-11 text-base"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="su-email">Work email</Label>
            <Input
              id="su-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@clinic.in"
              required
              className="h-11 text-base"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="su-pw">Password</Label>
            <Input
              id="su-pw"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-11 text-base"
            />
            <p className="text-xs text-[var(--ink-2)]">Strength: {pwStrength}</p>
          </div>

          <Button type="submit" className="w-full h-11 text-base" disabled={loading}>
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Create workspace
          </Button>
        </form>

        <p className="mt-6 text-sm text-[var(--ink-2)]">
          Already have a workspace?{" "}
          <Link to="/login" className="text-[var(--primary)] font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>

      <AuthLivePreviewPanel />
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ message: string; demoResetUrl?: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; demoResetUrl?: string }>(
        "/api/v1/auth/forgot-password",
        { method: "POST", json: { email } }
      );
      setSent(res);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not send reset link.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)]">
      <div className="w-full max-w-md rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6">
        <Link to="/login" className="flex items-center gap-2 mb-6">
          <BrandMark />
          <span className="font-semibold">{APP_NAME}</span>
        </Link>
        <h1 className="text-xl font-semibold">Reset your password</h1>
        <p className="text-sm text-[var(--ink-2)] mt-1">
          Enter your email and we'll send a single-use reset link valid for 30 minutes.
        </p>

        {sent ? (
          <div className="mt-5 space-y-3">
            <div className="p-3 rounded-[8px] bg-[var(--success)]/10 border border-[var(--success)]/30 text-sm text-[var(--ink)]">
              {sent.message}
            </div>
            {sent.demoResetUrl && (
              <div className="p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--border)] text-xs space-y-1.5">
                <div className="font-semibold text-[var(--primary)]">
                  Demo mode: this link would be emailed.
                </div>
                <Link
                  to={sent.demoResetUrl}
                  className="text-[var(--primary)] underline break-all block"
                >
                  Open password reset page →
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="fp-email">Email</Label>
              <Input
                id="fp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11"
              />
            </div>
            <Button type="submit" className="w-full h-11" disabled={loading}>
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Send reset link
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch("/api/v1/auth/reset-password", {
        method: "POST",
        json: { token, password },
      });
      toast.success("Password updated. Sign in with your new password.");
      navigate("/login");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Reset link invalid or expired.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)]">
      <div className="w-full max-w-md rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6">
        <h1 className="text-xl font-semibold">Choose a new password</h1>
        <p className="text-sm text-[var(--ink-2)] mt-1">
          Use at least 8 characters with a letter and a number.
        </p>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rp-pw">New password</Label>
            <Input
              id="rp-pw"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-11"
            />
          </div>
          <Button type="submit" className="w-full h-11" disabled={loading}>
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Save new password
          </Button>
        </form>
      </div>
    </div>
  );
}

export function AcceptInvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const { data: invite, isLoading, error } = useQuery({
    queryKey: ["invite", token],
    queryFn: () =>
      apiFetch<{ email: string; role: string; orgName: string }>(
        `/api/v1/auth/invitations/${token}`
      ),
    retry: false,
  });

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch("/api/v1/auth/invitations/accept", {
        method: "POST",
        json: { token, fullName, password },
      });
      await refresh();
      toast.success(`Welcome to ${invite?.orgName}!`);
      navigate("/app");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not accept invitation.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)]">
      <div className="w-full max-w-md rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6">
        {isLoading ? (
          <div className="py-8 text-center text-sm text-[var(--ink-2)]">Checking invitation...</div>
        ) : error || !invite ? (
          <div className="text-center py-6">
            <h1 className="text-lg font-semibold">Invitation unavailable</h1>
            <p className="text-sm text-[var(--ink-2)] mt-1">
              This invite link has expired or already been accepted.
            </p>
            <Button className="mt-4" onClick={() => navigate("/login")}>
              Go to sign in
            </Button>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-semibold">Join {invite.orgName}</h1>
            <p className="text-sm text-[var(--ink-2)] mt-1">
              You've been invited as{" "}
              <strong className="capitalize">{invite.role.replace("_", " ")}</strong> ({invite.email}
              ).
            </p>
            <form onSubmit={handleAccept} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="inv-name">Your full name</Label>
                <Input
                  id="inv-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-pw">Create password</Label>
                <Input
                  id="inv-pw"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-11"
                />
              </div>
              <Button type="submit" className="w-full h-11" disabled={loading}>
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Accept invitation
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
