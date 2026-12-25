"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Dices,
  Globe,
  Heart,
  MapPin,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { SaveStoryButton } from "@/components/story/save-story-button";
import {
  CopyLinkButton,
  PostcardLink,
  ShareStoryButton,
} from "@/components/story/share-story";
import { StoryModal } from "@/components/story/story-modal";
import { EMOTIONS } from "@/lib/emotions";
import { formatStoryDateTime, truncate } from "@/lib/format";
import {
  REGION_ORDER,
  placeLabel,
  regionForStory,
  storyPlaceHref,
  type PhRegion,
} from "@/lib/locations";
import type { EmotionValue, Story } from "@/lib/types";
import { cn } from "@/lib/utils";

interface RandomViewProps {
  stories: Story[];
}

type RegionFilter = "all" | PhRegion;
type EmotionFilter = "all" | EmotionValue;

function filterStories(
  stories: Story[],
  region: RegionFilter,
  emotion: EmotionFilter,
) {
  return stories.filter((story) => {
    if (emotion !== "all" && String(story.emotion) !== emotion) return false;
    if (region !== "all" && regionForStory(story) !== region) return false;
    return true;
  });
}

function randomIndex(length: number, exclude?: number) {
  if (length <= 1) return 0;
  if (exclude == null) return Math.floor(Math.random() * length);
  let next = exclude;
  while (next === exclude) {
    next = Math.floor(Math.random() * length);
  }
  return next;
}

export function RandomView({ stories }: RandomViewProps) {
  const [region, setRegion] = useState<RegionFilter>("all");
  const [emotion, setEmotion] = useState<EmotionFilter>("all");
  const [index, setIndex] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [open, setOpen] = useState(false);
  const spinTimer = useRef<number | null>(null);

  const filteredStories = useMemo(
    () => filterStories(stories, region, emotion),
    [stories, region, emotion],
  );

  // Pick a random story right after mount (scheduled outside the effect body so
  // the first client render still matches the server HTML).
  useEffect(() => {
    if (stories.length <= 1) return;
    const frame = window.requestAnimationFrame(() => {
      setIndex(Math.floor(Math.random() * stories.length));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [stories.length]);

  useEffect(() => {
    return () => {
      if (spinTimer.current != null) {
        window.clearTimeout(spinTimer.current);
      }
    };
  }, []);

  const pickAnother = useCallback(() => {
    if (filteredStories.length === 0) return;
    setSpinning(true);
    if (spinTimer.current != null) {
      window.clearTimeout(spinTimer.current);
    }
    spinTimer.current = window.setTimeout(() => setSpinning(false), 420);

    const currentIndex =
      filteredStories.length > 0 ? index % filteredStories.length : 0;
    setIndex(randomIndex(filteredStories.length, currentIndex));
  }, [filteredStories.length, index]);

  function applyFilters(nextRegion: RegionFilter, nextEmotion: EmotionFilter) {
    const nextStories = filterStories(stories, nextRegion, nextEmotion);
    setRegion(nextRegion);
    setEmotion(nextEmotion);
    setSpinning(false);
    setIndex(
      nextStories.length > 0 ? randomIndex(nextStories.length) : 0,
    );
  }

  function clearFilters() {
    applyFilters("all", "all");
  }

  const story =
    filteredStories.length > 0
      ? filteredStories[index % filteredStories.length]
      : null;
  const hasFilters = region !== "all" || emotion !== "all";
  const regionLabel = region !== "all" ? region : null;
  const emotionLabel =
    emotion !== "all"
      ? (EMOTIONS.find((item) => item.value === emotion)?.label ?? null)
      : null;
  const place = story ? placeLabel(story.city, story.province) : "";
  const placeHref = story
    ? storyPlaceHref(story.city, story.province)
    : null;

  return (
    <div className="relative flex min-h-[calc(100dvh-66px-env(safe-area-inset-bottom,0px))] flex-col overflow-hidden md:min-h-dvh">
      {/* Ambient golden landscape */}
      <div aria-hidden className="sunset-hills absolute inset-0 -z-10" />
      <div aria-hidden className="starfield absolute inset-0 -z-10 opacity-70" />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-56 bg-[radial-gradient(70%_100%_at_50%_100%,rgba(255,198,41,0.28),transparent_70%)]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-[linear-gradient(to_top,rgba(11,11,13,0.9),transparent)]"
      />

      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-6 md:pt-8 md:pb-14">
        <div className="flex items-center justify-between">
          <BackButton fallbackHref="/" />
          <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[11px] font-semibold tracking-wide text-cream/70 uppercase backdrop-blur-md">
            Surprise me
          </span>
          <span className="size-10" aria-hidden />
        </div>

        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
          {/* Glowing dice */}
          <div className="relative grid place-items-center">
            <span
              aria-hidden
              className="absolute size-28 rounded-full bg-gold/20 blur-2xl"
            />
            <span
              aria-hidden
              className="absolute size-20 rounded-full border border-gold/30"
            />
            <span
              aria-hidden
              className="absolute -top-1 -left-8 text-gold/80"
            >
              <Sparkles className="size-4 animate-twinkle" />
            </span>
            <span
              aria-hidden
              className="absolute top-2 -right-9 text-gold/60"
            >
              <Sparkles className="size-3 animate-twinkle [animation-delay:700ms]" />
            </span>
            <div
              className={cn(
                "relative grid size-16 place-items-center rounded-2xl border border-gold/50 bg-[#1b1710]/90 text-gold shadow-[0_0_40px_-6px_rgba(255,198,41,0.55)] backdrop-blur-md",
                spinning ? "animate-spin" : "animate-float",
              )}
            >
              <Dices aria-hidden className="size-8" strokeWidth={1.9} />
            </div>
          </div>

          <h1 className="mt-5 text-[26px] leading-tight font-bold tracking-tight text-cream sm:text-3xl">
            A random kwento
            <br />
            just for you
          </h1>

          {stories.length > 0 ? (
            <div className="mt-5 w-full rounded-2xl border border-white/[0.08] bg-black/35 p-3.5 text-left shadow-[0_16px_40px_-26px_rgba(0,0,0,0.9)] backdrop-blur-md">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block min-w-0">
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-gold/85 uppercase">
                    <Globe aria-hidden className="size-3" />
                    Random from a region
                  </span>
                  <span className="relative mt-1.5 block">
                    <select
                      value={region}
                      onChange={(event) =>
                        applyFilters(
                          event.target.value as RegionFilter,
                          emotion,
                        )
                      }
                      aria-label="Random from a region"
                      className="h-10 w-full appearance-none truncate rounded-xl border border-white/10 bg-[#17171b] pr-8 pl-3 text-xs font-semibold text-cream outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                    >
                      <option value="all" className="bg-[#17171b] text-cream">
                        Any region
                      </option>
                      {REGION_ORDER.map((item) => (
                        <option
                          key={item}
                          value={item}
                          className="bg-[#17171b] text-cream"
                        >
                          {item}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-gold/80"
                    />
                  </span>
                </label>

                <label className="block min-w-0">
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-gold/85 uppercase">
                    <Heart aria-hidden className="size-3" />
                    Random by emotion
                  </span>
                  <span className="relative mt-1.5 block">
                    <select
                      value={emotion}
                      onChange={(event) =>
                        applyFilters(
                          region,
                          event.target.value as EmotionFilter,
                        )
                      }
                      aria-label="Random by emotion"
                      className="h-10 w-full appearance-none truncate rounded-xl border border-white/10 bg-[#17171b] pr-8 pl-3 text-xs font-semibold text-cream outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                    >
                      <option value="all" className="bg-[#17171b] text-cream">
                        Any feeling
                      </option>
                      {EMOTIONS.map((item) => (
                        <option
                          key={item.value}
                          value={item.value}
                          className="bg-[#17171b] text-cream"
                        >
                          {item.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-gold/80"
                    />
                  </span>
                </label>
              </div>

              {hasFilters ? (
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] text-ash">
                  <span className="min-w-0 truncate" aria-live="polite">
                    {[
                      emotionLabel ?? "Any feeling",
                      regionLabel ?? "Any region",
                      `${filteredStories.length} ${
                        filteredStories.length === 1 ? "kwento" : "kwentos"
                      }`,
                    ].join(" · ")}
                  </span>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 px-2 py-1 text-[10px] font-semibold text-gold transition-colors outline-none hover:border-gold/45 hover:bg-gold/10 focus-visible:ring-2 focus-visible:ring-gold/70"
                  >
                    <RotateCcw aria-hidden className="size-3" />
                    Clear
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-center text-[10px] leading-relaxed text-ash/75">
                  Pick a region or feeling to narrow the surprise.
                </p>
              )}
            </div>
          ) : null}

          {story ? (
            <>
              <p className="sr-only" role="status" aria-live="polite">
                {truncate(story.title?.trim() || story.message, 70)}
              </p>
              <article
                key={story.id}
                className="group surface-card animate-pop relative mt-5 w-full rounded-3xl p-5 text-left shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] transition-colors duration-300 hover:border-gold/35 sm:p-6"
              >
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  aria-haspopup="dialog"
                  aria-label={`Open story: ${story.title?.trim() || "A random kwento"}`}
                  className="absolute inset-0 z-10 rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                />

                <div className="flex items-center justify-between gap-3">
                  <EmotionBadge
                    emotion={story.emotion}
                    customEmotion={story.custom_emotion}
                    size="md"
                  />
                  <ArrowUpRight
                    aria-hidden
                    className="size-4 shrink-0 text-gold/70 transition-transform duration-300 group-hover:translate-x-0.5"
                  />
                </div>

                {story.title ? (
                  <p className="mt-4 text-[11px] font-semibold tracking-[0.14em] text-gold/80 uppercase">
                    {story.title}
                  </p>
                ) : null}

                <blockquote
                  className={cn(
                    "font-display leading-[1.35] font-medium text-cream",
                    story.message.length > 150
                      ? "mt-2 text-[19px] sm:text-xl"
                      : "mt-2 text-[24px] sm:text-[27px]",
                  )}
                >
                  &ldquo;{story.message}&rdquo;
                </blockquote>

                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[0.07] pt-4 text-[13px] text-ash">
                  {place ? (
                    placeHref ? (
                      <Link
                        href={placeHref}
                        aria-label={`View kwentos from ${place}`}
                        className="relative z-20 inline-flex min-w-0 items-center gap-1.5 underline-offset-4 transition-colors hover:text-gold hover:underline"
                      >
                        <MapPin aria-hidden className="size-4 shrink-0 text-gold" />
                        <span className="truncate">{place}</span>
                      </Link>
                    ) : (
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <MapPin aria-hidden className="size-4 shrink-0 text-gold" />
                        <span className="truncate">{place}</span>
                      </span>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin aria-hidden className="size-4 text-gold" />
                      Somewhere in the Philippines
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays aria-hidden className="size-4 text-gold" />
                    {formatStoryDateTime(story.approved_at ?? story.created_at)}
                  </span>
                </div>
              </article>

              <div className="mt-6 flex w-full max-w-xs flex-col items-center gap-2.5">
                <button
                  type="button"
                  onClick={pickAnother}
                  disabled={filteredStories.length === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 py-3.5 text-[15px] font-bold text-ink shadow-[0_12px_32px_-8px_rgba(255,198,41,0.75)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b0d] active:scale-[0.98] disabled:opacity-60"
                >
                  <RefreshCw
                    aria-hidden
                    className={cn("size-4", spinning && "animate-spin")}
                    strokeWidth={2.6}
                  />
                  Another One
                </button>

                <div className="grid w-full grid-cols-2 gap-2">
                  <SaveStoryButton
                    story={story}
                    variant="pill"
                    className="!px-3 !py-3 !text-xs"
                  />
                  <ShareStoryButton
                    storyId={story.id}
                    title={story.title?.trim() || undefined}
                    excerpt={truncate(story.message, 120)}
                    className="!px-3 !py-3 !text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                  <CopyLinkButton
                    storyId={story.id}
                    className="!px-0 !py-0 text-xs font-semibold text-gold/85 hover:text-gold"
                  />
                  <Link
                    href={`/story/${story.id}`}
                    className="text-xs font-semibold text-gold/85 underline-offset-4 transition-colors hover:text-gold hover:underline"
                  >
                    Open full page
                  </Link>
                  <PostcardLink
                    storyId={story.id}
                    className="!px-0 !py-0 text-xs font-semibold text-gold/85 hover:text-gold"
                  />
                </div>
              </div>
            </>
          ) : stories.length > 0 ? (
            <div className="surface-card animate-rise mt-6 w-full rounded-3xl p-6">
              <div className="mx-auto grid size-14 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
                <Dices aria-hidden className="size-6" />
              </div>
              <p className="mt-4 font-display text-xl leading-snug text-cream">
                No {emotionLabel ? `${emotionLabel} ` : ""}kwentos
                {regionLabel ? ` from ${regionLabel}` : ""} yet.
              </p>
              <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ash">
                Try another region or feeling — or share the first kwento from
                where you are.
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-gold px-5 py-3 text-sm font-bold text-ink transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98]"
                >
                  <RotateCcw aria-hidden className="size-4" />
                  Clear filters
                </button>
                <Link
                  href="/share"
                  className="rounded-full border border-white/15 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
                >
                  Share a kwento
                </Link>
              </div>
            </div>
          ) : (
            <div className="surface-card mt-7 w-full rounded-3xl p-6">
              <p className="font-display text-xl leading-snug text-cream">
                We&apos;re still collecting stories. Come back soon.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ash">
                Once someone shares a kwento, one of them will surprise you
                right here.
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <Link
                  href="/share"
                  className="rounded-full bg-gold px-5 py-3 text-sm font-bold text-ink transition-all hover:brightness-105"
                >
                  Share the first kwento
                </Link>
                <Link
                  href="/explore"
                  className="rounded-full border border-white/15 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
                >
                  Explore stories
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      <StoryModal
        story={story}
        open={open && story !== null}
        onOpenChange={setOpen}
      />
    </div>
  );
}
