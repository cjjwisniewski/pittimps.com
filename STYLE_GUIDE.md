# Pitt Imps Style Guide for Agents

This document defines the visual, structural, and code conventions for **pittimps.com** so future updates stay consistent with the site's warm steel-city charcoal and Pittsburgh Gold aesthetic.

---

## 1. Visual Identity & Aesthetic

* **Theme:** Warm charcoal & iron-black canvas (`#0e0d0c`) with the `160px x 80px` Pittsburgh tied-arch bridge lattice in `body::before` (keep this intact—it's part of the site's core Pittsburgh identity), paired with flat solid matte surfaces (`#171513`), crisp `1px` iron borders (`#2b2723` / `#3f3932`), a `3px` Pittsburgh Gold (`#ffb81c`) top stripe on the navbar, and bold uppercase display headings. No frosted glassmorphism, ambient glow blobs, or 3D hover tilts.
* **Stacking Context:** `body::before` sits at `z-index: 0`, while `main` and `.site-footer` sit at `z-index: 1` (leaving `.navbar` at `z-index: 100`).
* **Tone:** Plain, direct, and grounded in local Pittsburgh Premodern MTG culture. Avoid generic SaaS landing-page scaffolding (kicker + slogan stacks, 3-column spec strips, skeleton loaders for static content) and LLM copywriting clichés.
* **Tokens First:** Always reference the CSS custom properties defined in [`src/style.css`](src/style.css) rather than hardcoding hex or `rgba(...)` colors.

---

## 2. Color Tokens & Semantic Palette

| Token | Value | Usage |
| :--- | :--- | :--- |
| `--bg-color` | `#0e0d0c` (`--c-iron-950`) | Page canvas |
| `--bg-surface` | `#171513` (`--c-iron-900`) | Event board, community photo cards, 404 card |
| `--bg-surface-hover` | `#201d1a` (`--c-iron-850`) | Hover state for solid surfaces |
| `--bg-inset` | `#11100e` | Recessed elements |
| `--text-primary` | `#f5f1ea` (`--c-iron-50`) | Headings, primary labels |
| `--text-secondary` | `#c8c0b4` (`--c-iron-300`) | Body copy, descriptions, subtitles |
| `--text-muted` | `#8e8579` (`--c-iron-400`) | De-emphasized metadata, empty states, icons |
| `--accent-color` | `#ffb81c` | Primary CTAs, navbar stripe, event left bar, links |
| `--accent-hover` | `#e5a310` | Hover state for accent elements |
| `--accent-alpha` | `rgba(255, 184, 28, 0.12)` | Subtle accent tint (e.g., `.community-tag`) |
| `--accent-border` | `rgba(255, 184, 28, 0.36)` | Accent borders |
| `--imp-red` | `#c8372d` | Pit Imp red accent (used in favicon) |
| `--border-color` | `#2b2723` (`--c-iron-800`) | Hairline dividers, card borders |
| `--border-strong` | `#3f3932` (`--c-iron-700`) | Emblem & card framing, event board borders |
| `--nav-bg` | `rgba(14, 13, 12, 0.94)` | Sticky header background |

---

## 3. Typography

* **Display Font (`--font-display`):** `'Barlow Condensed', system-ui, sans-serif` (weights `700`–`800`, self-hosted via `@fontsource/barlow-condensed`) for uppercase `h1`, `h2`, `.brand-text`, and event date numbers.
* **Body Font (`--font-family`):** `'IBM Plex Sans', system-ui, -apple-system, sans-serif` (weights `400`–`700`, self-hosted via `@fontsource/ibm-plex-sans`).
* **Monospace (`--font-mono`):** `'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace` (weights `400`–`500`, self-hosted via `@fontsource/ibm-plex-mono`) for metadata labels, captions, event months/ranges, and action links.
* **Tabular Numerals:** Apply `font-variant-numeric: tabular-nums` to numeric date blocks (`.event-date .day`).

---

## 4. Layout, Spacing & Responsiveness

* **Document Shell:** Sticky `.navbar`, flex-growing `<main class="page-content">`, and bottom `.site-footer` (`margin-top: auto`).
* **Container:** `.container` uses `max-width: 960px`, `margin: 0 auto`, `padding: 0 2rem` (`0 1rem` at `max-width: 640px`).
* **Vertical Rhythm:** `gap: 2.5rem` between major sections (`2rem` on mobile).
* **Border Radius:** `var(--border-radius)` (`3px`) for `.btn` and `.notfound-card`; `10px` for `.mtg-card`; `999px` for circular logo emblems.
* **Breakpoints:**
  * `max-width: 768px` - Collapses `.hero-card`, `.about-panel`, `.community-grid`, and `.event-row` for tablet/mobile viewports.
  * `max-width: 640px` - Mobile padding adjustments, `44px` minimum touch targets on nav, event action, and footer links, stacked full-width hero CTAs.
  * `max-width: 400px` - Scales `.brand-text` so the navbar fits narrow screens without wrapping.
* **Hover & Motion Guards:**
  * Wrap hover states in `@media (hover: hover)` so touch devices do not get stuck in hover states.
  * Respect `@media (prefers-reduced-motion: reduce)` by disabling smooth scrolling.

---

## 5. Component & Asset Patterns

* **Buttons (`.btn-primary`):** `background: var(--accent-color)`, `color: var(--c-iron-950)`, `font-weight: 700`.
* **Brand Assets:**
  * **Logo:** [`public/pitt-imps-emblem.webp`](public/pitt-imps-emblem.webp) (`pitt-imps-emblem-sm.webp` in navbar).
  * **Favicon:** [`public/favicon.svg`](public/favicon.svg) - Scalable SVG Pit Imp silhouette on `#0e0d0c` with `#ffb81c` ring and `#c8372d` fill.
* **Hero & About Sections:** Unboxed sections separated by `1px solid var(--border-color)` bottom hairlines.
* **Community Photos (`.community-grid`):** 3-column grid of framed `.community-figure` cards (`height: auto; aspect-ratio: 4 / 3; object-fit: cover;` on `img`) with `2px solid var(--accent-color)` top border and uniform monospace captions.
* **Events Board (`.events-board`):** Flat matte `--bg-surface` rows (`1px solid var(--border-strong)` top/bottom), with the next upcoming event highlighted via `.event-row.is-next` (left gold bar) and flat inline monospace action links (`Event Info`, `Map`, `.ics`). Pre-rendered at build time in [`vite.config.ts`](vite.config.ts) from [`public/events.md`](public/events.md) and refreshed client-side in [`src/main.ts`](src/main.ts).
* **Pit Imp Card (`.mtg-card`):** Static card framing without 3D tilt or foil overlays.
* **Discord Links:** All Discord invite links point directly to `https://discord.gg/natU8VB4Am` in a new tab (`target="_blank" rel="noopener noreferrer"`).

---

## 6. Security & Markup Conventions

* **Icons:** Use inline SVGs (`fill="currentColor"` or `stroke="currentColor"`, `aria-hidden="true"`) rather than external icon libraries.
* **No `innerHTML` Injection:** Build dynamic DOM nodes (such as refreshed event rows from [`public/events.md`](public/events.md)) using `document.createElement`, `document.createElementNS`, and `textContent` in [`src/main.ts`](src/main.ts), and escape all values in build-time HTML generation.
* **External Links:** Always include `target="_blank" rel="noopener noreferrer"`.
* **SEO & Head Metadata:** Keep `<meta name="theme-color" content="#0e0d0c" />`, `<meta name="description" ... />`, and Open Graph tags up to date in [`index.html`](index.html) and [`404.html`](404.html).
