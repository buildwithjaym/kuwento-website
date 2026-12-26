import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { CopyProfileLink } from "@/components/profile/copy-profile-link";
import { StoryCard } from "@/components/story/story-card";
import { getPublicProfile, getStoriesByAuthor } from "@/lib/data/profiles";
import { formatStoryDate, initials, profileName } from "@/lib/format";

export const instant = false;

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await getPublicProfile(username);
  if (!profile) return { title: "Storyteller not found" };

  const name = profileName(profile);
  const description =
    profile.bio?.trim() ||
    `Read anonymous stories shared by @${profile.username} on LetItOut.`;
  return {
    title: `@${profile.username} · ${name}`,
    description,
    alternates: { canonical: `/${profile.username}` },
    openGraph: {
      title: `${name} (@${profile.username}) · LetItOut`,
      description,
      type: "profile",
      url: `/${profile.username}`,
    },
  };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  const profile = await getPublicProfile(username);
  if (!profile) notFound();

  const stories = await getStoriesByAuthor(profile.username);
  const name = profileName(profile);
  const joined = formatStoryDate(profile.created_at);
  const storyCount = Math.max(profile.story_count ?? 0, stories.length);
  const hasLocationStories = stories.some(
    (story) => story.latitude != null && story.longitude != null,
  );

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-[max(16px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
      {/* Minimal top bar: brand only, so the profile takes centre stage */}
      <div className="flex items-center justify-between">
        <Logo size="sm" href="/" />
        <Link
          href="/share"
          className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3.5 py-2 text-xs font-bold text-ink shadow-[0_8px_22px_-8px_rgba(255,198,41,0.8)] transition-all hover:brightness-105 active:scale-95"
        >
          <Sparkles aria-hidden className="size-3.5" strokeWidth={2.4} />
          Share yours
        </Link>
      </div>

      {/* Profile header */}
      <header className="relative mt-5 overflow-hidden rounded-3xl border border-white/[0.07] bg-[#151518]">
        <div
          aria-hidden
          className="relative h-28 overflow-hidden bg-[radial-gradient(120%_160%_at_15%_0%,rgba(255,198,41,0.42),transparent_55%),radial-gradient(90%_140%_at_100%_100%,rgba(229,168,23,0.28),transparent_60%),linear-gradient(160deg,#221b0d,#111113)]"
        >
          <div className="starfield absolute inset-0 opacity-70" />
          <span className="absolute top-5 left-[22%] size-1 rounded-full bg-white/70" />
          <span className="absolute top-8 right-[26%] size-1.5 rounded-full bg-gold/80 shadow-[0_0_10px_2px_rgba(255,198,41,0.6)]" />
          <span className="absolute bottom-4 left-[52%] size-1 rounded-full bg-white/40" />
        </div>

        <div className="px-5 pb-5">
          <div className="-mt-11 flex items-end justify-between gap-3">
            <div className="grid size-[88px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#FFDD6B] via-[#FFC629] to-[#E5A817] font-display text-[30px] font-bold text-ink shadow-[0_12px_32px_-8px_rgba(255,198,41,0.7),0_0_0_4px_#151518]">
              {initials(name)}
            </div>
            <span className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5 text-[11px] font-semibold text-gold">
              <MapPin aria-hidden className="size-3.5" />
              Storyteller in the Philippines
            </span>
          </div>

          <div className="mt-3.5">
            <h1 className="font-display text-[28px] leading-tight font-medium tracking-tight text-cream">
              {name}
            </h1>
            <p className="mt-0.5 text-sm font-medium text-gold/90">
              @{profile.username}
            </p>
            {profile.bio?.trim() ? (
              <p className="mt-3 text-[14.5px] leading-relaxed text-cream/85">
                {profile.bio.trim()}
              </p>
            ) : (
              <p className="mt-3 text-[14px] leading-relaxed text-ash">
                Sharing little pieces of life from somewhere in the Philippines.
              </p>
            )}
          </div>

          <dl className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/[0.07] pt-4 text-[13px]">
            <div className="flex items-center gap-2">
              <dt className="sr-only">Approved stories</dt>
              <dd className="font-semibold text-cream">
                {storyCount}{" "}
                <span className="font-normal text-ash">
                  {storyCount === 1 ? "story" : "stories"}
                </span>
              </dd>
            </div>
            <div className="flex items-center gap-1.5 text-ash">
              <CalendarDays aria-hidden className="size-4 text-gold" />
              <dt className="sr-only">Joined</dt>
              <dd>Joined {joined}</dd>
            </div>
          </dl>

          <div className="mt-4 flex flex-wrap gap-2">
            <CopyProfileLink username={profile.username} />
            {hasLocationStories ? (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-cream/85 transition-colors hover:border-gold/40 hover:text-gold"
              >
                <MapPin aria-hidden className="size-3 text-gold" />
                See on the map
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      {/* Stories */}
      <section className="mt-7" aria-labelledby="profile-stories-heading">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2
              id="profile-stories-heading"
              className="font-display text-[22px] leading-none font-medium text-cream"
            >
              stories
            </h2>
            <p className="mt-1.5 text-xs text-ash">
              Published stories shared by @{profile.username}.
            </p>
          </div>
        </div>

        {stories.length > 0 ? (
          <div className="mt-4 flex flex-col gap-3">
            {stories.map((story, index) => (
              <StoryCard
                key={story.id}
                story={story}
                style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
              />
            ))}
          </div>
        ) : (
          <div className="surface-card animate-rise mt-4 rounded-3xl px-6 py-10 text-center">
            <div className="mx-auto grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
              <Sparkles aria-hidden className="size-7" />
            </div>
            <p className="mt-4 font-display text-xl leading-snug text-cream">
              No published stories yet.
            </p>
            <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-ash">
              When @{profile.username} shares a story, it appears here right away —
              with its date and time.
            </p>
            <Link
              href="/explore"
              className="mt-5 inline-flex rounded-full border border-white/12 bg-white/[0.03] px-5 py-2.5 text-xs font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
            >
              Explore other stories
            </Link>
          </div>
        )}
      </section>

      <p className="mt-7 text-center text-[11px] leading-relaxed text-ash/70">
        LetItOut usernames are only needed to share a story or post in a thread.
        Reading stays anonymous — no likes, no followers, just stories.
      </p>
    </div>
  );
}
