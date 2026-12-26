"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Activity,
  ArrowUpRight,
  Check,
  CheckCheck,
  CircleAlert,
  Clock,
  ExternalLink,
  Eye,
  FileClock,
  Flag,
  History,
  Inbox,
  Loader2,
  MapPin,
  MessageSquarePlus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SignOutButton } from "@/components/auth/sign-out-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { StoryArt } from "@/components/story/story-art";
import { TimeAgo } from "@/components/story/time-ago";
import {
  moderateStoryAction,
  resolveReportAction,
} from "@/app/admin/actions";
import { getEmotionMeta } from "@/lib/emotions";
import { formatDateTime, truncate } from "@/lib/format";
import { placeLabel } from "@/lib/locations";
import { REPORT_REASONS } from "@/lib/validation";
import type {
  AdminData,
  AdminLog,
  AdminReport,
  AdminStory,
} from "@/lib/admin-types";
import { cn } from "@/lib/utils";

type TabKey = "pending" | "reports" | "published" | "history";
type StoryAction = "approved" | "rejected" | "removed";
type ReportStatus = "reviewed" | "resolved" | "dismissed";

interface AdminDashboardProps {
  data: AdminData;
  admin: {
    username: string;
    displayName: string | null;
    email: string | null;
  };
}

function reasonLabel(value: string): string {
  return (
    REPORT_REASONS.find((reason) => reason.value === value)?.label ?? value
  );
}

export function AdminDashboard({ data, admin }: AdminDashboardProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>(() => {
    // New stories publish immediately, so land on what needs attention first.
    if (data.pending.length > 0) return "pending";
    if (data.reports.length > 0) return "reports";
    return "published";
  });
  const [done, setDone] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  // Removal confirmation dialog state
  const [removeTarget, setRemoveTarget] = useState<AdminStory | null>(null);
  const [removeNote, setRemoveNote] = useState("");
  const [liveMonitor, setLiveMonitor] = useState(false);
  const [publishedQuery, setPublishedQuery] = useState("");
  const [refreshing, startRefresh] = useTransition();

  useEffect(() => {
    if (!liveMonitor) return;
    const timer = window.setInterval(() => {
      startRefresh(() => router.refresh());
    }, 30000);
    return () => window.clearInterval(timer);
  }, [liveMonitor, router]);

  const pending = useMemo(
    () => data.pending.filter((s) => !done.has(`story:${s.id}`)),
    [data.pending, done],
  );
  const reports = useMemo(
    () => data.reports.filter((r) => !done.has(`report:${r.id}`)),
    [data.reports, done],
  );
  const published = useMemo(
    () => data.published.filter((s) => !done.has(`story:${s.id}`)),
    [data.published, done],
  );
  const filteredPublished = useMemo(() => {
    const q = publishedQuery.trim().toLowerCase();
    if (!q) return published;
    return published.filter((s) =>
      [s.title, s.message, s.city, s.province, s.author_username]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    );
  }, [published, publishedQuery]);

  const pendingDelta = data.pending.length - pending.length;
  const reportDelta = data.reports.length - reports.length;
  const publishedDelta = data.published.length - published.length;
  const stats = {
    pending: Math.max(0, data.stats.pending - pendingDelta),
    openReports: Math.max(0, data.stats.openReports - reportDelta),
    published: Math.max(0, data.stats.published - publishedDelta),
    actionsLogged: data.stats.actionsLogged,
    storiesLast24h: data.stats.storiesLast24h,
    storiesLast7d: data.stats.storiesLast7d,
    totalUsers: data.stats.totalUsers,
    topEmotion: data.stats.topEmotion,
  };
  const attentionCount = stats.pending + stats.openReports;
  const topEmotionLabel = stats.topEmotion
    ? getEmotionMeta(stats.topEmotion).label
    : "—";

  function markDone(key: string) {
    setDone((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }

  async function runStoryAction(
    storyId: string,
    action: StoryAction,
    note?: string,
    opts?: { silentHide?: boolean },
  ): Promise<boolean> {
    const key = `story:${storyId}:${action}`;
    setBusy(key);
    const result = await moderateStoryAction({
      storyId,
      action,
      notes: note?.trim() || null,
    });
    setBusy(null);

    if (!result.ok) {
      toast.error(result.error);
      return false;
    }

    if (action === "approved") toast.success("Story approved — it's now live on the map.");
    else if (action === "rejected") toast.success("Story rejected. It won't be published.");
    else toast.success("Story removed from LetItOut.");

    if (!opts?.silentHide) markDone(`story:${storyId}`);
    setOpenNotes((prev) => ({ ...prev, [storyId]: false }));
    setNotes((prev) => ({ ...prev, [storyId]: "" }));

    startRefresh(() => router.refresh());
    return true;
  }

  async function runReportAction(reportId: string, status: ReportStatus) {
    const key = `report:${reportId}:${status}`;
    setBusy(key);
    const result = await resolveReportAction({ reportId, status });
    setBusy(null);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    if (status === "reviewed") toast.success("Report marked as reviewed.");
    else if (status === "resolved") toast.success("Report resolved.");
    else toast.success("Report dismissed.");

    markDone(`report:${reportId}`);
    startRefresh(() => router.refresh());
  }

  async function handleReportRemoveStory(report: AdminReport) {
    const storyId = report.story_id;
    setBusy(`report-remove:${report.id}`);
    const result = await moderateStoryAction({
      storyId,
      action: "removed",
      notes: "Removed from a report.",
    });
    setBusy(null);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success("Story removed. Related reports were resolved.");
    markDone(`story:${storyId}`);
    for (const r of data.reports) {
      if (r.story_id === storyId) markDone(`report:${r.id}`);
    }
    startRefresh(() => router.refresh());
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    const target = removeTarget;
    const ok = await runStoryAction(target.id, "removed", removeNote, {
      silentHide: true,
    });
    if (ok) {
      setRemoveTarget(null);
      setRemoveNote("");
    }
  }

  const tabs: Array<{
    key: TabKey;
    label: string;
    icon: typeof Inbox;
    count?: number;
  }> = [
    { key: "pending", label: "Pending", icon: Inbox, count: pending.length },
    { key: "reports", label: "Reports", icon: Flag, count: reports.length },
    { key: "published", label: "Published", icon: ShieldCheck, count: published.length },
    { key: "history", label: "History", icon: History },
  ];

  const removeBusy = removeTarget
    ? busy === `story:${removeTarget.id}:removed`
    : false;

  return (
    <div className="min-h-dvh bg-ink">
      {/* Top bar */}
      <header className="glass-dark sticky top-0 z-30 border-b border-white/[0.07]">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Logo size="sm" href="/" />
            <span className="hidden h-6 w-px bg-white/10 sm:block" aria-hidden />
            <span className="hidden items-center gap-1.5 rounded-full border border-gold/25 bg-gold/10 px-3 py-1 text-[11px] font-bold tracking-wide text-gold uppercase sm:inline-flex">
              <ShieldCheck aria-hidden className="size-3.5" />
              Moderation
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden max-w-[160px] truncate text-xs text-ash sm:block">
              @{admin.username}
            </span>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-cream/85 transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              <ArrowUpRight aria-hidden className="size-3.5" />
              <span className="hidden sm:inline">View site</span>
              <span className="sr-only sm:hidden">View site</span>
            </Link>
            <SignOutButton compact className="size-9 !px-0" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 md:px-8 md:pt-9">
        {/* Heading */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-gold/90 uppercase">
              LetItOut Dashboard
            </p>
            <h1 className="mt-1.5 font-display text-[30px] leading-none font-medium tracking-tight text-cream md:text-4xl">
              Keep the stories safe.
            </h1>
            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-ash">
              Keep published stories true to our Community Guidelines. New stories
              go live instantly, so patrol the map, handle reports, and remove
              anything unsafe. Every action is logged.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setLiveMonitor((v) => !v)}
              aria-pressed={liveMonitor}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2.5 text-xs font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                liveMonitor
                  ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200"
                  : "border-white/12 bg-white/[0.03] text-ash hover:border-gold/40 hover:text-gold",
              )}
            >
              <span className="relative flex size-2">
                {liveMonitor ? (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                ) : null}
                <span
                  className={cn(
                    "relative inline-flex size-2 rounded-full",
                    liveMonitor ? "bg-emerald-400" : "bg-ash/60",
                  )}
                />
              </span>
              Live {liveMonitor ? "On (30s)" : "Off"}
            </button>
            <button
              type="button"
              onClick={() => startRefresh(() => router.refresh())}
              disabled={refreshing}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.03] px-4 py-2.5 text-xs font-semibold text-cream/85 transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 disabled:opacity-60"
            >
              <RefreshCw
                aria-hidden
                className={cn("size-3.5", refreshing && "animate-spin")}
              />
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        </div>

        {/* Stats (clickable to jump to section) */}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Awaiting review"
            value={stats.pending}
            icon={FileClock}
            highlight={stats.pending > 0}
            onClick={() => setTab("pending")}
          />
          <StatCard
            label="Open reports"
            value={stats.openReports}
            icon={Flag}
            highlight={stats.openReports > 0}
            tone="rose"
            onClick={() => setTab("reports")}
          />
          <StatCard
            label="Live stories"
            value={stats.published}
            icon={ShieldCheck}
            onClick={() => setTab("published")}
          />
          <StatCard
            label="Moderation actions"
            value={stats.actionsLogged}
            icon={History}
            onClick={() => setTab("history")}
          />
        </div>

        {/* Simple site health & activity monitoring */}
        <div className="surface-card animate-rise mt-3 grid gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl border",
                attentionCount > 0
                  ? "border-amber-300/30 bg-amber-400/10 text-amber-200"
                  : "border-emerald-300/25 bg-emerald-400/10 text-emerald-200",
              )}
            >
              <Activity aria-hidden className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-wide text-ash uppercase">
                Site status
              </p>
              <p className="truncate text-sm font-semibold text-cream">
                {attentionCount > 0
                  ? `${attentionCount} ${attentionCount === 1 ? "item" : "items"} to check`
                  : "All clear & healthy"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-gold/25 bg-gold/10 text-gold">
              <Clock aria-hidden className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-wide text-ash uppercase">
                New activity
              </p>
              <p className="truncate text-sm font-semibold text-cream">
                {stats.storiesLast24h} today · {stats.storiesLast7d} this week
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-cream/85">
              <Users aria-hidden className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-wide text-ash uppercase">
                Storytellers
              </p>
              <p className="truncate text-sm font-semibold text-cream">
                {stats.totalUsers} registered
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-gold/25 bg-gold/10 text-gold">
              <Sparkles aria-hidden className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-wide text-ash uppercase">
                Top mood
              </p>
              <p className="truncate text-sm font-semibold text-cream">
                {topEmotionLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Moderation sections"
          className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
        >
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                  active
                    ? "border-gold bg-gold text-ink shadow-[0_8px_24px_-10px_rgba(255,198,41,0.9)]"
                    : "border-white/10 bg-white/[0.03] text-cream/80 hover:border-gold/35 hover:text-gold",
                )}
              >
                <Icon aria-hidden className="size-4" />
                {item.label}
                {typeof item.count === "number" ? (
                  <span
                    className={cn(
                      "grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                      active
                        ? "bg-ink/90 text-gold"
                        : item.count > 0
                          ? "bg-gold/15 text-gold"
                          : "bg-white/[0.07] text-ash",
                    )}
                  >
                    {item.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Panels */}
        <section className="mt-5" role="tabpanel">
          {tab === "pending" ? (
            pending.length > 0 ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {pending.map((story) => {
                  const approveKey = `story:${story.id}:approved`;
                  const rejectKey = `story:${story.id}:rejected`;
                  const noteOpen = Boolean(openNotes[story.id]);
                  return (
                    <article
                      key={story.id}
                      className="surface-card animate-rise flex flex-col rounded-2xl p-4 sm:p-5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <EmotionBadge
                            emotion={story.emotion}
                            customEmotion={story.custom_emotion}
                            size="md"
                          />
                          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-cream/75">
                            {story.author_username
                              ? `@${story.author_username}`
                              : "Anonymous"}
                          </span>
                        </div>
                        <span
                          className="inline-flex shrink-0 items-center gap-1.5 text-[11px] text-ash"
                          title={formatDateTime(story.created_at)}
                        >
                          <Clock aria-hidden className="size-3.5 text-gold/80" />
                          <TimeAgo iso={story.created_at} />
                        </span>
                      </div>

                      <div className="mt-3.5 flex gap-3.5">
                        <StoryArt
                          emotion={story.emotion}
                          customEmotion={story.custom_emotion}
                          seed={story.id}
                          className="hidden h-[96px] w-[82px] shrink-0 ring-1 ring-white/10 sm:block"
                        />
                        <div className="min-w-0 flex-1">
                          {story.title?.trim() ? (
                            <h2 className="font-display text-[19px] leading-snug font-medium text-cream">
                              {story.title}
                            </h2>
                          ) : null}
                          <p
                            className={cn(
                              "text-[14.5px] leading-[1.75] whitespace-pre-wrap text-cream/90",
                              story.title?.trim() ? "mt-1.5" : "",
                            )}
                          >
                            {story.message}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ash">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin aria-hidden className="size-3.5 text-gold" />
                          {placeLabel(story.city, story.province) ||
                            "No location provided"}
                        </span>
                        {story.latitude != null && story.longitude != null ? (
                          <span className="font-mono text-[10.5px] text-ash/70">
                            ~{story.latitude.toFixed(2)}, {story.longitude.toFixed(2)}
                          </span>
                        ) : null}
                        <span className="text-ash/60">
                          Submitted {formatDateTime(story.created_at)}
                        </span>
                      </div>

                      {noteOpen ? (
                        <div className="animate-rise mt-3.5">
                          <label
                            htmlFor={`note-${story.id}`}
                            className="text-[11px] font-medium text-ash"
                          >
                            Moderation note <span className="text-ash/60">(optional, recorded in history)</span>
                          </label>
                          <textarea
                            id={`note-${story.id}`}
                            value={notes[story.id] ?? ""}
                            onChange={(e) =>
                              setNotes((prev) => ({
                                ...prev,
                                [story.id]: e.target.value,
                              }))
                            }
                            maxLength={500}
                            rows={2}
                            placeholder="Why are you approving or rejecting this story?"
                            className="mt-1.5 w-full resize-none rounded-xl border border-white/10 bg-[#101012] p-3 text-[13px] leading-relaxed text-cream placeholder:text-ash/50 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                          />
                        </div>
                      ) : null}

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-4">
                        <button
                          type="button"
                          onClick={() => runStoryAction(story.id, "approved", notes[story.id])}
                          disabled={busy !== null}
                          className="inline-flex min-w-[124px] flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-4 py-2.5 text-[13px] font-bold text-ink shadow-[0_8px_22px_-10px_rgba(255,198,41,0.9)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98] disabled:opacity-50"
                        >
                          {busy === approveKey ? (
                            <Loader2 aria-hidden className="size-4 animate-spin" />
                          ) : (
                            <Check aria-hidden className="size-4" strokeWidth={2.8} />
                          )}
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => runStoryAction(story.id, "rejected", notes[story.id])}
                          disabled={busy !== null}
                          className="inline-flex min-w-[124px] flex-1 items-center justify-center gap-1.5 rounded-full border border-rose-300/25 bg-rose-400/[0.08] px-4 py-2.5 text-[13px] font-semibold text-rose-200 transition-colors outline-none hover:border-rose-300/50 hover:bg-rose-400/[0.14] focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98] disabled:opacity-50"
                        >
                          {busy === rejectKey ? (
                            <Loader2 aria-hidden className="size-4 animate-spin" />
                          ) : (
                            <X aria-hidden className="size-4" strokeWidth={2.6} />
                          )}
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenNotes((prev) => ({
                              ...prev,
                              [story.id]: !prev[story.id],
                            }))
                          }
                          aria-expanded={noteOpen}
                          aria-label={noteOpen ? "Hide moderation note" : "Add moderation note"}
                          title="Add moderation note"
                          className={cn(
                            "grid size-10 shrink-0 place-items-center rounded-full border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                            noteOpen
                              ? "border-gold/50 bg-gold/10 text-gold"
                              : "border-white/10 bg-white/[0.03] text-ash hover:border-gold/40 hover:text-gold",
                          )}
                        >
                          <MessageSquarePlus aria-hidden className="size-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyPanel
                icon={Inbox}
                title="All clear — no pending stories."
                description="New stories go live the moment they're published, so nothing waits here for approval. Any legacy pending stories would appear in this queue."
              />
            )
          ) : null}

          {tab === "reports" ? (
            reports.length > 0 ? (
              <div className="space-y-4">
                <p className="flex items-start gap-2 rounded-2xl border border-gold/15 bg-gold/[0.05] px-4 py-3 text-xs leading-relaxed text-cream/80">
                  <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-gold" />
                  Reports are anonymous. Reporter identities are never stored or shown.
                  Removing a story automatically resolves its open reports.
                </p>
                <div className="grid gap-4 lg:grid-cols-2">
                  {reports.map((report) => {
                    const reviewedKey = `report:${report.id}:reviewed`;
                    const resolvedKey = `report:${report.id}:resolved`;
                    const dismissedKey = `report:${report.id}:dismissed`;
                    const removeKey = `report-remove:${report.id}`;
                    const canRemove = report.story?.status === "approved";
                    const rowBusy =
                      busy === reviewedKey ||
                      busy === resolvedKey ||
                      busy === dismissedKey ||
                      busy === removeKey;
                    return (
                      <article
                        key={report.id}
                        className="surface-card animate-rise flex flex-col rounded-2xl p-4 sm:p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/30 bg-rose-400/10 px-3 py-1 text-[11px] font-bold text-rose-200">
                              <Flag aria-hidden className="size-3.5" />
                              {reasonLabel(report.reason)}
                            </span>
                            <span
                              className={cn(
                                "rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide uppercase",
                                report.status === "pending"
                                  ? "border-gold/30 bg-gold/10 text-gold"
                                  : "border-sky-300/25 bg-sky-400/10 text-sky-200",
                              )}
                            >
                              {report.status === "pending" ? "New" : "Reviewed"}
                            </span>
                          </div>
                          <span
                            className="inline-flex items-center gap-1.5 text-[11px] text-ash"
                            title={formatDateTime(report.created_at)}
                          >
                            <Clock aria-hidden className="size-3.5 text-gold/80" />
                            <TimeAgo iso={report.created_at} />
                          </span>
                        </div>

                        {report.details?.trim() ? (
                          <blockquote className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-[13.5px] leading-relaxed text-cream/90">
                            &ldquo;{report.details.trim()}&rdquo;
                          </blockquote>
                        ) : (
                          <p className="mt-3 text-xs text-ash/70 italic">
                            No additional details were given.
                          </p>
                        )}

                        {/* Linked story */}
                        <div className="mt-3.5 rounded-xl border border-white/[0.07] bg-[#111113] p-3">
                          {report.story ? (
                            <>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <EmotionBadge
                                  emotion={report.story.emotion}
                                  customEmotion={report.story.custom_emotion}
                                />
                                <span
                                  className={cn(
                                    "rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
                                    report.story.status === "approved"
                                      ? "border-emerald-300/25 bg-emerald-400/10 text-emerald-200"
                                      : report.story.status === "removed"
                                        ? "border-rose-300/25 bg-rose-400/10 text-rose-200"
                                        : "border-white/12 bg-white/[0.05] text-ash",
                                  )}
                                >
                                  {report.story.status}
                                </span>
                                {report.story.status === "approved" ? (
                                  <Link
                                    href={`/story/${report.story.id}`}
                                    target="_blank"
                                    className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-gold/90 hover:text-gold"
                                  >
                                    Open story
                                    <ExternalLink aria-hidden className="size-3" />
                                  </Link>
                                ) : null}
                              </div>
                              {report.story.title?.trim() ? (
                                <p className="mt-2 font-display text-[16px] leading-snug font-medium text-cream">
                                  {report.story.title}
                                </p>
                              ) : null}
                              <p className="mt-1 line-clamp-3 text-[13px] leading-relaxed text-cream/80">
                                {truncate(report.story.message, 220)}
                              </p>
                            </>
                          ) : (
                            <p className="text-xs text-ash">
                              The reported story is no longer available.
                            </p>
                          )}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-4">
                          {report.status === "pending" ? (
                            <button
                              type="button"
                              onClick={() => runReportAction(report.id, "reviewed")}
                              disabled={busy !== null}
                              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-4 py-2.5 text-xs font-semibold text-cream transition-colors outline-none hover:border-sky-300/40 hover:text-sky-200 focus-visible:ring-2 focus-visible:ring-gold/70 disabled:opacity-50"
                            >
                              {busy === reviewedKey ? (
                                <Loader2 aria-hidden className="size-3.5 animate-spin" />
                              ) : (
                                <Eye aria-hidden className="size-3.5" />
                              )}
                              Mark reviewed
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => runReportAction(report.id, "resolved")}
                            disabled={busy !== null}
                            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gold px-4 py-2.5 text-xs font-bold text-ink transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98] disabled:opacity-50"
                          >
                            {busy === resolvedKey ? (
                              <Loader2 aria-hidden className="size-3.5 animate-spin" />
                            ) : (
                              <CheckCheck aria-hidden className="size-3.5" />
                            )}
                            Resolve
                          </button>
                          <button
                            type="button"
                            onClick={() => runReportAction(report.id, "dismissed")}
                            disabled={busy !== null}
                            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-4 py-2.5 text-xs font-semibold text-cream/85 transition-colors outline-none hover:border-white/25 focus-visible:ring-2 focus-visible:ring-gold/70 disabled:opacity-50"
                          >
                            {busy === dismissedKey ? (
                              <Loader2 aria-hidden className="size-3.5 animate-spin" />
                            ) : (
                              <X aria-hidden className="size-3.5" />
                            )}
                            Dismiss
                          </button>
                          {canRemove && report.story ? (
                            <button
                              type="button"
                              onClick={() => handleReportRemoveStory(report)}
                              disabled={busy !== null}
                              className="ml-auto inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-300/25 bg-rose-400/[0.08] px-4 py-2.5 text-xs font-semibold text-rose-200 transition-colors outline-none hover:border-rose-300/50 hover:bg-rose-400/[0.14] focus-visible:ring-2 focus-visible:ring-gold/70 disabled:opacity-50"
                            >
                              {busy === removeKey ? (
                                <Loader2 aria-hidden className="size-3.5 animate-spin" />
                              ) : (
                                <Trash2 aria-hidden className="size-3.5" />
                              )}
                              Remove story
                            </button>
                          ) : null}
                          {!canRemove && !rowBusy ? (
                            <span className="ml-auto text-[11px] text-ash/70">
                              {report.story?.status === "removed"
                                ? "Story already removed"
                                : ""}
                            </span>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ) : (
              <EmptyPanel
                icon={Flag}
                title="No open reports."
                description="When readers flag a published story, it will appear here with the reason and details they shared."
              />
            )
          ) : null}

          {tab === "published" ? (
            published.length > 0 ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ash"
                  />
                  <input
                    type="search"
                    value={publishedQuery}
                    onChange={(e) => setPublishedQuery(e.target.value)}
                    placeholder="Search live stories by text, city, or @username…"
                    aria-label="Search live stories"
                    className="h-11 w-full rounded-2xl border border-white/10 bg-[#141417] pr-4 pl-11 text-sm text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                  />
                </div>
                {filteredPublished.length > 0 ? (
                  <div className="surface-card overflow-hidden rounded-2xl">
                    <ul className="divide-y divide-white/[0.06]">
                      {filteredPublished.map((story) => {
                    const removeKey = `story:${story.id}:removed`;
                    return (
                      <li
                        key={story.id}
                        className="flex flex-col gap-3 p-4 transition-colors hover:bg-white/[0.02] sm:flex-row sm:items-center sm:gap-4 sm:px-5"
                      >
                        <StoryArt
                          emotion={story.emotion}
                          customEmotion={story.custom_emotion}
                          seed={story.id}
                          className="hidden h-[68px] w-[58px] shrink-0 ring-1 ring-white/10 sm:block"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <EmotionBadge
                              emotion={story.emotion}
                              customEmotion={story.custom_emotion}
                            />
                            {story.title?.trim() ? (
                              <span className="truncate text-[14px] font-semibold text-cream">
                                {story.title}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ash">
                            {truncate(story.message, 170)}
                          </p>
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ash/80">
                            <span className="inline-flex items-center gap-1">
                              <MapPin aria-hidden className="size-3 text-gold" />
                              {placeLabel(story.city, story.province) || "No location"}
                            </span>
                            <span>
                              Published {formatDateTime(story.approved_at ?? story.created_at)}
                            </span>
                            {story.author_username ? (
                              <span className="text-gold/80">@{story.author_username}</span>
                            ) : null}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 sm:flex-col lg:flex-row">
                          <Link
                            href={`/story/${story.id}`}
                            target="_blank"
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-4 py-2 text-xs font-semibold text-cream/85 transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 sm:w-full lg:w-auto"
                          >
                            <ExternalLink aria-hidden className="size-3.5" />
                            View
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setRemoveNote("");
                              setRemoveTarget(story);
                            }}
                            disabled={busy !== null}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-rose-300/25 bg-rose-400/[0.08] px-4 py-2 text-xs font-semibold text-rose-200 transition-colors outline-none hover:border-rose-300/50 hover:bg-rose-400/[0.14] focus-visible:ring-2 focus-visible:ring-gold/70 disabled:opacity-50 sm:w-full lg:w-auto"
                          >
                            {busy === removeKey ? (
                              <Loader2 aria-hidden className="size-3.5 animate-spin" />
                            ) : (
                              <Trash2 aria-hidden className="size-3.5" />
                            )}
                            Remove
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
                ) : (
                  <EmptyPanel
                    icon={Search}
                    title="No matching stories."
                    description="Try a different keyword, city, or username."
                  />
                )}
              </div>
            ) : (
              <EmptyPanel
                icon={ShieldCheck}
                title="No published stories yet."
                description="Share a story from /share and it goes live on the map, in Explore, and here right away."
              />
            )
          ) : null}

          {tab === "history" ? (
            data.logs.length > 0 ? (
              <div className="surface-card overflow-hidden rounded-2xl">
                <ul className="divide-y divide-white/[0.06]">
                  {data.logs.map((log) => (
                    <HistoryRow key={log.id} log={log} />
                  ))}
                </ul>
              </div>
            ) : (
              <EmptyPanel
                icon={History}
                title="No moderation history yet."
                description="Every approval, rejection, and removal is recorded here with the moderator, timestamp, and any notes."
              />
            )
          ) : null}
        </section>

        <p className="mt-10 text-center text-[11px] leading-relaxed text-ash/60">
          LetItOut moderation · Public reads and writes are enforced by Supabase Row
          Level Security. New stories publish immediately; removals hide them at once.
        </p>
      </main>

      {/* Remove confirmation dialog */}
      <Dialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open && !removeBusy) {
            setRemoveTarget(null);
            setRemoveNote("");
          }
        }}
      >
        <DialogContent className="max-w-md border-white/10 bg-[#17171a] text-cream ring-white/10">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl font-medium text-cream">
              <span className="grid size-9 place-items-center rounded-full border border-rose-300/25 bg-rose-400/10 text-rose-200">
                <CircleAlert aria-hidden className="size-4.5" />
              </span>
              Remove this story?
            </DialogTitle>
            <DialogDescription className="text-[13px] leading-relaxed text-ash">
              It will disappear from the map, Explore, Random, its public link, and the
              author&apos;s profile immediately. Open reports on this story are resolved
              automatically.
            </DialogDescription>
          </DialogHeader>

          {removeTarget ? (
            <blockquote className="rounded-xl border border-white/[0.07] bg-[#101012] px-3.5 py-3 text-[13px] leading-relaxed text-cream/85">
              {removeTarget.title?.trim() ? (
                <span className="mb-1 block font-semibold text-cream">
                  {removeTarget.title}
                </span>
              ) : null}
              {truncate(removeTarget.message, 180)}
            </blockquote>
          ) : null}

          <div>
            <label htmlFor="remove-note" className="text-xs font-medium text-ash">
              Reason for removal{" "}
              <span className="text-ash/60">(optional, recorded in history)</span>
            </label>
            <textarea
              id="remove-note"
              value={removeNote}
              onChange={(e) => setRemoveNote(e.target.value)}
              maxLength={500}
              rows={2}
              placeholder="e.g. Contains personal information"
              className="mt-1.5 w-full resize-none rounded-xl border border-white/10 bg-[#101012] p-3 text-sm leading-relaxed text-cream placeholder:text-ash/50 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
            />
          </div>

          <DialogFooter className="border-white/10 bg-white/[0.03]">
            <button
              type="button"
              onClick={() => {
                setRemoveTarget(null);
                setRemoveNote("");
              }}
              disabled={removeBusy}
              className="rounded-full border border-white/12 px-4 py-2 text-xs font-semibold text-cream/85 transition-colors hover:border-white/25 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmRemove}
              disabled={removeBusy}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-rose-400 px-4 py-2 text-xs font-bold text-ink transition-all hover:brightness-105 disabled:opacity-60"
            >
              {removeBusy ? (
                <Loader2 aria-hidden className="size-3.5 animate-spin" />
              ) : (
                <Trash2 aria-hidden className="size-3.5" />
              )}
              Remove story
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  highlight = false,
  tone = "gold",
  onClick,
}: {
  label: string;
  value: number;
  icon: typeof Inbox;
  highlight?: boolean;
  tone?: "gold" | "rose";
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "surface-card rounded-2xl p-4 text-left transition-all duration-200 outline-none hover:-translate-y-0.5 hover:border-gold/35 focus-visible:ring-2 focus-visible:ring-gold/70",
        highlight && tone === "gold" && "border-gold/35",
        highlight && tone === "rose" && "border-rose-300/30",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-ash uppercase">
          {label}
        </span>
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full border",
            tone === "rose"
              ? "border-rose-300/25 bg-rose-400/10 text-rose-200"
              : "border-gold/25 bg-gold/10 text-gold",
          )}
        >
          <Icon aria-hidden className="size-4" />
        </span>
      </div>
      <p className="mt-2 font-display text-[32px] leading-none font-medium text-cream">
        {value}
      </p>
    </button>
  );
}

function EmptyPanel({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Inbox;
  title: string;
  description: string;
}) {
  return (
    <div className="surface-card animate-rise flex flex-col items-center rounded-3xl px-6 py-12 text-center">
      <div className="grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
        <Icon aria-hidden className="size-7" />
      </div>
      <h2 className="mt-4 font-display text-xl leading-snug text-cream">{title}</h2>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ash">{description}</p>
    </div>
  );
}

function HistoryRow({ log }: { log: AdminLog }) {
  const style =
    log.action === "approved"
      ? {
          label: "Approved",
          className: "border-emerald-300/25 bg-emerald-400/10 text-emerald-200",
          dot: "bg-emerald-300",
        }
      : log.action === "rejected"
        ? {
            label: "Rejected",
            className: "border-rose-300/25 bg-rose-400/10 text-rose-200",
            dot: "bg-rose-300",
          }
        : {
            label: "Removed",
            className: "border-orange-300/25 bg-orange-400/10 text-orange-200",
            dot: "bg-orange-300",
          };

  const snippet =
    log.story_title?.trim() || (log.story_snippet ? truncate(log.story_snippet, 90) : null);

  return (
    <li className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-start sm:gap-4 sm:px-5">
      <span
        className={cn(
          "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold tracking-wide uppercase",
          style.className,
        )}
      >
        <span aria-hidden className={cn("size-1.5 rounded-full", style.dot)} />
        {style.label}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] leading-snug text-cream/90">
          {snippet ? (
            <>
              {log.story_title?.trim() ? (
                <span className="font-semibold text-cream">{log.story_title}</span>
              ) : (
                <span>&ldquo;{snippet}&rdquo;</span>
              )}
            </>
          ) : (
            <span className="text-ash italic">Story no longer available</span>
          )}
        </p>
        {log.notes?.trim() ? (
          <p className="mt-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-xs leading-relaxed text-ash">
            Note: {log.notes.trim()}
          </p>
        ) : null}
        <p className="mt-1.5 text-[11px] text-ash/75">
          by{" "}
          <span className="text-gold/85">
            {log.moderator_username ? `@${log.moderator_username}` : "moderator"}
          </span>
          {" · "}
          {formatDateTime(log.created_at)}
        </p>
      </div>
    </li>
  );
}
