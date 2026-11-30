# Pitt Imps Style Guide for Agents

This document defines the visual, structural, and code conventions for **pittimps.com** so future updates to pages, components, and copy stay consistent with the site's warm steel-city charcoal and Pittsburgh Gold aesthetic.

---

## 1. Visual Identity & Aesthetic

* **Theme:** Warm charcoal & iron-black canvas (`#0e0d0c`) with the `160px x 80px` Pittsburgh tied-arch bridge lattice in `body::before`, paired with flat solid matte surfaces (`#171513`), crisp `1px` iron borders (`#2b2723`), a `3px` Pittsburgh Gold (`#ffb81c`) top stripe on the navbar, and bold uppercase display headings. No frosted glassmorphism or ambient glow blobs.
* **Stacking Context:** `body::before` sits at `z-index: 0`, while `main` and `.site-footer` sit at `z-index: 1` (leaving `.navbar` at `z-index: 100` and `#discord-modal` at `z-index: 200`).
* **Tone:** Clean, restrained, modern. Avoid heavy multi-color gradients, neon clutter, or gratuitous animations.
* **Tokens First:** Always reference the CSS custom properties defined in [`src/style.css`](src/style.css) rather than hardcoding hex or `rgba(...)` colors.

---

## 2. Color Tokens & Semantic Palette

| Token | Value | Usage |
| :--- | :--- | :--- |
| `--bg-color` | `#0e0d0c` (`--c-iron-950`) | Page canvas |
| `--bg-surface` | `#171513` (`--c-iron-900`) | Event cards, modals, date blocks |
| `--bg-surface-hover` | `#201d1a` (`--c-iron-850`) | Hover state for solid surfaces |
| `--bg-inset` | `#11100e` | Secondary buttons, recessed elements |
| `--text-primary` | `#f5f1ea` (`--c-iron-50`) | Headings, primary labels |
| `--text-secondary` | `#c8c0b4` (`--c-iron-300`) | Body copy, descriptions, subtitles |
| `--text-muted` | `#8e8579` (`--c-iron-400`) | De-emphasized metadata, empty states, icons |
| `--accent-color` | `#ffb81c` | Primary CTAs, navbar stripe, event left bar, links |
| `--accent-hover` | `#e5a310` | Hover state for accent elements |
| `--accent-alpha` | `rgba(255, 184, 28, 0.12)` | Subtle accent tint (e.g., `.nav-cta`) |
| `--accent-border` | `rgba(255, 184, 28, 0.36)` | Accent hover borders |
| `--border-color` | `#2b2723` (`--c-iron-800`) | Hairline dividers, card borders |
| `--border-strong` | `#3f3932` (`--c-iron-700`) | Secondary button borders, emblem & card framing |
| `--nav-bg` | `rgba(14, 13, 12, 0.94)` | Sticky header background |

---

## 3. Typography

* **Display Font (`--font-display`):** `'Barlow Condensed', system-ui, sans-serif` (weights `700`–`800`, self-hosted via `@fontsource/barlow-condensed`) for uppercase `h1`, `h2`, `.brand-text`, and event date numbers.
* **Body Font (`--font-family`):** `'IBM Plex Sans', system-ui, -apple-system, sans-serif` (weights `400`–`700`, self-hosted via `@fontsource/ibm-plex-sans`).
* **Monospace (`--font-mono`):** `'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace` (weights `400`–`500`, self-hosted via `@fontsource/ibm-plex-mono`) for kickers, metadata labels, captions, event months/ranges, and action links.
* **Tabular Numerals:** Apply `font-variant-numeric: tabular-nums` to numeric date blocks (`.event-date .day`).

---

## 4. Layout, Spacing & Responsiveness

* **Document Shell:** Sticky blurred `.navbar`, flex-growing `<main class="page-content">`, and bottom `.site-footer` (`margin-top: auto`).
* **Container:** `.container` uses `max-width: 960px`, `margin: 0 auto`, `padding: 0 2rem` (`0 1rem` at `max-width: 640px`).
* **Vertical Rhythm:** `gap: 3rem` between major sections (`2rem` on mobile).
* **Border Radius:** `var(--border-radius)` (`8px`) for `.glass-panel`, `.highlight-box`, `.btn`, and `.nav-cta`; `12px` for the MTG card frame; `999px` for circular logo emblems.
* **Breakpoints:**
  * `max-width: 768px` - Collapses two-column `.about-panel` to single column and resets `.mtg-card` 3D tilt.
  * `max-width: 640px` - Mobile padding adjustments, `44px` minimum touch targets on nav/footer/modal links, stacked full-width hero and modal CTAs.
  * `max-width: 400px` - Compacts `.nav-cta` to icon-only and scales `.brand-text` so the navbar fits narrow screens without wrapping.
* **Hover & Motion Guards:**
  * Wrap hover lift/scale transforms in `@media (hover: hover)` so touch devices do not get stuck in hover states.
  * Respect `@media (prefers-reduced-motion: reduce)` by disabling smooth-scroll and 3D card tilt transforms.

---

## 5. Component & Asset Patterns

* **Primary Cards (`.glass-panel`):** `backdrop-filter: blur(12px)`, `1px solid var(--glass-border)`, `8px` radius, `2rem` padding (`1.25rem` on mobile). Add `.interactive` when hover lift (`-2px`) + `--accent-border` highlight is desired.
* **Nested Sub-Cards (`.highlight-box`):** Inside a `.glass-panel`, use `background: rgba(15, 23, 42, 0.55)`, `1px solid var(--border-color)`, and `0.85rem 1rem` padding in a responsive grid (`repeat(auto-fit, minmax(min(170px, 100%), 1fr))`).
* **Buttons:**
  * **Primary (`.btn-primary`):** `background: var(--accent-color)`, `color: var(--c-slate-950)`, `font-weight: 600`.
  * **Secondary (`.btn-secondary`):** `background: var(--bg-surface)`, `border: 1px solid var(--border-color)`, `color: var(--text-primary)`, hover `border-color: var(--accent-color)`.
* **Brand Assets:**
  * **Logo:** [`public/pitt-imps-emblem.jpg`](public/pitt-imps-emblem.jpg) - Square circular Pitt Imps emblem on a dark slate inner background, framed in CSS with `border-radius: 999px` and `1px solid var(--accent-border)`.
  * **Favicon:** [`public/favicon.svg`](public/favicon.svg) - Scalable SVG Pit Imp silhouette on a `#0f172a` badge with `#ffb81c` ring, paired with `<link rel="alternate icon" type="image/jpeg" href="/pitt-imps-emblem.jpg" />`.
* **Hero & About Sections:** Sit directly on the bridge-lattice canvas separated by `1px solid var(--border-color)` hairlines rather than stacked bordered cards.
* **Event Cards (`.glass-panel.event-card`):** Flat matte `--bg-surface` cards (`3px` radius, `1px solid var(--border-color)`), with the first upcoming event highlighted via `.event-card.is-next` (left gold stripe, no `Next Up` pill) and flat inline monospace action links.
* **Pit Imp Card (`.mtg-card`):** Crisp static card framing without mouse-tracking 3D tilt or foil overlays.
* **Discord Invite Modal:** All Discord invite links use `data-discord-invite` to open `#discord-modal`, informing visitors that the link is a temporary invite and they should introduce themselves for a permanent role.

---

## 6. Security & Markup Conventions

* **Icons:** Use inline SVGs (`fill="currentColor"` or `stroke="currentColor"`, `aria-hidden="true"`) rather than external icon libraries.
* **No `innerHTML` Injection:** Build dynamic DOM nodes (such as event cards from [`public/events.md`](public/events.md)) using `document.createElement`, `document.createElementNS`, and `textContent` in [`src/main.ts`](src/main.ts).
* **External Links:** Always include `target="_blank" rel="noopener noreferrer"`.
* **SEO & Head Metadata:** Keep `<meta name="theme-color" content="#020617" />`, `<meta name="description" ... />`, and Open Graph tags up to date in [`index.html`](index.html) and [`404.html`](404.html).
