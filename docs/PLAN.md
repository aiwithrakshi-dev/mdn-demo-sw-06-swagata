<!-- Design and developed by "https://www.mydesignnexus.in/" | Watermark: "mydesignnexus" -->
# Swagata Desk — Implementation Plan

## Architecture Overview
- **Product Name Constant:** `APP_NAME = "Swagata Desk"` in `shared/constants.ts` (single source of truth).
- **Monorepo Layout:**
  - `shared/`: Zod schemas, types, constants, terminology map (`clinic` / `salon` / `gym`), RBAC permission helpers, formatting utilities (Indian currency grouping `₹1,20,000`, dates in org timezone).
  - `drizzle/`: MySQL-compatible Drizzle ORM schema (`drizzle/schema.ts`) and migrations targeting the Manus-provisioned managed MySQL database.
  - `server/`: Express + TypeScript REST JSON API under `/api/v1`, custom email/password auth with HttpOnly cookie sessions (`sd_session`), multi-tenant middleware (`requireOrg`), RBAC (`requireRole`, `requirePlatformAdmin`), deterministic multilingual AI receptionist engine (`server/src/receptionist/`), simulated channel adapters (`server/src/channels/`), `node-cron` reminder job (`server/src/jobs/`), pino logging, helmet/compression/rate-limiting, and idempotent deterministic seed script (`server/src/db/seed.ts`).
  - `client/`: React 19 + TypeScript + Vite + Tailwind CSS + shadcn/ui (Radix) + React Router v7 + TanStack Query + React Hook Form + Zod + Recharts + lucide-react + Framer Motion (sparingly).

## Build Phases (Section 15)

### Phase 1: Skills and Plan
- [x] Clone `claude-design-skills` into `~/skills/claude-design-skills` and review foundation skills
- [x] Write `docs/PLAN.md`
- [x] Write `docs/SKILLS_USED.md`
- [x] Write `docs/DECISIONS.md`
- [x] Create `client/public/manus-routes.json`

### Phase 2: Foundations
- [x] Write `DESIGN.md` with tokens, WCAG 2.2 AA contrast audit, typography, spacing, components, motion, and microcopy
- [ ] Configure `client/index.html` with Manrope, Noto Sans Kannada, Noto Sans Devanagari fonts, SEO & OG metadata, favicon
- [ ] Implement design tokens and light/dark themes in `client/src/index.css`
- [ ] Create `shared/` constants, terminology map, RBAC helpers, formatters, and Zod schemas
- [ ] Build reusable UI primitives (StatusPill, KPI tile, PageHeader, FilterBar, EmptyState, ErrorState, ChartCard, ConversationBubble, TranscriptTurn, CalendarEvent)
- [ ] Build App Shell (collapsible desktop sidebar, mobile bottom tab bar + More sheet, top bar with org switcher, Cmd+K global search, notifications bell, user menu, dismissible demo banner) and React Router route tree

### Phase 3: Data Layer & Seed
- [ ] Implement full Drizzle MySQL schema in `drizzle/schema.ts` (all 26 tables, indexes, foreign keys, soft deletes)
- [ ] Generate and apply migrations to Manus managed MySQL database
- [ ] Build idempotent, deterministic (`faker.seed(42)`), date-relative seed script (`server/src/db/seed.ts`) covering all 3 demo orgs, 8 demo accounts, customers, appointments (zero overlaps), conversations (en/kn/hi/Kanglish), calls with transcripts, reminders, FAQs, notifications, audit logs, and job runs
- [ ] Implement per-org demo reset service
- [ ] Auto-run seed check on server boot so fresh deploys have demo data immediately

### Phase 4: Authentication, Sessions, Roles & Multi-Tenancy
- [ ] Implement bcryptjs (cost 12) password hashing, password strength validation, common password rejection
- [ ] Implement `sd_session` cookie (SHA-256 hash stored, 14-day sliding renewal, Preview-safe `SameSite=None; Secure` over HTTPS)
- [ ] Implement 5-attempt / 15-minute lockout, audit logging of auth events, active sessions list + revoke others
- [ ] Implement `requireAuth`, `requireOrg`, `requireRole`, `requirePlatformAdmin`, CSRF `X-Requested-With` header check, rate limits, helmet CSP (iframe-compatible for Preview)
- [ ] Implement `/api/v1/auth/*` (signup with type-specific defaults, login, logout, me, forgot-password, reset-password, switch-org, sessions, accept-invite)
- [ ] Build Login (with demo account chips & live booking preview), Signup (3 business-type cards), Forgot/Reset Password, Accept Invite, and Onboarding (5 savable steps)

### Phase 5: Core App Screens
- [ ] Dashboard (role-scoped KPIs, today's timeline with 1-click status changes, Needs attention panel, 30-day AI vs staff chart, recent AI activity)
- [ ] Appointments Calendar (week view 15-min grid with drag-to-reschedule & conflict detection, day view per staff column, mobile list view, appointment detail drawer with timeline, reusable Booking Dialog)
- [ ] Customers (searchable/sortable table, front-desk phone masking, bulk tagging, CSV export UTF-8, customer profile + timeline)
- [ ] Services (drag/button reorder, online-booking toggle, edit sheet with aliases, delete guard against future appointments)
- [ ] Team (members + roles, invite dialog with demo link display, staff CRUD, weekly hours editor, time off, services provided)
- [ ] Settings (Business, Hours & Holidays, Notifications, Account & Sessions, Data with CSV export, Reset Demo Data, Delete Workspace)

### Phase 6: AI Receptionist Engine, Public Chat, Inbox & Simulated Calls
- [ ] Build `SlotFinder` pure function (15-min grid, business hours, breaks, holidays, staff hours, time off, buffers, overlaps, lead time, max days, org timezone)
- [ ] Build `RuleBrain` with EN/KN/HI script + transliteration detection, date/time/service/staff/phone/name entity extraction, all 13 intents, conversation state machine, side-question preservation
- [ ] Build optional `LlmBrain` wrapper (strict JSON + Zod + 4s timeout fallback to `RuleBrain`)
- [ ] Build `ActionExecutor` (atomic transactional booking, customer upsert, reminder scheduling, events, audit logs, notifications)
- [ ] Build simulated channel adapters (`SimulatedWhatsApp`, `SimulatedSms`, `SimulatedEmail`, `WebChat`) writing to `outbox_messages` + `server/src/channels/README.md`
- [ ] Build Public Chat `/chat/:orgSlug` (visitor token, typing indicator, delivery ticks, quick replies, EN/KN/HI switcher, Web chat / WhatsApp toggle)
- [ ] Build AI Receptionist screen (`/app/receptionist`) with settings, FAQ manager, and interactive test console with per-turn debug panel
- [ ] Build Unified Inbox (`/app/inbox`) 3-pane desktop / stacked mobile layout, filters, AI takeover, Suggest reply, internal notes, customer sidebar, 4s polling
- [ ] Build Calls screen (`/app/calls` & `/app/calls/:id`) with "Simulate incoming call" dialog and transcript detail

### Phase 7: Reminders, Scheduler, Notifications, Analytics & Activity Log
- [ ] Build `node-cron` 1-minute reminder scheduler (atomic claim, consent & cancellation checks, quiet hours 21:30–08:00 shift, template rendering in customer language, `job_runs` logging)
- [ ] Build Reminders screen (`/app/reminders`) with rules CRUD, live EN/KN/HI template previews, delivery log, and "Send now"
- [ ] Build Analytics screen (`/app/analytics`) with 7/30/90/custom range + previous-period comparison, all KPIs, charts with finding titles and accessible "Show as table" toggle
- [ ] Build Activity Log (`/app/activity`) with filters and "View changes" diff dialog
- [ ] Wire Notifications bell in top bar with read / read-all

### Phase 8: Platform Admin Console & Public Landing Page
- [ ] Build Platform Admin Console (`/admin`, `/admin/organizations`, `/admin/organizations/:id`, `/admin/users` with unlock, `/admin/system` with health, job runs, simulated outbox)
- [ ] Build Landing Page (`/`) using `ux-landing-page` and `product-proof-saas` (hero with live interactive chat + calendar preview, 3-step workflow, Clinics/Salons/Gyms tabs, 3 languages, plans going to signup, FAQ, footer)
- [ ] Build `/privacy`, `/terms`, `/404`, `robots.txt`, `sitemap.xml`

### Phase 9: Tests & Hardening
- [ ] Unit tests (Vitest): SlotFinder edge cases, EN/KN/HI date/time parsing, intent detection, templates, RBAC helpers
- [ ] Integration tests (Supertest): auth, lockout, tenant isolation (cross-org 404), booking conflict rejection, public chat booking, reminders
- [ ] TypeScript strict check (`pnpm check`), production build (`pnpm build`), API performance check
- [ ] Write `docs/TEST_REPORT.md`

### Phase 10: UI/UX Audit Loop
- [ ] Audit routes against heuristics, accessibility, aesthetics, mobile responsiveness, microcopy, IA, and anti-slop criteria
- [ ] Write `docs/AUDIT_REPORT.md` and fix all Critical, High, and Medium issues

### Phase 11: Final Checklist & Deliverables
- [ ] Complete `docs/ACCEPTANCE.md`
- [ ] Write comprehensive `README.md`
- [ ] Commit and push checkpoint to `origin/main`
