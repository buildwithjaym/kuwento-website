# KWENTO — Every place has a story.

KWENTO is a mobile-first, anonymous, location-based storytelling platform for people across the Philippines. Discover stories on a dark, golden interactive map, read them in Explore, get surprised in Random, and share your own kwento — privately, with no likes, comments, followers, or direct messages.

Built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui (Base UI)**, **MapLibre GL JS**, and **Supabase** (Postgres + Row Level Security + Auth).

---

## Features

| Area | What it does |
| --- | --- |
| **Home map** (`/`) | Full-screen dark MapLibre map of the Philippines. Golden glowing markers, marker clusters, emotion filter chips, zoom / pan / recenter, logo top-left, menu top-right, welcome message with a live kwento count, and a prominent **Share Your Kwento** CTA. If stories exist but none have a place yet, the map says so and links to Explore instead of pretending the community is empty. Stories that only have a city/province (e.g. added by hand in Supabase) are pinned using the built-in place list. No location permission is requested on load. |
| **Explore** (`/explore`) | Vertical story cards with emotion filters, search, title (if present), preview, emotion label, approximate place, and relative date with clock time (Philippine Standard Time). Tapping a card opens an animated modal with the full kwento (no page reload); a dedicated `/story/[id]` page stays available for direct links. |
| **Random** (`/random`) | One random **published database** story with emotion, place, date and time, and a gold **Another One** button. Shows “We're still collecting stories. Come back soon.” when there are no stories yet. |
| **Share** (`/share`) | Requires a signed-in account. A 3-step stepper — **1 Feeling** (9 emotions including a custom “Other”), **2 Kwento** (optional title + 10–1,500 character story), **3 Place** (approximate location / searchable picker with **all 1,644 cities and municipalities** across all 17 regions, including Isabela City and Lamitan in Basilan / no location) — then **Publish Kwento**. New stories are auto-approved and go live on the map, Explore, Random, and the storyteller's page immediately. A success screen links straight to the live story. |
| **Story detail** (`/story/[id]`) | Title (if any), full story, emotion, approximate place, publication date **and time**, native share + copy link, and report. Only published stories are reachable. |
| **Public usernames** (`/[username]`) | e.g. `kwento.site/buildwithjaym` — a public storyteller page listing that account's published kwentos with dates and times. Email addresses are never exposed. |
| **More** (`/more`) | About KWENTO, How KWENTO Works, Privacy Policy, Community Guidelines, Report a Story, Settings, and account access. |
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

> **Note:** KWENTO is fully database-driven — there is no sample/seed content. If the Supabase project hasn't been migrated yet (or env vars are missing), lists simply show an honest empty state (“No kwentos here yet.”, and Random shows “We're still collecting stories. Come back soon.”). As soon as you sign in and publish your first story, it appears on the map, in Explore, in Random, and on its `/story/[id]` page. If you previously ran an older copy of the migration, **re-run `supabase/migrations/0001_init.sql`** so `submit_story` becomes account-only and auto-approving, stories inserted directly in the Supabase Table Editor default to `approved`, and any stories still sitting in the old `pending` queue are published. Stories published without a location appear in Explore/Random/profile pages but cannot have a map pin — the home map explains this and links to Explore.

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

The migration is idempotent and creates:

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
- Walk through the three steps: **1 Feeling**, **2 Kwento**, **3 Place** — then press **Publish Kwento**.
- The story is auto-approved and appears **immediately** on the map, in Explore, in Random, on its `/story/[id]` page, and on your `/[username]` page. The success screen links directly to the live story.
- To remove a story that breaks the guidelines, use `/admin` → **Published → Remove** or **Reports → Remove story**.

---

## 3. How the app is structured

```
app/
  layout.tsx              Fonts, metadata, dark shell, toaster
  page.tsx                Home map (cached approved stories)
  explore/page.tsx        Explore list
  random/page.tsx         Random (DB-only published stories)
  share/page.tsx          Auth gate + 3-step story stepper
  story/[id]/page.tsx     Public story detail + share/report
  [username]/page.tsx     Public profile page (kwento.site/username)
  more/                   More menu, about, how-it-works, privacy, guidelines, settings
  report/page.tsx         Pick a published story to report
  login/                  Sign in / create account (server actions)
  admin/                  Moderator guard, data loading, server actions, dashboard
  actions/                Story submission, report, profile update server actions
  globals.css             KWENTO theme tokens, utilities, animations, MapLibre styling
components/
  brand/                  KWENTO wordmark + sunset banner
  layout/                 App shell, 4-item bottom nav, desktop sidebar, back button
  map/                    Home map overlay + MapLibre clustering map
  story/                  Cards, artwork, badges, share buttons, report dialog
  explore/, random/, share/, settings/, auth/, admin/, report/, content/, profile/
lib/
  types.ts, emotions.ts, locations.ts, format.ts, validation.ts, security.ts
  data/ph-places.json    All 1,644 PH cities & municipalities ([city, province, lat, lng])
  content.ts              Static copy for About / How it works / Privacy / Guidelines
  admin-types.ts          Shared dashboard row types
  auth.ts                 Session + profile helper
  data/                   Cached data layer (`use cache`, cacheTag, cacheLife)
  supabase/               Browser, server (cookie-based), public (anon), env helpers
proxy.ts                  Refreshes Supabase auth cookies on navigation
supabase/migrations/0001_init.sql
```

### Data flow & security model

- **Public reads** use a stateless anon Supabase client against `public_stories` and `public_profiles` only. These views are `security_barrier` views; the base tables are not readable by `anon`.
- **Writes** never come from the browser directly to tables. Server Actions validate with `zod`, resolve/round/manually validate locations server-side, hash the request fingerprint (IP + user agent + scope, salted SHA-256, truncated) for rate limiting, and call the `submit_story` / `submit_report` RPCs. Raw IPs are never stored. `submitStoryAction` requires a signed-in session (verified again by `auth.uid()` inside the database) and publishes immediately.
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

---

## 6. Deploying

1. Push the repository to GitHub/GitLab and import it into Vercel (or any Next.js host).
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (and optionally `NEXT_PUBLIC_SITE_URL`, `RATE_LIMIT_SALT`) to the project's environment variables.
3. Point `kwento.site` at the deployment and set it as the Supabase **Site URL**.
4. Run `supabase/migrations/0001_init.sql` against your production Supabase project (re-run it if you migrated before account-required, auto-approved submissions were added).
5. Promote your moderator account with the `update public.profiles …` statement from section 2.3.

---

Made with care in the Philippines. Every place has a story — including yours.
