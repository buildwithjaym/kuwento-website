# LetItOut — Every place has a story.

LetItOut is a mobile-first, anonymous, location-based storytelling platform for people across the Philippines. Discover stories on a dark, golden interactive map, read them in Explore, get surprised in Random, let yours out as a Note, Thought, Piece, or Rant — and join the public message thread on any story, with your username or anonymously. Story owners get notified when someone replies, even on anonymous stories. No public likes or followers.

Built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui (Base UI)**, **MapLibre GL JS**, and **Supabase** (Postgres + Row Level Security + Auth).

---

## Features

| Area | What it does |
| --- | --- |
| **Home map** (`/`) | Full-screen dark MapLibre map of the Philippines. Golden glowing markers, marker clusters, emotion filter chips, zoom / pan / recenter, logo top-left, menu top-right (with unread Messages badge), welcome message with a live story count, and a prominent **Let it out** CTA. Tap or click a pin to preview its story, then open its public **Messages** thread; on desktop, right-click a pin to jump straight to the thread. Works for every published story, including anonymous ones. If stories exist but none have a place yet, the map says so and links to Explore instead of pretending the community is empty. Stories that only have a city/province (e.g. added by hand in Supabase) are pinned using the built-in place list. No location permission is requested on load. |
| **Explore** (`/explore`) | Vertical story cards with emotion filters, search, title (if present), preview, emotion label, approximate place, and relative date with clock time (Philippine Standard Time). Tapping a card opens an animated modal with the full story (no page reload) with save-for-offline, public messages thread, share, copy link, postcard, place link, full page, and report actions. |
| **Random** (`/random`) | One random **published database** story with optional region and emotion filters, clear filters, an honest empty state, and a gold **Another One** button. The current story can be saved offline, shared, copied, opened as a postcard, or followed to its place page / full page. Shows "We're still collecting stories. Come back soon." when there are no stories yet. |
| **Share** (`/share`) | Requires a signed-in account. Optional `?kind=note\|thought\|piece\|rant` picks the starting format (Share a Note, Drop a Thought, Leave a Piece, Post a Rant — stored in drafts only, not as a DB column). A 4-step stepper - **1 Feeling** (9 emotions including a custom "Other"), **2 Story** (choose the broad format, optional title + 10-1,500 character story, plus "Need a spark?" starters), **3 Place** (**required** — approximate location or searchable picker with **all 1,644 cities and municipalities** across all 17 regions, including Isabela City and Lamitan in Basilan; there is no "no location" option), **4 Preview** (choose to show your username or post anonymously and review a live preview) - then publish. Nothing is posted from the Place step; publishing only happens after the preview confirmation. Progress autosaves to this device per account and can be resumed from My Stories. New stories are auto-approved and go live immediately. The success screen shows a preview plus share, copy link, postcard, map deep link, My Stories, and "Let it out again" actions. |
| **Story detail** (`/story/[id]`) | Title (if any), full story, emotion, approximate place linking to its place page, publication date **and time**, public message thread (read replies, post with your username or anonymously, reply to a specific message with a quoted preview, react with Facebook-style icons, load earlier messages), native share, save-for-offline, copy link, postcard download, and report. Only published stories are reachable. |
| **Place pages** (`/place/[slug]`) | Each city or municipality has a shareable page (e.g. `/place/baguio-city`, with aliases like `/place/baguio`) listing its published stories, with canonical URLs, metadata, and its own postcard image. |
| **Postcards** (`/story/[id]/postcard`, `/place/[slug]/postcard`) | 1200×630 shareable PNG images generated with `next/og` (`ImageResponse`) for a story or place, with matching OG/Twitter metadata on the HTML pages. |
| **My Stories** (`/my-kwentos` — route kept for compatibility) | Private account collection of every story the signed-in storyteller has shared, including anonymous ones only they can see. Also surfaces any in-progress local draft, unread reply notifications, and links to Saved stories. |
| **Messages** (`/messages`) | A Messenger-style, two-pane inbox for the signed-in storyteller. The conversation list groups replies by story with the latest reply, unread count badge, All/Unread filters, search, and **Mark all read**; on mobile it collapses to one pane at a time. Opening a conversation loads that story's full public thread in a chat pane with bubbles, story context, a composer, earlier-reply pagination, delete controls, and a **View story** link. Owners can reply as their username or **Anonymous**, reply to a specific message with a quoted preview, react with Facebook-style icons, and delete any reply on their own thread. New replies, deletions, and reaction counts arrive instantly over public Realtime broadcasts (migrations 0005 and 0006) with polling as a fallback. Opening one conversation marks only that story's notifications read (`mark_story_messages_read`), so other unread badges stay; `?story=<id>` deep-links straight to a conversation. Anonymous senders appear without a username, and legacy pre-thread private notes (if any) stay visible only here. |
| **Public story threads** (`/story/[id]#thread`, map preview / story modal dialog) | Each published story has a public thread anyone can read. Signed-in readers can post up to 500 characters as their username or **Anonymous** (including on their own story and on anonymous stories), reply to a specific message with a quoted parent preview that jumps back to the original, and react to any message with one of six Facebook-style reactions (`Like`, `Love`, `Haha`, `Wow`, `Sad`, `Angry`). Each account has at most one reaction per message; tapping the same reaction (or its summary pill) removes it. The reaction tray floats above the message, its icons lift toward the pointer like a dock, and picks pop with a small burst; reduced-motion users get instant state changes. The thread shows the newest 20 messages in a bounded scroll area with **Show earlier messages** pagination, a total count, Realtime updates for new replies/deletes/reactions, polling as a fallback, and a jump-to-latest button when new messages arrive while scrolled up. Story owners see unread badges in the sidebar/mobile gear drawer and receive a private toast notification with a **Reply** action that opens `/messages?story=<id>` when a new reply arrives. Anonymous senders and anonymous story authors never expose a username (including inside quoted reply previews). The sender or story owner can delete a message. Rate limits: 20 messages/hour per sender overall and 12/hour per sender on one story; blocked language is rejected before posting. |
| **Saved stories & offline** (`/saved`, `/offline`) | Tap **Save** on any story to keep a small snapshot in this browser (`localStorage`) - works for guests too and needs no server. Saved stories open in the story modal and on `/saved` even with no signal, each with read, share, copy link, and remove actions. A service worker caches the app shell, RSC payloads, static chunks, and (capped) map tiles, falling back to `/offline` when a page isn't available. Install LetItOut from `/more` or the browser's install prompt (with step-by-step Add-to-Home-Screen guidance on iOS) using the generated PNG/maskable icons and web manifest. |
| **Public usernames** (`/[username]`) | e.g. `letitout.site/buildwithjaym` - a public storyteller page listing that account's published stories with dates and times. Email addresses are never exposed. |
| **More** (`/more`) | About LetItOut, How LetItOut Works, Messages (with unread badge), My Stories, Saved stories, Privacy Policy, Community Guidelines, Report a Story, Settings, account access, and an Install LetItOut card. |
| **Accounts** (`/login`, `/more/settings`) | Email + password sign-in/sign-up with a unique username. An account is required to share a story or post in a thread; reading stories, exploring, and Random stay anonymous. |
| **Blocked language** | Stories (title, body, custom feeling) and public thread messages are checked for blocked words (`busit`, `yawa`, `bullshit`, `motherfucker`, `fuck you`, `putangina` and variants, including repeated letters, leetspeak, spacings, punctuation, and `*` vowel substitutions) both in the app and inside the database. Rejected submissions get a friendly, non-echoing error. |
| **Moderation** (`/admin`) | Protected dashboard: removal of published stories, reports queue (reasons: inappropriate content, harassment, spam, personal information, other), a review queue for any legacy pending stories, and a full moderation history log. Reporter identity is never stored or shown. |
| **Navigation** | Mobile bottom nav with **five** items — Home, Explore, Share (raised gold center), Random, and a settings-gear **Menu** button that opens a right-side drawer. The drawer surfaces **Messages** (live unread badge, latest reply preview, and up to two unread conversation shortcuts that deep-link into the chat), the account card or sign-in prompt, My stories, Saved stories, Settings, and More. Desktop gets a left sidebar with the same primary actions plus **Messages** (with unread badge), My Stories, Saved stories, and More, and a `/more` menu page. Secondary links stay out of the primary bottom bar. |

Intentionally **not** included: public following, story-level likes or popularity scores, XP/gamification, AI-generated stories, or algorithmic feeds. Public story threads are the only public response — reactions belong to individual thread messages, not stories, and there are no follower counts — and owners get private reply notifications.

---

## 1. Quick start

```bash
# 1. Install dependencies
npm install --legacy-peer-deps

# 2. Configure environment
#    Copy .env.example to .env.local and fill in your Supabase project values.
#    (Only the public project URL and publishable/anon key are needed.)

# 3. Run the database migrations (see section 2 below), then:

# 4. Start the dev server
npm run dev
```

Open <http://localhost:3000>.

> **Note:** LetItOut is fully database-driven — there is no sample/seed content. If the Supabase project hasn't been migrated yet (or env vars are missing), lists simply show an honest empty state (“No stories here yet.”, and Random shows “We're still collecting stories. Come back soon.”). As soon as you sign in and publish your first story, it appears on the map, in Explore, in Random, and on its `/story/[id]` page. If you previously ran older migrations, run **`supabase/migrations/0001_init.sql` → `0002_anonymous_stories.sql` → `0003_required_location_messages.sql` → `0004_public_story_threads.sql` → `0005_messages_realtime_and_read_state.sql` → `0006_message_reactions_and_replies.sql`** in order. The app degrades gracefully until `0003`–`0006` are applied: messaging and threads show as not yet enabled, unread notification polling fails silently, live Realtime broadcasts simply fall back to polling when `0005` or `0006` is missing, per-conversation read marking is ignored until `mark_story_messages_read` exists, and until `0006` is applied reaction/reply controls are hidden while plain messages still post through the compatible 3-argument `post_story_message` call. Location guard errors are returned instead of crashing. Every new story requires a location, so there are no more pinless stories; older legacy rows without coordinates still appear in Explore/Random/profile pages.

### Environment variables (`.env.local`)

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Project URL, e.g. `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ✅ | Publishable key (`sb_publishable_…`) or legacy anon key. Safe for the browser. |
| `NEXT_PUBLIC_SITE_URL` | — | Canonical site URL, default `https://letitout.site` |
| `RATE_LIMIT_SALT` | — | Extra salt for anonymous rate-limit fingerprints |

**No service-role key is needed anywhere.** All writes go through `security definer` Postgres functions that validate input, enforce rate limits, require a signed-in account for new stories and messages, and publish new stories immediately (`status = 'approved'`, `approved_at = now()`). The service-role/secret key must never be placed in a `NEXT_PUBLIC_*` variable.

---

## 2. Supabase setup

### 2.1 Run the migrations

1. Open your Supabase project → **SQL Editor** → **New query**.
2. Paste the entire contents of [`supabase/migrations/0001_init.sql`](./supabase/migrations/0001_init.sql) and click **Run**.
3. Open another **New query**, paste [`supabase/migrations/0002_anonymous_stories.sql`](./supabase/migrations/0002_anonymous_stories.sql), and click **Run**.
4. Open another **New query**, paste [`supabase/migrations/0003_required_location_messages.sql`](./supabase/migrations/0003_required_location_messages.sql), and click **Run**.
5. Open another **New query**, paste [`supabase/migrations/0004_public_story_threads.sql`](./supabase/migrations/0004_public_story_threads.sql), and click **Run**.
6. Open another **New query**, paste [`supabase/migrations/0005_messages_realtime_and_read_state.sql`](./supabase/migrations/0005_messages_realtime_and_read_state.sql), and click **Run**.
7. Open another **New query**, paste [`supabase/migrations/0006_message_reactions_and_replies.sql`](./supabase/migrations/0006_message_reactions_and_replies.sql), and click **Run**.

All migrations are idempotent. `0001_init.sql` creates:

- **Tables**: `profiles`, `stories` (new rows default to `status = 'approved'` with `approved_at` set, including rows added by hand in the Table Editor), `reports`, `moderation_logs`. Re-running the migration also backfills legacy `pending` rows to `approved` so they go live immediately.
- **Indexes**: status, status+emotion, publication date (partial, approved only), emotion+publication date, approximate location, author, pending queue, rate-limit fingerprints, GIN full-text search on `search_vector`, report and moderation-log lookups, case-insensitive username lookup.
- **Public views** (the only data anonymous visitors can read):
  - `public_stories` — approved stories only, with coordinates rounded to 2 decimals (~1.1 km). Columns: `id, title, message, emotion, custom_emotion, city, province, latitude, longitude, author_id, author_username, status, created_at, approved_at`.
  - `public_profiles` — `id, username, display_name, bio, created_at, story_count` (no email, no admin flag).
- **RPC functions** (called from Server Actions):
  - `submit_story(...)` — **signed-in accounts only** (`AUTH_REQUIRED` when `auth.uid()` is null); validates the story, rounds coordinates server-side, sets `author_id = auth.uid()`, and inserts as **auto-approved** (`status = 'approved'`, `approved_at = now()`); rate limit: 5 stories per hour per fingerprint and 10 per hour per account.
  - `submit_report(story_id, reason, details, reporter_hash)` — only for approved stories; one open report per story per fingerprint; 5 reports/hour.
  - `moderate_story(story_id, action, notes)` — admin-only (`approved` / `rejected` / `removed`); removing a story auto-resolves its open reports; writes to `moderation_logs`.
  - `resolve_report(report_id, status)` — admin-only (`reviewed` / `resolved` / `dismissed`).
- **Triggers**: auto-create a profile from `auth.users` metadata (`username`), `updated_at` maintenance.
- **Row Level Security**:
  - `anon` can only `select` from the two public views and execute `submit_report`. `submit_story` is granted to `authenticated` only.
  - `authenticated` users can read/update only their own profile (username, display name, bio) and read their own stories; admins (`is_admin()`) can read everything for moderation.
  - No direct table writes are granted to `anon` or `authenticated`.
- **Grants** explicitly revoke broad defaults and grant the minimum required surface.

`0002_anonymous_stories.sql` adds the `is_anonymous` column, replaces `submit_story` with the 10-argument version that accepts `p_is_anonymous` (dropping the old 9-argument overload), hides `author_id` / `author_username` on anonymous rows in `public_stories`, excludes anonymous stories from `public_profiles.story_count`, and reloads the PostgREST schema cache.

`0003_required_location_messages.sql` adds:

- `has_blocked_language(text)` SQL helper (mirrors `lib/profanity.ts`) and replaces `submit_story` with a version that requires a location (`LOCATION_REQUIRED` / `LOCATION_OUT_OF_BOUNDS`) and rejects blocked language in title, body, and custom emotion (`PROFANITY_BLOCKED`).
- **`story_messages`** table: `id`, `story_id`, `sender_id`, `recipient_id`, `body` (1-500 chars, checked), `is_anonymous`, `read_at`, `created_at`, with `sender_id <> recipient_id` and lookup indexes. RLS is enabled; direct table access is revoked from `anon`/`authenticated` (admins may read via `is_admin()`).
- The original private-messaging inbox view + RPCs (`my_messages`, `send_story_message`, `mark_my_messages_read`, `delete_my_message`). These are superseded by 0004, which drops `send_story_message`.

`0004_public_story_threads.sql` turns story messages into public threads and owner notifications:

- Adds `story_messages.is_public` (default `false`; set `true` by the new RPC). Any notes sent under 0003 stay private to their recipient forever (`is_public = false`) and are excluded from public threads. Also drops the old `sender_id <> recipient_id` constraint so owners can reply in their own threads (self replies never notify or appear in their own inbox).
- **`public.public_story_messages`** security-barrier view, granted `select` to `anon` and `authenticated`: `id, story_id, body, is_anonymous, sender_username, created_at` for `is_public` messages on approved stories only. `sender_username` is null when the sender posted anonymously or when an anonymous story's author replies in their own thread. Legacy private notes, pending/removed stories, and hidden identities are never exposed.
- **`public.my_messages`** updated security-barrier view, granted only to `authenticated`, scoped to `recipient_id = auth.uid()`: includes other people's messages on all of the owner's approved stories (including anonymous ones), excludes self-authored replies, adds `is_public` to flag legacy notes, and still nulls `sender_username` for anonymous senders. Columns: `id, story_id, body, is_anonymous, sender_username, story_title, story_excerpt, read_at, created_at, is_public`.
- **`post_story_message(p_story_id, p_body, p_is_anonymous)`** — validates auth/profile/length/profanity, requires an approved story (anonymous stories allowed; author stored privately as the notification recipient), marks the owner's own replies read for themselves, and rate-limits (20/hour per sender overall, 12/hour per sender per story). Errors: `AUTH_REQUIRED`, `PROFILE_REQUIRED`, `INVALID_MESSAGE`, `PROFANITY_BLOCKED`, `STORY_NOT_FOUND`, `RATE_LIMITED`. Drops the old `send_story_message`.
- **`delete_my_message(p_id)`** now deletes a message when the caller is its sender or the owner of the story it belongs to (so owners can moderate their own threads), and `mark_my_messages_read()` still marks all of the caller's unread notifications read.
- Reloads the PostgREST schema cache (`notify pgrst, 'reload schema'`).

`0005_messages_realtime_and_read_state.sql` adds live thread updates and per-conversation read state:

- **`public.broadcast_story_thread_message()`** trigger function (installed as `story_messages_thread_broadcast` after `insert or delete` on `public.story_messages`, only when the `realtime.send` helper exists). It broadcasts safe, already-public payloads on the public Realtime topic `thread:<story_id>` with event `thread_message`: inserts include `id, story_id, body, is_anonymous, sender_username, created_at` (mirroring `public_story_messages`, so anonymous senders and anonymous story authors stay hidden and only approved stories broadcast), while deletes send `{ id, story_id, deleted: true }`. Legacy private notes (`is_public = false`) and non-approved stories are never broadcast. Broadcast failures raise a warning and never block posting or deleting a reply. If Realtime is unavailable the app keeps working through polling.
- **`public.mark_story_messages_read(p_story_id uuid)`** (granted to `authenticated` only) marks the caller's unread notifications for that one story as read, so opening a chat doesn't clear the rest of the inbox. `mark_my_messages_read()` still backs **Mark all read**.

`0006_message_reactions_and_replies.sql` adds Facebook-style message reactions and reply threading:

- **Reply column & view**: `story_messages.reply_to_id` (nullable, `references story_messages(id) on delete set null`, partial index). `public.public_story_messages` keeps its existing columns and appends `reply_to_id, reply_to_body, reply_to_username, reply_to_is_anonymous`. A parent is only previewed (`left(body, 160)`) when it is still a public message on the same story; anonymous parent senders and anonymous story authors stay hidden as `reply_to_username`, and deleting the parent clears the link.
- **`post_story_message(p_story_id, p_body, p_is_anonymous, p_reply_to_id default null)`** replaces the 3-argument function. A non-null `p_reply_to_id` must be a public message on the same story (`REPLY_NOT_FOUND`), otherwise auth, profanity, notification, and rate-limit behavior are unchanged. The old 3-argument call still works through the default, so pre-0006 clients keep posting.
- **`public.story_message_reactions`** table: `(message_id, user_id)` primary key enforces one reaction per account per message, with `reaction` constrained to `like | love | haha | wow | sad | angry`, cascade deletes on message/profile deletion, RLS enabled, and all direct table access revoked. Only security-definer functions and the aggregate view touch it.
- **`public.public_story_message_reactions`** security-barrier view, granted `select` to `anon` and `authenticated`: `message_id, reaction, count, reacted_by_me`. Only public messages on approved stories are aggregated (legacy private notes excluded); `reacted_by_me` is computed from `auth.uid()` and no reactor identity is exposed.
- **`react_to_story_message(p_message_id, p_reaction)`** (granted to `authenticated` only) validates the caller's profile, message visibility, and reaction key, deletes the caller's row when `p_reaction` is null, otherwise upserts it, and returns `{ my_reaction, counts }` with canonical aggregate counts. Errors: `AUTH_REQUIRED`, `PROFILE_REQUIRED`, `MESSAGE_NOT_FOUND`, `INVALID_REACTION`.
- **Realtime**: `broadcast_story_thread_message()` now reads `public_story_messages` so `thread_message` inserts include the quoted reply preview fields; `broadcast_story_message_reactions()` broadcasts `thread_reaction` with `{ message_id, story_id, counts }` on the public topic `thread:<story_id>` after reaction inserts/updates/deletes (only aggregate counts, only for public messages on approved stories). Both triggers install only when `realtime.send` exists and catch broadcast failures so writes never fail; polling remains the fallback.
- Reloads the PostgREST schema cache (`notify pgrst, 'reload schema'`).

### 2.2 Auth settings

In Supabase → **Authentication**:

- **Providers → Email**: enabled by default.
- **Confirm email**: for local development you can turn this **off** so sign-up signs you in immediately. If it stays on, new users must click the emailed link before signing in (the app shows a “check your email” message).
- **URL Configuration → Site URL**: set to `https://letitout.site` (or `http://localhost:3000` for local dev) and add both to **Redirect URLs**.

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

- Sign in at `/login` (or create an account), then open `/share` (optionally `/share?kind=note`, `thought`, `piece`, or `rant`).
- Walk through the four steps: **1 Feeling**, **2 Story** (pick a format + write), **3 Place** (required — approximate location or choose a city/municipality), **4 Preview**. On the preview step choose to show your username or post anonymously, review the live preview, then press publish.
- The story is auto-approved and appears **immediately** on the map, in Explore, in Random, on its `/story/[id]` page, and (unless posted anonymously) on your `/[username]` page. The success screen links directly to the live story.
- To read or reply on a story thread, tap/click a map pin → **Messages**, right-click a pin on desktop, use **Messages on this story** on the story modal, or open any `/story/[id]` page. Anyone can read; signed-in readers can post. The story owner gets a chat-style notification inbox at `/messages` (also surfaced in the mobile gear drawer and desktop sidebar), even when the story is anonymous.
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
  saved/page.tsx          Device-local saved stories (offline reading list)
  offline/page.tsx        Offline fallback page
  messages/page.tsx       Story-owner chat inbox (auth gate, conversation list + chat, ?story= deep link)
  my-kwentos/page.tsx     Private account story list + local draft resume + inbox link
  share/page.tsx          Auth gate + 4-step story stepper (preview & confirm, ?kind=)
  story/[id]/page.tsx     Public story detail + public message thread + share/save/report
  story/[id]/postcard/    Story postcard image (1200×630 PNG)
  [username]/page.tsx     Public profile page (letitout.site/username)
  more/                   More menu, about, how-it-works, privacy, guidelines, settings
  report/page.tsx         Pick a published story to report
  login/                  Sign in / create account (server actions)
  admin/                  Moderator guard, data loading, server actions, dashboard
  actions/                Story, message, report, profile update server actions
  manifest.ts             Web app manifest (PNG/maskable icons, shortcuts, standalone)
  globals.css             LetItOut theme tokens, utilities, animations, MapLibre styling
components/
  brand/                  LetItOut wordmark + sunset banner + launch splash
  layout/                 App shell, 5-item bottom nav + gear drawer, desktop sidebar, back button
  map/                    Home map overlay + MapLibre clustering map (tap/right-click messages)
  messages/               Unread provider (polling + toast), conversation list, Messages chat pane, message interactions (reaction tray/pills, reply banner/quote) + SVG reaction icons
  thread/                 Public story thread (pagination, reply composer, live updates) + dialog
  story/                  Cards, artwork, badges, save/share/postcard/report buttons
  pwa/                    Service worker registration, offline banner, install card/prompt
  saved/                  Saved stories view (device-local reading list)
  explore/, random/, share/, settings/, auth/, admin/, report/, content/, profile/
lib/
  brand.ts, types.ts, emotions.ts, locations.ts, format.ts, validation.ts, security.ts
  messaging.ts            Shared inbox columns + schema-missing detection (client/server)
  message-reactions.ts    Reaction keys/metadata, toggle + canonical count helpers
  thread-messages.ts      Thread merge/dedupe, reply target/quote + reaction state helpers shared by thread + chat
  thread-realtime.ts      Ref-counted public Realtime subscriber per story thread (messages + reactions)
  profanity.ts            Blocked-language guard (shared by stories and messages)
  story-kinds.ts          Note / Thought / Piece / Rant labels and copy
  drafts.ts, prompts.ts, postcards.ts, pwa.ts, saved-stories.ts, use-viewer.ts
  data/ph-places.json     All 1,644 PH cities & municipalities ([city, province, lat, lng])
  content.ts              Static copy for About / How it works / Privacy / Guidelines
  admin-types.ts          Shared dashboard row types
  auth.ts                 Session + profile helper
  data/                   Cached data layer (`use cache`, cacheTag, cacheLife) + messages reader
  supabase/               Browser, server (cookie-based), public (anon), env helpers
public/
  sw.js                   Service worker v3 (offline pages, RSC, static, capped map cache)
  icons/                  Generated PNG + maskable + Apple touch icons
  maplibre/               Vendored MapLibre GL worker
scripts/
  sync-maplibre-worker.mjs, generate-pwa-icons.mjs
proxy.ts                  Refreshes Supabase auth cookies on navigation
supabase/migrations/0001_init.sql
supabase/migrations/0002_anonymous_stories.sql
supabase/migrations/0003_required_location_messages.sql
supabase/migrations/0004_public_story_threads.sql
supabase/migrations/0005_messages_realtime_and_read_state.sql
supabase/migrations/0006_message_reactions_and_replies.sql
```

### Data flow & security model

- **Public reads** use a stateless anon Supabase client against `public_stories`, `public_profiles`, `public_story_messages`, and `public_story_message_reactions` only. These views are `security_barrier` views; the base tables are not readable by `anon`. Thread messages are fetched with `select("*")` so pre-0006 views (without reply columns) keep working and missing fields normalize to safe defaults; reactions are fetched separately per page. If the reaction view is missing, `ThreadResult.interactionsReady` is false and the UI hides reaction/reply controls instead of erroring.
- **Writes** never come from the browser directly to tables. Server Actions validate with `zod` (including the profanity guard), resolve/round/manually validate locations server-side, hash the request fingerprint (IP + user agent + scope, salted SHA-256, truncated) for rate limiting, and call the `submit_story` / `submit_report` / `post_story_message` RPCs. Raw IPs are never stored. `submitStoryAction` requires a signed-in session (verified again by `auth.uid()` inside the database), requires a location, and only runs after the preview confirmation; passing `p_is_anonymous: true` keeps the author in the database for moderation but hides `author_id` and `author_username` in the public views.
- **Public story threads**: posted from `app/actions/messages.ts` through `post_story_message` (never direct table writes; `p_reply_to_id` is sent only when replying to keep 3-argument compatibility before 0006). Reads use `public_story_messages` (public messages on approved stories only, with anonymous senders and anonymous story authors hidden, plus safe quoted parent previews) and `public_story_message_reactions` (aggregate counts + `reacted_by_me` for the cookie-authed action client; SSR caches stay anon). Reactions go through `react_to_story_message`, with optimistic client updates reverted on error and replaced by the RPC's canonical `{ my_reaction, counts }`; reaction events only refresh counts so another viewer's reaction never overwrites your own highlight. Pagination is 20 messages per page, newest page first, with older pages fetched by `created_at` cursor. `lib/thread-realtime.ts` keeps one shared public Realtime subscription per open story (`thread:<storyId>`, events `thread_message` and `thread_reaction`) and merges inserts/deletes/counts into the story page thread and the Messages chat; polling (15s on story pages, 25s fallback in chat) still runs when Realtime is unavailable or disconnected. Deleting a parent clears quoted previews on its replies locally and via `on delete set null`, and reaction/reply controls degrade gracefully until migration 0006 is applied. The sender or story owner can delete a message.
- **Owner notifications**: `public.my_messages` is scoped to `recipient_id = auth.uid()` and includes replies on all of the owner's approved stories (including anonymous stories). `MessagesUnreadProvider` polls it with the browser Supabase client every 15 seconds (and on focus/visibility), treats the first fetch as a silent baseline, and raises a toast + updates unread badges when new reply IDs appear. The toast's **Reply** action opens `/messages?story=<storyId>`; on `/messages` the live inbox list updates without toast spam. It never queries the `story_messages` base table, so anonymous senders are not exposed. `/messages` groups notifications into one conversation per story; opening a chat marks only that story's unread notifications read via `mark_story_messages_read` (debounced), **Mark all read** uses `mark_my_messages_read`, and the owner can reply from the chat through `post_story_message` or delete any reply on their own story thread through `delete_my_message`. Legacy 0003 notes (`is_public = false`) remain private to the owner, appear only in `/messages`, and never touch public threads.
- **Approximate location only**: GPS results are rounded to 2 decimals (~1.1 km) on the client, on the server, and again by the database view; manual places use city/municipality coordinates from `lib/data/ph-places.json` (1,644 cities and municipalities across 84 province-level entries, with regions, including Isabela City and Lamitan in Basilan, plus Davao Occidental, Dinagat Islands, and Maguindanao del Norte / del Sur). Exact GPS is never saved or shown. Stories that carry only a city or province (for example rows added by hand in Supabase) get their coordinates resolved in the cached data layer via `resolveStoryLocation`, so they still appear as pins on the map. Place data is derived from Wikipedia's list of cities and municipalities in the Philippines (CC BY-SA). Every **new** story must have a location; legacy pinless rows remain readable in lists but cannot receive new submissions.
- **Admin reads** use the cookie-authenticated Supabase client under RLS. `is_admin()` is re-checked inside every privileged RPC. The dashboard never selects `reporter_hash` or `anonymous_user_id`.
- **Caching**: public data getters use Next.js `'use cache'` with tags (`stories`, `story-<id>`, `threads`, `thread-<id>`, `profiles`, `profile-<username>`, `profile-stories-<username>`). Story submission, moderation, thread posts/deletes/reactions, message reads, and profile updates call `revalidateTag(..., { expire: 0 })` / `revalidatePath("/messages")` (plus `/more` and `/my-kwentos`) so changes appear immediately. The admin page itself is always dynamic.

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

- **Typography**: Plus Jakarta Sans (body), Fraunces (display serif), Kaushan Script (LetItOut wordmark).
- **Map**: MapLibre GL JS with CARTO dark-matter vector tiles recoloured to midnight + gold (with a raster fallback), a GeoJSON source with clustering, and custom HTML markers styled in `globals.css` (`.kw-marker`, `.kw-cluster`). MapLibre's web worker is served from `public/maplibre/maplibre-gl-worker.mjs` and pointed to with `maplibregl.setWorkerUrl(...)` — MapLibre v6 derives its default worker URL from `import.meta.url`, which breaks under Turbopack ("Worker failed to load"). `scripts/sync-maplibre-worker.mjs` copies the worker from `node_modules` on `postinstall`, `predev`, and `prebuild`; committing the copied file keeps deploys working without extra steps.
- **No external images, no emoji glyphs**: story artwork is generated from the story's emotion with CSS gradients, every emotion is represented by a consistent Lucide line icon (`components/story/emotion-icon.tsx`), and Facebook-style message reactions are colored Lucide/custom SVG badges (`components/messages/message-reaction-icon.tsx`) so the UI renders identically on every device. Message interactions add subtle motion (dock-lift reaction tray, staggered pop-in, pick burst, quoted-reply banner) while honoring `prefers-reduced-motion`. Story dates and times are formatted in Philippine Standard Time (`Asia/Manila`).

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

- **Saved stories** are private snapshots kept in `localStorage` (`kwento:saved-stories:v1`, key kept for backward compatibility), capped at 100 entries and sanitized so only public story fields are stored. Guests can save stories too; saved cards open in the story modal on `/saved` with no network.
- **Saving a story** also asks the active service worker (`CACHE_STORY`) to warm that story's HTML page and referenced `/_next/static/` chunks, so "Open full page" works offline after the story is served once.
- **Service worker** (`public/sw.js`, `kwento-v3-*` caches):
  - Precaches `/`, `/offline`, `/saved`, the manifest/icons, the MapLibre worker, the CARTO style, and static chunks discovered from those pages.
  - Navigations are network-first with a short timeout when a cached copy exists; offline falls back to the cached page or `/offline`.
  - RSC requests are cached under a URL without the random `_rsc` nonce; partial prefetch responses are never cached.
  - Static assets are cache-first in production and network-first in dev (`/sw.js?dev=1`), while `/manifest.webmanifest` is network-first.
  - Map tiles/styles are cache-first in `kwento-v3-map` with the tile count capped (~140 tiles / 220 entries).
  - Account-sensitive routes (`/admin`, `/login`, `/my-kwentos`, `/messages`, `/share`, `/report`, `/more`), `/api/`, Supabase and non-CARTO third-party requests are never cached and skip the worker.
  - SW updates call `SKIP_WAITING` and reload once so HTML and chunks stay in sync; old `kwento-*` caches are deleted on activate.
- **Install UI**: `app/manifest.ts` exposes PNG + maskable icons, shortcuts (Saved, Random, Share), standalone display; root metadata adds `manifest`, icon links, and `appleWebApp`. The PWA prompt store (`lib/pwa.ts`) catches `beforeinstallprompt`; Chromium gets a native install button, while iOS gets explicit Share → Add to Home Screen steps on `/more`, `/saved` (compact strip), and a dismissible global nudge after saving a story.
- **Testing offline**: production builds (`npm run build && npm run start`) give the full immutable asset caching; dev still registers a dev-aware worker for offline checks. Service worker caching requires a secure context (`https://` or `localhost`).

---

## 7. Deploying

1. Push the repository to GitHub/GitLab and import it into Vercel (or any Next.js host).
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (and optionally `NEXT_PUBLIC_SITE_URL`, `RATE_LIMIT_SALT`) to the project's environment variables.
3. Point `letitout.site` at the deployment and set it as the Supabase **Site URL**.
4. Run `supabase/migrations/0001_init.sql`, `0002_anonymous_stories.sql`, `0003_required_location_messages.sql`, `0004_public_story_threads.sql`, `0005_messages_realtime_and_read_state.sql`, and `0006_message_reactions_and_replies.sql` against your production Supabase project in that order (all are idempotent).
5. Promote your moderator account with the `update public.profiles …` statement from section 2.3.

---

Made with care in the Philippines. Every place has a story — including yours.
