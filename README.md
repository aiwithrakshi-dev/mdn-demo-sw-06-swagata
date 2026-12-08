# Swagata

**MDN-DEMO-SW-06** · demo project by [MyDesignNexus](https://github.com/aiwithrakshi-dev)

| | |
|---|---|
| Demo number | MDN-DEMO-SW-06 |
| Live demo | https://swagata-j2bv5fgf.manus.space/ |
| Prompt | https://drive.google.com/file/d/1nHKRyerooIq6cSMpOAVpDaVPMGe7GTUB/view?usp=sharing |
| Source archive | https://drive.google.com/file/d/1c_pJXqfqJu6QODsnehRi67T9sECe2wIV/view?usp=sharing |
| Platform | manus.im |
| Developer | Rakshith |
| Licence | [MIT](LICENSE) |

---

<!-- Design and developed by "https://www.mydesignnexus.in/" | Watermark: "mydesignnexus" -->
# Swagata Desk

**Swagata Desk** is a production-ready AI front desk micro SaaS built for Indian clinics, salons, and gyms. It answers customer messages and simulated phone calls in **English**, **Kannada (ಕನ್ನಡ)**, and **Hindi (हिंदी)**, books conflict-free appointments into a real calendar, sends automated reminders via an in-process 1-minute scheduler, and provides a unified inbox, CRM-lite, analytics, settings, and a platform admin console.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui (Radix), React Router v7, TanStack Query, Recharts, lucide-react, Sonner toasts
- **Backend:** Node.js 20+, Express, TypeScript, REST JSON API under `/api/v1`, Zod validation, `bcryptjs` (cost 12), `helmet`, `compression`, `pino`, `node-cron`, `express-rate-limit`
- **Database:** Manus Managed MySQL via Drizzle ORM (`drizzle/schema.ts`, 28 tables, real migrations + idempotent deterministic seed script)
- **Zero External API Keys Required:** WhatsApp, SMS, email, and voice calls run through clean adapter interfaces (`server/src/channels/`), and the multilingual deterministic `RuleBrain` (`server/src/receptionist/`) works out of the box with optional LLM upgrade support.

## Demo Accounts

All demo accounts use password **`Demo@12345`**:

| Role | Workspace | Email |
|---|---|---|
| Clinic Owner | Kaveri Dental Studio | `owner@kaveri.demo` |
| Clinic Manager | Kaveri Dental Studio | `manager@kaveri.demo` |
| Clinic Front Desk | Kaveri Dental Studio | `desk@kaveri.demo` |
| Clinic Doctor (Practitioner) | Kaveri Dental Studio | `ananya@kaveri.demo` |
| Salon Owner | Mallige Hair and Skin Lounge | `owner@mallige.demo` |
| Salon Front Desk | Mallige Hair and Skin Lounge | `desk@mallige.demo` |
| Gym Owner | Ironline Fitness Hub | `owner@ironline.demo` |
| Platform Admin | Swagata Desk Platform | `admin@swagata.demo` |

## Public Customer Booking Chats

- Clinic: `/chat/kaveri-dental`
- Salon: `/chat/mallige-lounge`
- Gym: `/chat/ironline-fitness`

## Commands

```bash
pnpm db:push      # Push Drizzle schema migrations to MySQL
pnpm db:seed      # Run idempotent deterministic seed (3 orgs, 8 accounts, 170 customers/org)
pnpm dev          # Start Express + Vite dev server on port 3000
pnpm check        # TypeScript type check (0 errors)
pnpm test         # Run Vitest unit + Supertest integration tests
pnpm build        # Build production client bundle + server dist/index.js
```

## Documentation

- [Design System (`DESIGN.md`)](./DESIGN.md)
- [Implementation Plan (`docs/PLAN.md`)](./docs/PLAN.md)
- [Engineering Decisions (`docs/DECISIONS.md`)](./docs/DECISIONS.md)
- [Design Skills Applied (`docs/SKILLS_USED.md`)](./docs/SKILLS_USED.md)
- [Test Report (`docs/TEST_REPORT.md`)](./docs/TEST_REPORT.md)
- [Audit Report (`docs/AUDIT_REPORT.md`)](./docs/AUDIT_REPORT.md)
- [Acceptance Checklist (`docs/ACCEPTANCE.md`)](./docs/ACCEPTANCE.md)
