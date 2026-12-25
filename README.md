# KWENTO — Every place has a story.

KWENTO is a mobile-first, anonymous, location-based storytelling platform for people across the Philippines. Discover stories on a dark, golden interactive map, read them in Explore, get surprised in Random, and share your own kwento — privately, with no likes, comments, followers, or direct messages.

Built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui (Base UI)**, **MapLibre GL JS**, and **Supabase** (Postgres + Row Level Security + Auth).

---

## Features

| Area | What it does |
| --- | --- |
| **Home map** (`/`) | Full-screen dark MapLibre map of the Philippines. Golden glowing markers, marker clusters, emotion filter chips, zoom / pan / recenter, logo top-left, menu top-right, welcome message with a live kwento count, and a prominent **Share Your Kwento** CTA. If stories exist but none have a place yet, the map says so and links to Explore instead of pretending the community is empty. Stories that only have a city/province (e.g. added by hand in Supabase) are pinned using the built-in place list. No location permission is requested on load. |
| **Explore** (`/explore`) | Vertical story cards with emotion filters, search, title (if present), preview, emotion label, approximate place, and relative date with clock time (Philippine Standard Time). Tapping a card opens an animated modal with the full kwento (no page reload) with save-for-offline, share, copy link, postcard, place link, full page, and report actions. |
| **Random** (`/random`) | One random **published database** story with optional region and emotion filters, clear filters, an honest empty state, and a gold **Another One** button. The current kwento can be saved offline, shared, copied, opened as a postcard, or followed to its place page / full page. Shows "We're still collecting stories. Come back soon." when there are no stories yet. |
| **Share** (`/share`) | Requires a signed-in account. A 4-step stepper - **1 Feeling** (9 emotions including a custom "Other"), **2 Kwento** (optional title + 10-1,500 character story), **3 Place** (approximate location / searchable picker with **all 1,644 cities and municipalities** across all 17 regions, including Isabela City and Lamitan in Basilan / no location), **4 Preview** (choose to show your username or post anonymously and review a live preview) - then **Publish Kwento**. Nothing is posted from the Place step; publishing only happens after the preview confirmation. Progress autosaves to this device per account and can be resumed from My Kwentos. At the top of the Kwento step, **Need a spark?** offers four simple tappable story starters (with Shuffle for more); tapping one drops its first line into the story box where it can be edited freely. New stories are auto-approved and go live immediately. The success screen shows a preview plus share, copy link, postcard, map deep link, My Kwentos, and "Share another kwento" actions. |
| **Story detail** (`/story/[id]`) | Title (if any), full story, emotion, approximate place linking to its place page, publication date **and time**, native share, save-for-offline, copy link, postcard download, and report. Only published stories are reachable. |
| **Place pages** (`/place/[slug]`) | Each city or municipality has a shareable page (e.g. `/place/baguio-city`, with aliases like `/place/baguio`) listing its published kwentos, with canonical URLs, metadata, and its own postcard image. |
| **Postcards** (`/story/[id]/postcard`, `/place/[slug]/postcard`) | 1200×630 shareable PNG images generated with `next/og` (`ImageResponse`) for a story or place, with matching OG/Twitter metadata on the HTML pages. |
| **My Kwentos** (`/my-kwentos`) | Private account collection of every kwento the signed-in storyteller has shared, including anonymous ones only they can see. Also surfaces any in-progress local draft and links to Saved kwentos. |
| **Saved kwentos & offline** (`/saved`, `/offline`) | Tap **Save** on any story to keep a small snapshot in this browser (`localStorage`) - works for guests too and needs no server. Saved kwentos open in the story modal and on `/saved` even with no signal, each with read, share, copy link, and remove actions. A service worker caches the app shell, RSC payloads, static chunks, and (capped) map tiles, falling back to `/offline` when a page isn't available. Install KWENTO from `/more` or the browser's install prompt (with step-by-step Add-to-Home-Screen guidance on iOS) using the generated PNG/maskable icons and web manifest. |
| **Public usernames** (`/[username]`) | e.g. `kwento.site/buildwithjaym` - a public storyteller page listing that account's published kwentos with dates and times. Email addresses are never exposed. |
| **More** (`/more`) | About KWENTO, How KWENTO Works, Saved Kwentos, Privacy Policy, Community Guidelines, Report a Story, Settings, account access, and an Install KWENTO card. |
| **Accounts** (`/login`, `/more/settings`) | Email + password sign-in/sign-up with a unique username. An account is required to share a kwento; reading, exploring, and Random stay anonymous. |
| **Moderation** (`/admin`) | Protected dashboard: removal of published stories, reports queue (reasons: inappropriate content, harassment, spam, personal information, other), a review queue for any legacy pending stories, and a full moderation history log. Reporter identity is never stored or shown. |
| **Navigation** | Mobile bottom nav with exactly **four** items — Home, Explore, Random, Share (gold circle, far right). Desktop gets a left sidebar with the same hierarchy. Secondary links live under More, never in the primary nav. |

Intentionally **not** included: public following, likes/reactions, comments, direct messages, XP/gamification, AI-generated stories, or complex notifications.

---

## 1. Quick start

```bash
# 1. Install dependencies
npm install --legacy-peer-deps

# 2. Configure environment
#    Copy .env.example to .env.local and fill in your Supabase project values.
#    (Only the public project URL and publishable/anon key are needed.)

# 3. Run the database migration (see section 2 below), then:

# 4. Start the dev server
npm run dev
```

Open <http://localhost:3000>.

> **Note:** KWENTO is fully database-driven — there is no sample/seed content. If the Supabase project hasn't been migrated yet (or env vars are missing), lists simply show an honest empty state (“No kwentos here yet.”, and Random shows “We're still collecting stories. Come back soon.”). As soon as you sign in and publish your first story, it appears on the map, in Explore, in Random, and on its `/story/[id]` page. If you previously ran older migrations, **re-run `supabase/migrations/0001_init.sql` and then `supabase/migrations/0002_anonymous_stories.sql`** so `submit_story` is account-only and auto-approving, stories inserted directly in the Supabase Table Editor default to `approved`, legacy `pending` rows are published, and anonymous posting masks authors in the public views. Stories published without a location appear in Explore/Random/profile pages but cannot have a map pin — the home map explains this and links to Explore.

### Environment variables (`.env.local`)

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Project URL, e.g. `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ✅ | Publishable key (`sb_publishable_…`) or legacy anon key. Safe for the browser. |
| `NEXT_PUBLIC_SITE_URL` | — | Canonical site URL, default `https://kwento.site` |
| `RATE_LIMIT_SALT` | — | Extra salt for anonymous rate-limit fingerprints |

**No service-role key is needed anywhere.** All writes go through `security definer` Postgres functions that validate input, enforce rate limits, require a signed-in account for new stories, and publish new stories immediately (`status = 'approved'`, `approved_at = now()`). The service-role/secret key must never be placed in a `NEXT_PUBLIC_*` variable.

---

## 2. Supabase setup

### 2.1 Run the migration

1. Open your Supabase project → **SQL Editor** → **New query**.
2. Paste the entire contents of [`supabase/migrations/0001_init.sql`](./supabase/migrations/0001_init.sql) and click **Run**.
3. Open another **New query**, paste [`supabase/migrations/0002_anonymous_stories.sql`](./supabase/migrations/0002_anonymous_stories.sql), and click **Run**.

Both migrations are idempotent. `0001_init.sql` creates:

- **Tables**: `profiles`, `stories` (new rows default to `status = 'approved'` with `approved_at` set, including rows added by hand in the Table Editor), `reports`, `moderation_logs`. Re-running the migration also backfills legacy `pending` rows to `approved` so they go live immediately.
- **Indexes**: status, status+emotion, publication date (partial, approved only), emotion+publication date, approximate location, author, pending queue, rate-limit fingerprints, GIN full-text search on `search_vector`, report and moderation-log lookups, case-insensitive username lookup
- **Public views** (the only data anonymous visitors can read):
  - `public_stories` — approved stories only, with coordinates rounded to 2 decimals (~1.1 km). Columns: `id, title, message, emotion, custom_emotion, city, province, latitude, longitude, author_id, author_username, status, created_at, approved_at`.
  - `public_profiles` — `id, username, display_name, bio, created_at, story_count` (no email, no admin flag).
- **RPC functions** (called from Server Actions):
  - `submit_story(...)` — **signed-in accounts only** (`AUTH_REQUIRED` when `auth.uid()` is null); validates the kwento, rounds coordinates server-side, sets `author_id = auth.uid()`, and inserts as **auto-approved** (`status = 'approved'`, `approved_at = now()`); rate limit: 5 stories per hour per fingerprint and 10 per hour per account.
  - `submit_report(story_id, reason, details, reporter_hash)` — only for approved stories; one open report per story per fingerprint; 5 reports/hour.
  - `moderate_story(story_id, action, notes)` — admin-only (`approved` / `rejected` / `removed`); removing a story auto-resolves its open reports; writes to `moderation_logs`.
  - `resolve_report(report_id, status)` — admin-only (`reviewed` / `resolved` / `dismissed`).
- **Triggers**: auto-create a profile from `auth.users` metadata (`username`), `updated_at` maintenance.
- **Row Level Security**:
  - `anon` can only `select` from the two public views and execute `submit_report`. `submit_story` is granted to `authenticated` only.
  - `authenticated` users can read/update only their own profile (username, display name, bio) and read their own stories; admins (`is_admin()`) can read everything for moderation.
  - No direct table writes are granted to `anon` or `authenticated`.
- **Grants** explicitly revoke broad defaults and grant the minimum required surface.

Then `0002_anonymous_stories.sql` adds the `is_anonymous` column, replaces `submit_story` with the 10-argument version that accepts `p_is_anonymous` (dropping the old 9-argument overload), hides `author_id` / `author_username` on anonymous rows in `public_stories`, excludes anonymous stories from `public_profiles.story_count`, and reloads the PostgREST schema cache.

### 2.2 Auth settings

In Supabase → **Authentication**:

- **Providers → Email**: enabled by default.
- **Confirm email**: for local development you can turn this **off** so sign-up signs you in immediately. If it stays on, new users must click the emailed link before signing in (the app shows a “check your email” message).
- **URL Configuration → Site URL**: set to `https://kwento.site` (or `http://localhost:3000` for local dev) and add both to **Redirect URLs**.

### 2.3 Create your moderator account

1. Run the app and open `/login` → **Create account**. Pick your username (e.g. `buildwithjaym`) and email/password.
2. In the SQL Editor, promote that account:

```sql
update public.profiles
   set is_admin = true
 where username = 'buildwithjaym';
```

3. Sign in at `/login?next=/admin` (or visit `/admin`). The **Moderation dashboard** is now available, and a moderator link also appears on `/more` and `/more/settings`.

### 2.4 Publish a first story

- Sign in at `/login` (or create an account), then open `/share`.
- Walk through the four steps: **1 Feeling**, **2 Kwento**, **3 Place**, **4 Preview**. On the preview step choose to show your username or post anonymously, review the live preview, then press **Publish Kwento**.
- The story is auto-approved and appears **immediately** on the map, in Explore, in Random, on its `/story/[id]` page, and (unless posted anonymously) on your `/[username]` page. The success screen links directly to the live story.
- To remove a story that breaks the guidelines, use `/admin` → **Published → Remove** or **Reports → Remove story**.

---

## 3. How the app is structured

```
app/
  layout.tsx              Fonts, metadata, dark shell, toaster
  page.tsx                Home map (cached approved stories)
  explore/page.tsx        Explore list
  random/page.tsx         Random (DB-only published stories, region/emotion filters)
  place/[slug]/           Place story page + postcard route
  saved/page.tsx          Device-local saved kwentos (offline reading list)
  offline/page.tsx        Offline fallback page
  my-kwentos/page.tsx     Private account story list + local draft resume
  share/page.tsx          Auth gate + 4-step story stepper (preview & confirm)
  story/[id]/page.tsx     Public story detail + share/save/report
  story/[id]/postcard/    Story postcard image (1200×630 PNG)
  [username]/page.tsx     Public profile page (kwento.site/username)
  more/                   More menu, about, how-it-works, privacy, guidelines, settings
  report/page.tsx         Pick a published story to report
  login/                  Sign in / create account (server actions)
  admin/                  Moderator guard, data loading, server actions, dashboard
  actions/                Story submission, report, profile update server actions
  manifest.ts             Web app manifest (PNG/maskable icons, shortcuts, standalone)
  globals.css             KWENTO theme tokens, utilities, animations, MapLibre styling
components/
  brand/                  KWENTO wordmark + sunset banner
  layout/                 App shell, 4-item bottom nav, desktop sidebar, back button
  map/                    Home map overlay + MapLibre clustering map
  story/                  Cards, artwork, badges, save/share/postcard/report buttons
  pwa/                    Service worker registration, offline banner, install card/prompt
  saved/                  Saved kwentos view (device-local reading list)
  explore/, random/, share/, settings/, auth/, admin/, report/, content/, profile/
lib/
  types.ts, emotions.ts, locations.ts, format.ts, validation.ts, security.ts
  drafts.ts, prompts.ts, postcards.ts, pwa.ts, saved-stories.ts
  data/ph-places.json    All 1,644 PH cities & municipalities ([city, province, lat, lng])
  content.ts              Static copy for About / How it works / Privacy / Guidelines
  admin-types.ts          Shared dashboard row types
  auth.ts                 Session + profile helper
  data/                   Cached data layer (`use cache`, cacheTag, cacheLife)
  supabase/               Browser, server (cookie-based), public (anon), env helpers
public/
  sw.js                   Service worker v2 (offline pages, RSC, static, capped map cache)
  icons/                  Generated PNG + maskable + Apple touch icons
  maplibre/               Vendored MapLibre GL worker
scripts/
  sync-maplibre-worker.mjs, generate-pwa-icons.mjs
proxy.ts                  Refreshes Supabase auth cookies on navigation
supabase/migrations/0001_init.sql
supabase/migrations/0002_anonymous_stories.sql
```

### Data flow & security model

- **Public reads** use a stateless anon Supabase client against `public_stories` and `public_profiles` only. These views are `security_barrier` views; the base tables are not readable by `anon`.
- **Writes** never come from the browser directly to tables. Server Actions validate with `zod`, resolve/round/manually validate locations server-side, hash the request fingerprint (IP + user agent + scope, salted SHA-256, truncated) for rate limiting, and call the `submit_story` / `submit_report` RPCs. Raw IPs are never stored. `submitStoryAction` requires a signed-in session (verified again by `auth.uid()` inside the database) and only runs after the preview confirmation; passing `p_is_anonymous: true` keeps the author in the database for moderation but hides `author_id` and `author_username` in the public views.
- **Approximate location only**: GPS results are rounded to 2 decimals (~1.1 km) on the client, on the server, and again by the database view; manual places use city/municipality coordinates from `lib/data/ph-places.json` (1,644 cities and municipalities across 84 province-level entries, with regions, including Isabela City and Lamitan in Basilan, plus Davao Occidental, Dinagat Islands, and Maguindanao del Norte / del Sur). Exact GPS is never saved or shown. Stories that carry only a city or province (for example rows added by hand in Supabase) get their coordinates resolved in the cached data layer via `resolveStoryLocation`, so they still appear as pins on the map. Place data is derived from Wikipedia's list of cities and municipalities in the Philippines (CC BY-SA).
- **Admin reads** use the cookie-authenticated Supabase client under RLS. `is_admin()` is re-checked inside every privileged RPC. The dashboard never selects `reporter_hash` or `anonymous_user_id`.
- **Caching**: public data getters use Next.js `'use cache'` with tags (`stories`, `story-<id>`, `profiles`, `profile-<username>`, `profile-stories-<username>`). Story submission, moderation, and profile updates call `revalidateTag(..., { expire: 0 })` so changes appear immediately. The admin page itself is always dynamic.

### Moderation workflow

- **Pending**: kept for any legacy pending stories (new submissions are auto-approved and the migration re-run publishes anything left in this queue, so this tab is normally empty); approve or reject with an optional note (recorded in history).
- **Reports**: open reports from readers with reason + optional details and a linked story preview. Actions: mark reviewed, resolve, dismiss, or remove the story (which resolves related reports automatically).
- **Published**: browse live stories (with date and time), open them, or remove with an optional reason.
- **History**: every moderation action with moderator username, timestamp, and notes.

Reports are anonymous: no reporter identity is ever stored or displayed.

---

## 4. Design system

| Token | Value | Use |
| --- | --- | --- |
| Background | `#0B0B0D` | App background, map base |
| Surface | `#141416` | Secondary panels |
| Card | `#1B1B1E` | Story cards, dialogs |
| Gold | `#FFC629` | Primary actions, active states, markers |
| Gold soft | `#E5A817` | Gradients, glows |
| Cream text | `#F5F1E8` | Primary text |
| Ash text | `#A0A0A0` | Secondary text |
| Line | `#303034` | Borders |

- **Typography**: Plus Jakarta Sans (body), Fraunces (display serif), Kaushan Script (KWENTO wordmark).
- **Map**: MapLibre GL JS with CARTO dark-matter vector tiles recoloured to midnight + gold (with a raster fallback), a GeoJSON source with clustering, and custom HTML markers styled in `globals.css` (`.kw-marker`, `.kw-cluster`). MapLibre's web worker is served from `public/maplibre/maplibre-gl-worker.mjs` and pointed to with `maplibregl.setWorkerUrl(...)` — MapLibre v6 derives its default worker URL from `import.meta.url`, which breaks under Turbopack ("Worker failed to load"). `scripts/sync-maplibre-worker.mjs` copies the worker from `node_modules` on `postinstall`, `predev`, and `prebuild`; committing the copied file keeps deploys working without extra steps.
- **No external images, no emoji glyphs**: story artwork is generated from the story's emotion with CSS gradients, and every emotion is represented by a consistent Lucide line icon (`components/story/emotion-icon.tsx`) so the UI renders identically on every device. Story dates and times are formatted in Philippine Standard Time (`Asia/Manila`).

---

## 5. Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Sync the MapLibre worker, then start the development server |
| `npm run build` | Sync the MapLibre worker, then production build (Turbopack) |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `node scripts/sync-maplibre-worker.mjs` | Manually re-copy `public/maplibre/maplibre-gl-worker.mjs` after upgrading `maplibre-gl` (also runs on `postinstall`) |
| `node scripts/generate-pwa-icons.mjs` | Regenerate the PNG / maskable / Apple touch icons in `public/icons/` from the `/icon.svg` motif |

---

## 6. Offline reading & install (PWA)

- **Saved kwentos** are private snapshots kept in `localStorage` (`kwento:saved-stories:v1`), capped at 100 entries and sanitized so only public story fields are stored. Guests can save stories too; saved cards open in the story modal on `/saved` with no network.
- **Saving a story** also asks the active service worker (`CACHE_STORY`) to warm that story's HTML page and referenced `/_next/static/` chunks, so "Open full page" works offline after the story is served once.
- **Service worker** (`public/sw.js`, `kwento-v2-*` caches):
  - Precaches `/`, `/offline`, `/saved`, the manifest/icons, the MapLibre worker, the CARTO style, and static chunks discovered from those pages.
  - Navigations are network-first with a short timeout when a cached copy exists; offline falls back to the cached page or `/offline`.
  - RSC requests are cached under a URL without the random `_rsc` nonce; partial prefetch responses are never cached.
  - Static assets are cache-first in production and network-first in dev (`/sw.js?dev=1`), while `/manifest.webmanifest` is network-first.
  - Map tiles/styles are cache-first in `kwento-v2-map` with the tile count capped (~140 tiles / 220 entries).
  - Account-sensitive routes (`/admin`, `/login`, `/my-kwentos`, `/share`, `/report`, `/more`), `/api/`, Supabase and non-CARTO third-party requests are never cached and skip the worker.
  - SW updates call `SKIP_WAITING` and reload once so HTML and chunks stay in sync; old `kwento-*` caches are deleted on activate.
- **Install UI**: `app/manifest.ts` exposes PNG + maskable icons, shortcuts (Saved, Random, Share), standalone display; root metadata adds `manifest`, icon links, and `appleWebApp`. The PWA prompt store (`lib/pwa.ts`) catches `beforeinstallprompt`; Chromium gets a native install button, while iOS gets explicit Share → Add to Home Screen steps on `/more`, `/saved` (compact strip), and a dismissible global nudge after saving a story.
- **Testing offline**: production builds (`npm run build && npm run start`) give the full immutable asset caching; dev still registers a dev-aware worker for offline checks. Service worker caching requires a secure context (`https://` or `localhost`).

---

## 7. Deploying

1. Push the repository to GitHub/GitLab and import it into Vercel (or any Next.js host).
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (and optionally `NEXT_PUBLIC_SITE_URL`, `RATE_LIMIT_SALT`) to the project's environment variables.
3. Point `kwento.site` at the deployment and set it as the Supabase **Site URL**.
4. Run `supabase/migrations/0001_init.sql` and then `supabase/migrations/0002_anonymous_stories.sql` against your production Supabase project (re-run both if you migrated before anonymous posting was added).
5. Promote your moderator account with the `update public.profiles …` statement from section 2.3.

---

Made with care in the Philippines. Every place has a story — including yours.
