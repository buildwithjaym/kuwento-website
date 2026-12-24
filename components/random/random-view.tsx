"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Dices, MapPin, RefreshCw, Sparkles } from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { StoryModal } from "@/components/story/story-modal";
import { formatStoryDateTime } from "@/lib/format";
import { placeLabel } from "@/lib/locations";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

interface RandomViewProps {
  stories: Story[];
}

export function RandomView({ stories }: RandomViewProps) {
  const [index, setIndex] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [open, setOpen] = useState(false);

  // Pick a random story right after mount (scheduled outside the effect body so
  // the first client render still matches the server HTML).
  useEffect(() => {
    if (stories.length <= 1) return;
    const frame = window.requestAnimationFrame(() => {
      setIndex(Math.floor(Math.random() * stories.length));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [stories.length]);

  const pickAnother = useCallback(() => {
    if (stories.length === 0) return;
    setSpinning(true);
    window.setTimeout(() => setSpinning(false), 420);
    if (stories.length === 1) {
      setIndex(0);
      return;
    }
    setIndex((current) => {
      let next = current;
      while (next === current) {
        next = Math.floor(Math.random() * stories.length);
      }
      return next;
    });
  }, [stories.length]);

  const story = stories.length > 0 ? stories[index % stories.length] : null;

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

          {story ? (
            <>
              <article
                key={story.id}
                className="group surface-card animate-pop relative mt-7 w-full rounded-3xl p-5 text-left shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] transition-colors duration-300 hover:border-gold/35 sm:p-6"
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
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin aria-hidden className="size-4 text-gold" />
                    {placeLabel(story.city, story.province) ||
                      "Somewhere in the Philippines"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays aria-hidden className="size-4 text-gold" />
                    {formatStoryDateTime(story.approved_at ?? story.created_at)}
                  </span>
                </div>
              </article>

              <div className="mt-6 flex w-full flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={pickAnother}
                  disabled={stories.length === 0}
                  className="flex w-full max-w-xs items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 py-3.5 text-[15px] font-bold text-ink shadow-[0_12px_32px_-8px_rgba(255,198,41,0.75)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b0d] active:scale-[0.98] disabled:opacity-60"
                >
                  <RefreshCw
                    aria-hidden
                    className={cn("size-4", spinning && "animate-spin")}
                    strokeWidth={2.6}
                  />
                  Another One
                </button>
                <Link
                  href={`/story/${story.id}`}
                  className="text-xs font-semibold text-gold/85 underline-offset-4 transition-colors hover:text-gold hover:underline"
                >
                  Open full page
                </Link>
              </div>
            </>
          ) : (
            <div className="surface-card mt-7 w-full rounded-3xl p-6">
              <p className="font-display text-xl leading-snug text-cream">
                We&apos;re still collecting stories. Come back soon.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ash">
                Once someone shares a kwento, one of them will surprise you right here.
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
