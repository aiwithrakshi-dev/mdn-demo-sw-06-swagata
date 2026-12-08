<!-- Design and developed by "https://www.mydesignnexus.in/" | Watermark: "mydesignnexus" -->
# Swagata Desk — Design System

## Design Direction
**Calm, trustworthy, and quick — like a well-run front desk.**
Clean warm-alabaster surfaces, crisp forest-teal primary actions, clear typographic hierarchy, efficient spacing for all-day use by receptionists, and one warm amber accent strictly reserved for items needing human attention. Zero decorative gradients, zero purple, zero glassmorphism, zero fake proof.

## Color System & WCAG 2.2 AA Contrast Audit

| Token | Light | Dark | Role | Contrast Check |
|---|---|---|---|---|
| `--bg` | `#FAF9F6` | `#0E1412` | App canvas background | Base surface |
| `--surface` | `#FFFFFF` | `#151C19` | Cards, panels, tables, drawers | Elevated container |
| `--surface-2` | `#F2F0EA` | `#1C2420` | Hover states, table headers, subtle pills | Secondary surface |
| `--border` | `#E5E1D8` | `#2A3430` | 1px hairlines and dividers | UI component boundary |
| `--ink` | `#13201B` | `#ECF2EE` | Primary text | Light: **16.2:1** on `#FFFFFF` (AAA); Dark: **15.1:1** on `#151C19` (AAA) |
| `--ink-2` | `#55625C` | `#A7B5AE` | Secondary text, metadata, labels | Light: **6.1:1** on `#FFFFFF` (AA+); Dark: **7.8:1** on `#151C19` (AAA) |
| `--primary` | `#0E6B61` | `#4CC2B1` | Primary CTAs, links, focus ring, selected nav | Light: **6.3:1** with `#FFFFFF` text (AA+); Dark: **9.2:1** with `#0E1412` text (AAA) |
| `--accent` | `#E89A1D` | `#F2B54C` | Needs human, unread count, attention only | Used as indicator/badge with `#13201B` ink (**8.9:1** light / **10.8:1** dark, AAA) |
| `--success` | `#1F7A45` | `#5BCB86` | Confirmed, sent, completed | Light: **5.3:1** on `#FFFFFF` (AA); Dark: **8.6:1** on `#151C19` (AAA) |
| `--danger` | `#B42318` | `#F07A6E` | Errors, destructive actions, no-show | Light: **6.0:1** on `#FFFFFF` (AA+); Dark: **6.9:1** on `#151C19` (AA+) |
| `--info` | `#2457C5` | `#7FA6F5` | Checked in, informational badges | Light: **6.5:1** on `#FFFFFF` (AA+); Dark: **7.4:1** on `#151C19` (AAA) |

### Semantic Status & Channel Mapping
- **Appointment Statuses** (always paired with text label, never color alone):
  - `booked`: Primary teal tint + teal text
  - `confirmed`: Success green tint + green text
  - `checked_in`: Info blue tint + blue text
  - `completed`: Neutral surface-2 + secondary ink
  - `cancelled`: Danger tint + danger text + `line-through`
  - `no_show`: Transparent background + danger border + danger text
- **Channels:** Always shown with `lucide-react` icon + explicit label (`WhatsApp`, `Web chat`, `Instagram`, `Phone call`).

## Typography
- **Font Stack:** `'Manrope', 'Noto Sans Kannada', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, sans-serif`
- **Scale:** `12px` (captions/badges), `14px` (dense tables, nav, metadata), `16px` (body, forms, chat messages), `20px` (section headings), `24px` (page titles), `32px` (hero/KPI figures).
- **Numbers:** `font-variant-numeric: tabular-nums` and right-aligned in tables and KPI tiles.
- **Casing:** Sentence case everywhere. No all-caps or wide-tracked labels.

## Spacing, Shape & Elevation
- **Grid:** 4px base (`4, 8, 12, 16, 24, 32, 48px`).
- **Radii:** `8px` (`--radius-sm`) for buttons, inputs, badges; `12px` (`--radius-lg`) for cards, dialogs, drawers.
- **Borders & Shadows:** Separation via `1px solid var(--border)` and surface contrast (`--bg` vs `--surface`). One subtle elevation shadow (`0 8px 24px -8px rgba(19, 32, 27, 0.12)`) reserved exclusively for floating popovers, dialogs, and command menu.
- **Widths:** Forms and settings capped at `1280px`; calendar and data tables use full available viewport width.

## Motion Guidelines
- **Duration:** `120ms` to `220ms`; `ease-out` entering, `ease-in` exiting.
- **Permitted uses:** Dialogs/sheets, Sonner toasts, new message list inserts, chat typing indicator, and calendar drag feedback.
- **Forbidden:** Page-load choreography, parallax, bounce, count-up numbers.
- **Accessibility:** Honors `@media (prefers-reduced-motion: reduce)` by disabling transitions and typing animations.

## Microcopy & Formatting
- **Voice:** Short, specific, and friendly — like a great front-desk coordinator.
- **Buttons:** Specific verb + noun (`Book appointment`, `Send reply`, `Save hours`, `Simulate incoming call`), never generic `Submit`.
- **Errors:** State what happened and what to do next (`That slot was just taken. Pick another time.`).
- **Empty States:** State what will appear here and provide one clear primary action.
- **Dates:** Formatted in the organisation's timezone (default `Asia/Kolkata`) as `Thu 4 Dec, 4:30 pm`; relative times in feeds with full timestamp tooltip.
- **Currency:** Indian Rupee with Indian digit grouping (`₹1,200`, `₹1,20,000`).
