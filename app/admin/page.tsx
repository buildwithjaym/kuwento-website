import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ShieldAlert } from "lucide-react";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Logo } from "@/components/brand/logo";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type {
  AdminData,
  AdminLog,
  AdminReport,
  AdminReportStory,
  AdminStory,
} from "@/lib/admin-types";

export const instant = false;

export const metadata: Metadata = {
  title: "Moderation",
  description: "LetItOut moderation dashboard.",
  robots: { index: false, follow: false },
};

const STORY_COLUMNS =
  "id, title, message, emotion, custom_emotion, city, province, latitude, longitude, status, created_at, approved_at, author_id";

function getMonitoringWindows() {
  const now = new Date();
  const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const since7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  return { since24h, since7d };
}

type StoryRow = Omit<AdminStory, "author_username"> & { author_id: string | null };

function asStory(row: StoryRow, usernames: Map<string, string>): AdminStory {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    emotion: row.emotion,
    custom_emotion: row.custom_emotion,
    city: row.city,
    province: row.province,
    latitude: row.latitude,
    longitude: row.longitude,
    status: row.status,
    created_at: row.created_at,
    approved_at: row.approved_at,
    author_username: row.author_id ? (usernames.get(row.author_id) ?? null) : null,
  };
}

export default async function AdminPage() {
  const session = await getSessionProfile();

  // Guard 1: must be signed in.
  if (!session) {
    redirect("/login?next=/admin");
  }

  // Guard 2: must be a moderator (enforced again by RLS + RPC checks server-side).
  if (!session.profile?.is_admin) {
    return (
      <main className="relative mx-auto flex min-h-dvh w-full max-w-lg flex-col items-center justify-center px-4 py-10">
        <div aria-hidden className="sunset-hills absolute inset-0 -z-10 opacity-60" />
        <Logo size="md" tagline href="/" />
        <div className="surface-card mt-7 w-full rounded-3xl p-6 text-center sm:p-7">
          <div className="mx-auto grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
            <ShieldAlert aria-hidden className="size-7" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-medium text-cream">
            Moderators only
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ash">
            You&apos;re signed in as{" "}
            <span className="text-cream/90">{session.profile?.username ?? session.email}</span>,
            but this account doesn&apos;t have moderation access.
          </p>
          <div className="mx-auto mt-5 flex max-w-xs flex-col gap-2.5">
            <Link
              href="/"
              className="rounded-full bg-gold px-5 py-3 text-sm font-bold text-ink transition-all hover:brightness-105"
            >
              Back to the map
            </Link>
            <Link
              href="/more"
              className="rounded-full border border-white/12 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
            >
              Go to More
            </Link>
            <SignOutButton className="w-full !py-3" label="Sign out and use another account" />
          </div>
        </div>
      </main>
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-4 text-center">
        <Logo size="md" tagline href={null} />
        <p className="mt-6 text-sm text-ash">
          Supabase isn&apos;t configured yet, so the moderation dashboard can&apos;t
          load. Add your project URL and publishable key to{" "}
          <code className="text-gold">.env.local</code>.
        </p>
        <Link
          href="/"
          className="mt-5 rounded-full bg-gold px-5 py-2.5 text-sm font-bold text-ink"
        >
          Back to the map
        </Link>
      </main>
    );
  }

  // Opt into dynamic request-time rendering before reading current timestamps.
  await connection();
  const { since24h, since7d } = getMonitoringWindows();

  const [
    pendingRes,
    reportsRes,
    publishedRes,
    logsRes,
    pendingCount,
    reportsCount,
    publishedCount,
    logsCount,
    last24hCount,
    last7dCount,
    usersCount,
  ] = await Promise.all([
    supabase
      .from("stories")
      .select(STORY_COLUMNS)
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(100),
    supabase
      .from("reports")
      .select("id, story_id, reason, details, status, created_at, resolved_at")
      .in("status", ["pending", "reviewed"])
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("stories")
      .select(STORY_COLUMNS)
      .eq("status", "approved")
      .order("approved_at", { ascending: false, nullsFirst: false })
      .limit(60),
    supabase
      .from("moderation_logs")
      .select("id, story_id, moderator_id, action, notes, created_at")
      .order("created_at", { ascending: false })
      .limit(80),
    supabase.from("stories").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "reviewed"]),
    supabase.from("stories").select("id", { count: "exact", head: true }).eq("status", "approved"),
    supabase.from("moderation_logs").select("id", { count: "exact", head: true }),
    supabase
      .from("stories")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since24h),
    supabase
      .from("stories")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since7d),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
  ]);

  const queryError =
    pendingRes.error ?? reportsRes.error ?? publishedRes.error ?? logsRes.error;

  if (queryError) {
    console.error("[AdminPage]", queryError.code, queryError.message);
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-4 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
          <ShieldAlert aria-hidden className="size-7" />
        </div>
        <h1 className="mt-4 font-display text-2xl text-cream">
          The dashboard couldn&apos;t load.
        </h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-ash">
          Make sure the story database migration has been run in your Supabase
          project, then try again.
        </p>
        <Link
          href="/"
          className="mt-5 rounded-full bg-gold px-5 py-2.5 text-sm font-bold text-ink"
        >
          Back to the map
        </Link>
      </main>
    );
  }

  const pendingRows = (pendingRes.data ?? []) as unknown as StoryRow[];
  const publishedRows = (publishedRes.data ?? []) as unknown as StoryRow[];
  const reportRows = (reportsRes.data ?? []) as unknown as Array<{
    id: string;
    story_id: string;
    reason: string;
    details: string | null;
    status: string;
    created_at: string;
    resolved_at: string | null;
  }>;
  const logRows = (logsRes.data ?? []) as unknown as Array<{
    id: string;
    story_id: string | null;
    moderator_id: string | null;
    action: string;
    notes: string | null;
    created_at: string;
  }>;

  // Resolve usernames + report/log story info in batch.
  const profileIds = new Set<string>();
  for (const row of [...pendingRows, ...publishedRows]) {
    if (row.author_id) profileIds.add(row.author_id);
  }
  for (const row of logRows) {
    if (row.moderator_id) profileIds.add(row.moderator_id);
  }

  const knownStories = new Map<string, AdminReportStory>();
  for (const row of [...pendingRows, ...publishedRows]) {
    knownStories.set(row.id, {
      id: row.id,
      title: row.title,
      message: row.message,
      emotion: row.emotion,
      custom_emotion: row.custom_emotion,
      status: row.status,
    });
  }
  const missingStoryIds = new Set<string>();
  for (const row of reportRows) {
    if (!knownStories.has(row.story_id)) missingStoryIds.add(row.story_id);
  }
  for (const row of logRows) {
    if (row.story_id && !knownStories.has(row.story_id)) missingStoryIds.add(row.story_id);
  }

  const [profilesRes, missingStoriesRes] = await Promise.all([
    profileIds.size > 0
      ? supabase.from("profiles").select("id, username").in("id", Array.from(profileIds))
      : Promise.resolve({ data: [] as Array<{ id: string; username: string }>, error: null }),
    missingStoryIds.size > 0
      ? supabase
          .from("stories")
          .select("id, title, message, emotion, custom_emotion, status")
          .in("id", Array.from(missingStoryIds))
      : Promise.resolve({ data: [] as AdminReportStory[], error: null }),
  ]);

  const usernames = new Map<string, string>();
  for (const row of (profilesRes.data ?? []) as Array<{ id: string; username: string }>) {
    usernames.set(row.id, row.username);
  }
  for (const row of (missingStoriesRes.data ?? []) as AdminReportStory[]) {
    knownStories.set(row.id, row);
  }

  const pending = pendingRows.map((row) => asStory(row, usernames));
  const published = publishedRows.map((row) => asStory(row, usernames));

  const reports: AdminReport[] = reportRows.map((row) => ({
    id: row.id,
    story_id: row.story_id,
    reason: row.reason,
    details: row.details,
    status: row.status,
    created_at: row.created_at,
    resolved_at: row.resolved_at,
    story: knownStories.get(row.story_id) ?? null,
  }));

  const logs: AdminLog[] = logRows.map((row) => {
    const story = row.story_id ? knownStories.get(row.story_id) : undefined;
    return {
      id: row.id,
      story_id: row.story_id,
      action: row.action,
      notes: row.notes,
      created_at: row.created_at,
      moderator_username: row.moderator_id ? (usernames.get(row.moderator_id) ?? null) : null,
      story_title: story?.title ?? null,
      story_snippet: story?.message ?? null,
    };
  });

  // Compute top recent emotion from published stories.
  const emotionTotals = new Map<string, number>();
  for (const row of publishedRows) {
    emotionTotals.set(row.emotion, (emotionTotals.get(row.emotion) ?? 0) + 1);
  }
  let topEmotion: string | null = null;
  let topEmotionCount = 0;
  for (const [emotion, count] of emotionTotals.entries()) {
    if (count > topEmotionCount) {
      topEmotionCount = count;
      topEmotion = emotion;
    }
  }

  const data: AdminData = {
    pending,
    reports,
    published,
    logs,
    stats: {
      pending: pendingCount.count ?? pending.length,
      openReports: reportsCount.count ?? reports.length,
      published: publishedCount.count ?? published.length,
      actionsLogged: logsCount.count ?? logs.length,
      storiesLast24h: last24hCount.count ?? 0,
      storiesLast7d: last7dCount.count ?? 0,
      totalUsers: usersCount.count ?? 0,
      topEmotion,
    },
  };

  return (
    <AdminDashboard
      data={data}
      admin={{
        username: session.profile.username,
        displayName: session.profile.display_name,
        email: session.email,
      }}
    />
  );
}
