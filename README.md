# Pitt Imps Premodern MTG Website

This is the source code for the official website of the **Pitt Imps**, a Pittsburgh-based Premodern format Magic: the Gathering community.

The site is a fast, static web application built with **Vite**, **TypeScript**, and **Vanilla HTML/CSS**, following the warm iron-black and Pittsburgh Gold design system documented in [STYLE_GUIDE.md](STYLE_GUIDE.md).

## Features
- **Build-Time & Dynamic Event Parsing**: Upcoming events are parsed from [`public/events.md`](public/events.md) using shared helpers in [`src/events.ts`](src/events.ts). [`vite.config.ts`](vite.config.ts) pre-renders the event cards, `Event` JSON-LD structured data, and static `.ics` calendar downloads under `dist/events/` at build time; [`src/main.ts`](src/main.ts) refreshes them client-side using safe DOM construction.
- **Warm Steel-City Charcoal & Gold UI**: Matte dark iron (`#0e0d0c`) canvas with the Pittsburgh tied-arch bridge lattice backdrop, self-hosted `Barlow Condensed` / `IBM Plex Sans` / `IBM Plex Mono` (`latin` subset via `@fontsource/*`), Pittsburgh Gold (`#ffb81c`) accents, and a static Pit Imp card showcase.
- **Custom Branding**: Circular Pitt Imps emblem ([`public/pitt-imps-emblem.webp`](public/pitt-imps-emblem.webp) / [`public/pitt-imps-emblem-sm.webp`](public/pitt-imps-emblem-sm.webp)) and scalable SVG Pit Imp favicon ([`public/favicon.svg`](public/favicon.svg)).
- **Automated Daily Builds & Safe Deploys**: Deployed to Azure Storage (`$web`) via GitHub Actions on push to `main`, manual `workflow_dispatch`, and a daily scheduled cron (`15 5 * * *` UTC) so past events expire cleanly. Deployments set explicit `Content-Type` headers (including `image/webp`, `font/woff2`, `text/calendar`, and UTF-8 charsets) and prune orphaned non-`assets/*` blobs.

## How to Use `events.md`
To add a new event to the website, open [`public/events.md`](public/events.md) and append an entry using this structure:

```markdown
## Premodern Tournament
- **Date**: MAR 15, 2027
- **Location**: The Vault
- **Details**: 2:00 PM · $20 · Playtest card friendly
- **Link**: https://example.com/event-details
- **Map**: https://maps.google.com/?q=The+Vault
```

`Address`, `Details`, `Time`, `Timezone`, `Link`, and `Map` are optional:
- `Link` and `Map` accept `http://` or `https://` URLs; when provided, the event card renders `Event Info` and `Map` links.
- `.ics` calendar invites derive `LOCATION` from `Address` or the `Map` URL query (falling back to `Location` when neither is available) and include the `Map` URL in `DESCRIPTION`. Use `- **Address**:` if your `Map` link is a short URL (like `maps.app.goo.gl`).
- You can include a year in `Date` (e.g., `MAR 19, 2027`) or a multi-day range (e.g., `MAR 19-21, 2027`).
- Start times (e.g., `2:00 PM`) or time ranges (e.g., `2:00 PM - 6:00 PM`) can be placed inside `Details` or on a separate `- **Time**:` line. Single-day events with a parsed time export timed UTC timestamps in `.ics` calendar invites (defaulting to `America/New_York`, or inferred from location/set via `- **Timezone**:`, with a 4-hour default duration when only a start time is provided); multi-day or untimed events export all-day `VALUE=DATE` entries.
- The parser automatically sorts events chronologically, filters out past events using `America/New_York` time, and displays up to 4 upcoming events.

## Design & Style Conventions
See [STYLE_GUIDE.md](STYLE_GUIDE.md) for color tokens, typography, layout spacing, and component patterns.

## Running Locally

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Typecheck and test (CI-only):
```bash
npm run check   # TypeScript typecheck (tsc --noEmit)
npm run test    # Runs CI-only automated tests (requires GITHUB_ACTIONS=true)
```

4. Build for production:
```bash
npm run build
```

## Contributing
We welcome contributions from Pitt Imps members! Feel free to submit an issue or pull request.

## License
[MIT License](LICENSE)
