# Nexmool Clinic ERP — Design System

> **Visual hierarchy creates clarity. The 8-point grid creates consistency. Four typography sizes create discipline. Layered glass creates depth. Ambient lighting creates atmosphere.**

All tokens are centrally defined in [src/index.css](../src/index.css) using Tailwind CSS v4 `@theme` and semantic utility classes.

---

## 1. Visual Hierarchy

Every screen follows four strict information levels so clinicians, staff, and patients immediately understand what matters most:

| Level | Purpose | Treatment |
|---|---|---|
| **Level 1 — Primary focus** | Page headings, headline metrics, active consultation spotlight, primary CTAs | `text-display` (`32px`), bold (`700`), high contrast (`#17221C` or white on `#14221B`) |
| **Level 2 — Supporting content** | Section titles, card titles, patient names, module navigation | `text-heading` (`24px`) or `text-body` (`16px`) semibold (`600`) |
| **Level 3 — Secondary information** | Descriptions, metadata, dates, clinical context labels | `text-body` (`16px`) regular (`400`) or `text-caption` (`12px`) medium (`500`), `#4F5E55` |
| **Level 4 — Low-priority details** | Helper text, timestamps, technical metadata, audit hints | `text-caption` (`12px`) regular (`400`), `#5A6860` |

**Rule:** Critical clinical data (allergies, doses, remaining units, overdue alerts) always takes visual priority over decorative accents.

---

## 2. Strict 8-Point Grid System

All layout gaps, padding, margins, and container heights align to multiples of `8px` (`4px` permitted only for fine optical alignment):

| Token | CSS Variable | Value | Tailwind Equivalent | Typical Usage |
|---|---|---|---|---|
| `xs` | `--space-xs` | `4px` | `1` | Fine icon/text separation |
| `sm` | `--space-sm` | `8px` | `2` | Compact element spacing, badge padding |
| `md` | `--space-md` | `16px` | `4` | Standard component spacing, card padding |
| `lg` | `--space-lg` | `24px` | `6` | Section spacing, elevated card padding |
| `xl` | `--space-xl` | `32px` | `8` | Major layout padding, hero cards |
| `2xl` | `--space-2xl` | `48px` | `12` | Major section separation |
| `3xl` | `--space-3xl` | `64px` | `16` | Topbar height, large layout spacing |
| `4xl` | `--space-4xl` | `80px` | `20` | Hero and major visual spacing |

---

## 3. Four Typography Sizes

The ERP uses **exactly four semantic typography levels** with font weight (`400`, `500`, `600`, `700`) providing hierarchy instead of inventing arbitrary font sizes:

| Class | Size | Font Family | Usage |
|---|---|---|---|
| `.text-display` | `32px` (fluid min `24px`) | Plus Jakarta Sans | Main page headings & headline dashboard metrics |
| `.text-heading` | `24px` (fluid min `20px`) | Plus Jakarta Sans | Section headings, modal titles, spotlight card titles |
| `.text-body` | `16px` | Inter | Main content, form inputs, primary descriptions, readable clinical info |
| `.text-caption` | `12px` | Inter | Labels, badges, metadata, timestamps, table headers, helper text |

**Rules:**
- Never introduce arbitrary sizes like `10px`, `11px`, `13px`, or `15px`.
- Never render clinical instructions or patient safety info below `12px` (`text-caption`).

---

## 4. Layered Glass Design

Glassmorphism communicates **depth and focus**, never decoration for its own sake:

| Layer | Class | Visual Treatment | Approved Uses |
|---|---|---|---|
| **Layer 1 — Base** | `.glass-base` (`Card variant="default"`) | Solid `#FFFFFF`, subtle `#E5ECE7` border, soft card shadow | Medical records, EMR forms, prescription tables, billing tables, inventory tables |
| **Layer 2 — Elevated** | `.glass-surface` (`Card variant="glass"`) | `rgba(255,255,255,0.8)`, `blur(16px)`, subtle white border | Top application header, selected dashboard highlights, marketing showcase cards |
| **Layer 3 — Floating** | `.glass-floating` (`Card variant="floating"`) | `rgba(255,255,255,0.92)`, `blur(20px)`, strong ambient shadow | Modals, notification popovers, global search dropdown, floating menus |
| **Dark Spotlight** | `.glass-dark` (`Card variant="dark"`) | `#14221B` with subtle mint top-right illumination | Executive KPI spotlight, Active Consultation card, Login hero |

**Fallbacks & Accessibility:**
- `@supports not (backdrop-filter: blur(16px))` degrades cleanly to solid `#FFFFFF`.
- `@media (prefers-reduced-transparency: reduce)` disables translucency and blur automatically.

---

## 5. Ambient Lighting

Soft, diffused radial mint gradients create calm spatial depth without neon glare:

- `.ambient-background` — App shell & login canvas backdrop (`12%` / `8%` mint radial glow over `#F7FAF8`).
- `.ambient-spotlight` — Empty states, highlight cards, and focused welcome blocks.
- `.ambient-nav-active` — Selected sidebar navigation pill with a subtle inner mint ring.

**Rule:** Never place strong gradients behind dense clinical tables, prescription lines, or billing figures.

---

## 6. Nexmool Color System

| Role | Token | Hex |
|---|---|---|
| Primary Background | `--color-bg-primary` | `#FFFFFF` |
| Secondary Background | `--color-bg-secondary` | `#F7FAF8` |
| Primary Mint | `--color-mint-200` | `#A5F5C8` |
| Deep Mint (AA safe text/accents) | `--color-mint-500` / `--color-mint-700` | `#237A52` |
| Primary Text | `--color-text-primary` | `#17221C` |
| Secondary Text | `--color-text-secondary` | `#4F5E55` |
| Muted Text | `--color-text-muted` | `#5A6860` |
| Dark Surface | `--color-bg-dark` | `#14221B` |
| Border Subtle | `--color-border-subtle` | `#E5ECE7` |

**Semantic Status Tokens:** `success`, `warning`, `danger`, `info`, `pending`, `completed`, and `cancelled` are all contrast-hardened for WCAG 2.2 AA (`>= 4.5:1`). Never use bright mint as small text on white.

---

## 7. Motion & Interaction

- Timing tokens: `--duration-fast` (`150ms`), `--duration-base` (`220ms`), `--duration-slow` (`320ms`).
- Easing curve: `--ease-editorial` (`cubic-bezier(0.22, 1, 0.36, 1)`).
- Framer Motion drives restrained route entrances, modal transitions, and mobile drawer slides.
- Respects `prefers-reduced-motion` globally in both CSS and Framer Motion.
- Critical healthcare actions (dispensing, confirming doses, signing notes) remain immediate and predictable.
