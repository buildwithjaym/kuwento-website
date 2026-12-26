import type { Metadata } from "next";
import Link from "next/link";
import {
  AtSign,
  Bookmark,
  Clock,
  EyeOff,
  Lock,
  LogIn,
  MessageCircle,
  NotebookPen,
  Plus,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { DraftResumeCard } from "@/components/share/draft-resume-card";
import { StoryCard } from "@/components/story/story-card";
import { getSessionProfile } from "@/lib/auth";
import { getMyMessages } from "@/lib/data/messages";
import { getMyStories } from "@/lib/data/my-kwentos";
import { profileName } from "@/lib/format";

export const instant = false;

export const metadata: Metadata = {
  title: "My stories",
  description:
    "Your private collection of stories you've shared, including anonymous stories only you can see.",
};

export default async function MyStoriesPage() {
  const session = await getSessionProfile();

  if (!session?.profile) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
        <div className="flex items-center justify-between">
          <BackButton fallbackHref="/more" />
          <h1 className="text-[15px] font-semibold tracking-tight text-cream">
            My stories
          </h1>
          <span className="grid size-10 place-items-center text-gold" aria-hidden>
            <NotebookPen className="size-5" />
          </span>
        </div>

        <div className="animate-rise surface-card relative mt-5 overflow-hidden rounded-3xl p-5 sm:p-7">
          <span
            aria-hidden
            className="animate-glow pointer-events-none absolute -top-16 -right-14 size-48 rounded-full bg-gold/15 blur-3xl"
          />
          <div className="relative">
            <div className="grid size-14 place-items-center rounded-2xl border border-gold/35 bg-gold/10 text-gold shadow-[0_0_36px_-10px_rgba(255,198,41,0.7)]">
              <Lock aria-hidden className="size-6" strokeWidth={2.2} />
            </div>
            <h2 className="mt-5 font-display text-[27px] leading-[1.15] font-medium tracking-tight text-cream sm:text-4xl">
              Sign in to see your stories.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ash">
              My stories keeps every story you&apos;ve shared in one private
              place — including anonymous ones that only you can see are yours.
            </p>

            <ul className="mt-5 space-y-3 text-[13px] leading-relaxed text-ash">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-gold">
                  <EyeOff aria-hidden className="size-4" />
                </span>
                <span>
                  <strong className="block text-sm font-semibold text-cream">
                    Anonymous stays private
                  </strong>
                  Anonymous stories show up here for you only — never on your
                  public storyteller page.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-gold">
                  <ShieldCheck aria-hidden className="size-4" />
                </span>
                <span>
                  <strong className="block text-sm font-semibold text-cream">
                    No likes or followers
                  </strong>
                  Just your stories, kept together with the dates you shared
                  them.
                </span>
              </li>
            </ul>

            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                href="/login?next=/my-kwentos"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 py-3.5 text-[15px] font-bold text-ink shadow-[0_14px_36px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b1b1e] active:scale-[0.99]"
              >
                <LogIn aria-hidden className="size-4" />
                Sign in
              </Link>
              <Link
                href="/login?next=/my-kwentos&mode=signup"
                className="flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
              >
                <UserPlus aria-hidden className="size-4" />
                Create an account
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const profile = session.profile;
  const [{ stories, reachable }, inbox] = await Promise.all([
    getMyStories(session.userId, session.profile.username),
    getMyMessages(),
  ]);
  const unreadMessages =
    inbox.reachable && inbox.ready
      ? inbox.messages.filter((message) => !message.read_at).length
      : 0;
  const visibleStories = stories.filter(
    (story) => story.status === "approved" || story.status === "pending",
  );
  const anonymousCount = visibleStories.filter(
    (story) => story.is_anonymous,
  ).length;
  const hiddenCount = stories.length - visibleStories.length;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/more" />
        <h1 className="text-[15px] font-semibold tracking-tight text-cream">
          My stories
        </h1>
        <Link
          href="/share"
          aria-label="Share a new story"
          className="grid size-10 place-items-center rounded-full bg-gold text-ink shadow-[0_8px_22px_-8px_rgba(255,198,41,0.8)] transition-all hover:brightness-105 active:scale-95"
        >
          <Plus aria-hidden className="size-5" strokeWidth={2.6} />
        </Link>
      </div>

      <header className="mt-4">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
          Private to you
        </p>
        <h2 className="mt-1.5 font-display text-[30px] leading-[1.1] font-medium tracking-tight text-cream sm:text-4xl">
          Your stories, kept together.
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-ash">
          Every story you&apos;ve shared as{" "}
          <Link
            href={`/${profile.username}`}
            className="font-semibold text-gold/90 underline-offset-4 hover:text-gold hover:underline"
          >
            @{profile.username}
          </Link>
          , including anonymous ones. Only you can see this list.
        </p>
      </header>

      <DraftResumeCard username={profile.username} />

      {reachable ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-xs text-ash">
          <span className="inline-flex items-center gap-1.5">
            <NotebookPen aria-hidden className="size-3.5 text-gold" />
            <strong className="font-semibold text-cream">
              {visibleStories.length}{" "}
              {visibleStories.length === 1 ? "story" : "stories"}
            </strong>
          </span>
          {anonymousCount > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <EyeOff aria-hidden className="size-3.5 text-gold" />
              {anonymousCount} anonymous
            </span>
          ) : null}
          <Link
            href="/messages"
            className="inline-flex items-center gap-1.5 font-semibold text-cream/85 underline-offset-4 hover:text-gold hover:underline"
          >
            <MessageCircle aria-hidden className="size-3.5 text-gold" />
            Replies
            {unreadMessages > 0 ? (
              <span className="grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-extrabold text-ink">
                {unreadMessages > 99 ? "99+" : unreadMessages}
              </span>
            ) : null}
          </Link>
          <Link
            href="/saved"
            className="ml-auto inline-flex items-center gap-1.5 font-semibold text-cream/85 underline-offset-4 hover:text-gold hover:underline"
          >
            <Bookmark aria-hidden className="size-3.5 text-gold" />
            Saved stories
          </Link>
          <Link
            href={`/${profile.username}`}
            className="inline-flex items-center gap-1.5 font-semibold text-gold/90 underline-offset-4 hover:text-gold hover:underline"
          >
            <AtSign aria-hidden className="size-3.5" />
            View public page
          </Link>
        </div>
      ) : null}

      <section className="mt-6" aria-labelledby="my-kwentos-list-heading">
        <h2 id="my-kwentos-list-heading" className="sr-only">
          Your shared stories
        </h2>

        {!reachable ? (
          <div className="surface-card animate-rise rounded-3xl px-6 py-10 text-center">
            <p className="font-display text-xl leading-snug text-cream">
              We couldn&apos;t load your stories right now.
            </p>
            <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-ash">
              Please refresh in a moment. Your drafts on this device are safe.
            </p>
          </div>
        ) : visibleStories.length > 0 ? (
          <div className="flex flex-col gap-5">
            {visibleStories.map((story, index) => (
              <div key={story.id} className="animate-rise">
                <StoryCard
                  story={story}
                  style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
                />
                {story.is_anonymous ? (
                  <p className="mt-1.5 flex items-center gap-1.5 px-1.5 text-[11px] font-medium text-ash">
                    <EyeOff aria-hidden className="size-3.5 shrink-0 text-gold/85" />
                    Posted anonymously —{" "}
                    <span className="font-semibold text-gold/90">
                      only you can see this is yours
                    </span>
                  </p>
                ) : story.status === "pending" ? (
                  <p className="mt-1.5 flex items-center gap-1.5 px-1.5 text-[11px] font-medium text-ash">
                    <Clock aria-hidden className="size-3.5 shrink-0 text-gold/85" />
                    Waiting for review — only you can see this for now.
                  </p>
                ) : story.status === "approved" ? (
                  <p className="mt-1.5 flex items-center gap-1.5 px-1.5 text-[11px] text-ash/85">
                    <AtSign aria-hidden className="size-3.5 shrink-0 text-gold/70" />
                    Shared publicly as {profileName(profile)} (@
                    {profile.username})
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <div className="surface-card animate-rise mt-2 rounded-3xl px-6 py-10 text-center">
            <div className="mx-auto grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
              <NotebookPen aria-hidden className="size-7" />
            </div>
            <p className="mt-4 font-display text-xl leading-snug text-cream">
              No shared stories yet.
            </p>
            <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-ash">
              When you share a story, it lands here — with its date and time.
              Your draft saves on this device while you write.
            </p>
            <Link
              href="/share"
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2.5 text-xs font-bold text-ink transition-all hover:brightness-105"
            >
              <Plus aria-hidden className="size-3.5" strokeWidth={2.6} />
              Share your first story
            </Link>
          </div>
        )}

        {hiddenCount > 0 ? (
          <p className="mt-4 px-1 text-center text-[11px] leading-relaxed text-ash/70">
            {hiddenCount} earlier{" "}
            {hiddenCount === 1 ? "story was" : "stories were"} removed by
            moderators and {hiddenCount === 1 ? "is" : "are"} not shown here.
          </p>
        ) : null}
      </section>

      <p className="mt-8 text-center text-[11px] leading-relaxed text-ash/70">
        LetItOut has no public likes or followers — just stories, and public
        message threads anyone can read and reply to. This list is visible only
        to you, and you&apos;ll get a notification when someone replies on your
        story.
      </p>
    </div>
  );
}
