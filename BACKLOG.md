# pittimps.com — Backlog

## Open

### Expand Pittsburgh Premodern Community Photo Strip
- **Status:** 3-photo framed strip live (`community-lobstercon.webp`, `community-everdr3d.webp`, `community-local-tournament.webp`).
- **Next:** Keep rotating/adding candid photos from local Pittsburgh Premodern meetups / tournaments as they're taken (convert to resized WebP before committing).

### Add `@types/node` to Typecheck `vite.config.ts`
- **Next:** Add `@types/node` devDependency and a `tsconfig.node.json` project reference so `npm run check` also typechecks `vite.config.ts`.

### Compress Static PNG Assets
- **Next:** Optimize `public/apple-touch-icon.png` (63 KB for 180x180) and `public/og-card.png` (155 KB for 1200x630) with lossless/quantized PNG compression.

### Verify The Vault 2027 Event Link
- **Note:** Current Vault tournament entries link to `https://vaultgamestore.com/blogs/news/2026-quarter-2-special-events-2`; verify whether a newer 2027 events URL has been published.

### Investigate Automatic Local Premodern Events via Wizards Event API
- **Goal:** Automatically discover and list local Pittsburgh-area Premodern (and/or Legacy) Magic: The Gathering events on `pittimps.com` instead of relying solely on manual edits to `public/events.md`.
- **Architecture Note:** Per `AGENTS.md`, `pittimps.com` must not leak visitor IPs to third-party APIs or relax CSP (`connect-src`). Prefer a **scheduled GitHub Actions workflow or build-time sync script** that queries the Wizards Event Reservations API and updates `public/events.md` (or generates a static JSON/Markdown feed) rather than fetching `api.tabletop.wizards.com` from the browser.
- **Reference Coordinates:** Pittsburgh (`lat=40.3205701`, `lng=-80.08701549999999`).
- **API Endpoints to Investigate:**
  - **List stores:**
    ```text
    https://api.tabletop.wizards.com/event-reservations-service/Organizations/by-location?lat=40.3205701&lng=-80.08701549999999&maxMeters=16093&pageSize=10000&isPremium=false
    ```
  - **List MTG events:**
    ```text
    https://api.tabletop.wizards.com/event-reservations-service/events/search?lat=40.3205701&lng=-80.08701549999999&isPremium=false&tag=magic:_the_gathering&maxMeters=16093.4&pageSize=10&page=0&sort=date&sortDirection=asc
    ```
  - **List 25 most recent Legacy events (50-mile radius):**
    ```text
    https://api.tabletop.wizards.com/event-reservations-service/events/search?lat=40.3205701&lng=-80.08701549999999&isPremium=false&tag=magic:_the_gathering&tag=legacy&maxMeters=80467&pageSize=25&page=0&sort=date&sortDirection=asc
    ```
  - **Get store information:**
    ```text
    https://api.tabletop.wizards.com/event-reservations-service/Organizations/by-ids?ids=5838
    ```
- **Investigation Tasks:**
  - Verify whether Premodern has a dedicated `tag=` in the Wizards API or if events must be matched by `title` / `description` keywords (e.g., `premodern`) across `tag=magic:_the_gathering` (or `tag=legacy` / `casual`) results.
  - Check response schema, rate limits, auth/header requirements (if any), and how store IDs map to store names/addresses.
  - Design deduplication/merge logic so manually curated events in `public/events.md` are preserved alongside auto-discovered Wizards events.

## Done
- [x] **Set explicit `Content-Type` headers & prune orphaned blobs in `.github/workflows/deploy.yml`**: replaced `azure/CLI@v2` wrapper with native `az` CLI, mapped explicit MIME types (including `image/webp`, `font/woff2`, `font/woff`, `text/calendar`, and UTF-8 charsets), shortened cache TTL for `sitemap.xml` and `llms.txt`, and pruned orphaned non-`assets/*` blobs.
- [x] **Fix pre-rendered `.ics` links, Safari blob revocation, and shared event helpers**: emitted static `dist/events/*.ics` files at build time, deferred `URL.revokeObjectURL`, replaced `Date.parse` with explicit month lookup, added `<time datetime>`, unique `.ics` `aria-label`s, enriched JSON-LD `PostalAddress`, and updated `sitemap.xml` `<lastmod>` from git history.
- [x] **Add `src/vite-env.d.ts`, PR build verification, and SHA-pinned GitHub Actions**.
