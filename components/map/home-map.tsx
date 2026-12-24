"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MapPin, SlidersHorizontal, Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import {
  MapEmptyHint,
  MapStoryPanel,
  PhilippinesMap,
} from "@/components/map/philippines-map";
import { EmotionIcon } from "@/components/story/emotion-icon";
import { StoryModal } from "@/components/story/story-modal";
import { EMOTIONS } from "@/lib/emotions";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

interface HomeMapProps {
  stories: Story[];
}

export function HomeMap({ stories }: HomeMapProps) {
  const [emotion, setEmotion] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalStory, setModalStory] = useState<Story | null>(null);

  const filtered = useMemo(
    () =>
      emotion === "all"
        ? stories
        : stories.filter((story) => story.emotion === emotion),
    [stories, emotion],
  );

  const selectedStory = useMemo(
    () => filtered.find((story) => story.id === selectedId) ?? null,
    [filtered, selectedId],
  );

  const pinnedCount = filtered.filter(
    (story) => story.latitude != null && story.longitude != null,
  ).length;
  const activeEmotionLabel =
    emotion === "all"
      ? null
      : (EMOTIONS.find((item) => item.value === emotion)?.label ?? null);

  // Explain *why* the map is quiet — no stories at all, a filter with no
  // matches, or stories that were shared without a place.
  let hintTitle = "No stories here yet. Maybe yours will be the first.";
  let hintDescription: string | undefined;
  let hintActionHref: string | undefined;
  let hintActionLabel: string | undefined;
  if (stories.length > 0) {
    if (filtered.length === 0) {
      hintTitle = `No ${activeEmotionLabel ?? "matching"} kwentos yet.`;
      hintDescription =
        "Try another feeling, or share the first one from where you are.";
    } else {
      hintTitle = "No pinned kwentos in this view yet.";
      hintDescription =
        "Stories shared without a place still live in Explore and on the storyteller's page.";
      hintActionHref = "/explore";
      hintActionLabel = "Open Explore";
    }
  }

  return (
    <section className="relative h-[calc(100dvh-66px-env(safe-area-inset-bottom,0px))] w-full overflow-hidden bg-ink md:h-dvh">
      <PhilippinesMap
        stories={stories}
        emotion={emotion}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />

      {/* top fade for readability */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-40 bg-gradient-to-b from-black/75 via-black/25 to-transparent" />

      {/* Header overlay: logo upper-left, menu upper-right */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 px-4 pt-[max(14px,env(safe-area-inset-top))] sm:px-6 md:px-8 md:pt-6">
        <div className="glass-dark pointer-events-auto rounded-2xl px-3.5 py-2 md:px-4 md:py-2.5">
          <Logo size="sm" href="/" />
        </div>
        <Link
          href="/more"
          aria-label="Open menu and settings"
          className="glass-dark pointer-events-auto grid size-11 shrink-0 place-items-center rounded-full text-cream/90 transition-all outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
        >
          <SlidersHorizontal aria-hidden className="size-[19px]" />
        </Link>
      </header>

      {/* Emotion filter chips */}
      <div
        className="no-scrollbar absolute inset-x-0 top-[72px] z-20 flex gap-2 overflow-x-auto px-4 pb-1 sm:px-6 md:top-[90px] md:px-8"
        role="group"
        aria-label="Filter stories by emotion"
      >
        <button
          type="button"
          onClick={() => setEmotion("all")}
          aria-pressed={emotion === "all"}
          className={cn(
            "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95",
            emotion === "all"
              ? "border-gold bg-gold text-ink shadow-[0_6px_20px_-6px_rgba(255,198,41,0.7)]"
              : "glass-dark text-cream/85 hover:border-gold/40 hover:text-gold",
          )}
        >
          All
        </button>
        {EMOTIONS.map((item) => {
          const active = emotion === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => setEmotion(active ? "all" : item.value)}
              aria-pressed={active}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95",
                active
                  ? "border-gold bg-gold text-ink shadow-[0_6px_20px_-6px_rgba(255,198,41,0.7)]"
                  : "glass-dark text-cream/85 hover:border-gold/40 hover:text-gold",
              )}
            >
              <EmotionIcon
                emotion={item.value}
                className="size-3.5"
                strokeWidth={2.3}
              />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Bottom panel: welcome / selected story */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-4 md:right-auto md:bottom-7 md:left-8 md:w-[400px] md:p-0">
        {selectedStory ? (
          <MapStoryPanel
            story={selectedStory}
            onClose={() => setSelectedId(null)}
            onOpen={(story) => setModalStory(story)}
          />
        ) : (
          <div className="glass-dark pointer-events-auto animate-rise relative overflow-hidden rounded-2xl p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] md:p-5">
            <span
              aria-hidden
              className="animate-glow pointer-events-none absolute -top-12 -right-10 size-36 rounded-full bg-gold/15 blur-2xl"
            />
            <div className="relative">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-gold/25 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold">
                <MapPin aria-hidden className="size-3.5" />
                {stories.length > 0
                  ? `${stories.length} ${stories.length === 1 ? "kwento" : "kwentos"} from across the Philippines`
                  : "Stories from across the Philippines"}
              </p>
              <h1 className="mt-3 font-display text-[22px] leading-[1.15] font-medium text-cream md:text-[26px]">
                Discover stories from across the Philippines.
              </h1>
              <p className="mt-1.5 hidden text-[13px] leading-relaxed text-ash sm:block">
                Tap a glowing marker to preview a kwento from that place, then open it
                to read the whole story.
              </p>
              <Link
                href="/share"
                className="group mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-5 py-3 text-sm font-bold text-ink shadow-[0_10px_28px_-8px_rgba(255,198,41,0.7)] transition-all duration-200 outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141416] active:scale-[0.98]"
              >
                <Sparkles
                  aria-hidden
                  className="size-4 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110"
                  strokeWidth={2.4}
                />
                Share Your Kwento
              </Link>
            </div>
          </div>
        )}
      </div>

      <MapEmptyHint
        show={pinnedCount === 0 && !selectedStory}
        title={hintTitle}
        description={hintDescription}
        actionHref={hintActionHref}
        actionLabel={hintActionLabel}
      />

      <StoryModal
        story={modalStory}
        open={modalStory !== null}
        onOpenChange={(open) => {
          if (!open) setModalStory(null);
        }}
      />
    </section>
  );
}
