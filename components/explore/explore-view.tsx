"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search, SearchX, Sparkles, X } from "lucide-react";
import { StoryCard } from "@/components/story/story-card";
import { EmotionIcon } from "@/components/story/emotion-icon";
import { EMOTIONS } from "@/lib/emotions";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ExploreViewProps {
  stories: Story[];
  reachable: boolean;
}

export function ExploreView({ stories, reachable }: ExploreViewProps) {
  const [emotion, setEmotion] = useState("all");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stories.filter((story) => {
      const matchesEmotion = emotion === "all" || story.emotion === emotion;
      if (!matchesEmotion) return false;
      if (!q) return true;
      return [story.title, story.message, story.city, story.province, story.author_username]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [stories, emotion, query]);

  function openSearch() {
    setSearchOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 40);
  }

  function clearFilters() {
    setEmotion("all");
    setQuery("");
    setSearchOpen(false);
  }

  const hasFilters = emotion !== "all" || query.trim() !== "";
  const databaseIsEmpty = stories.length === 0;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-[max(20px,env(safe-area-inset-top))] pb-28 sm:px-6 md:px-8 md:pt-10 md:pb-12">
      {/* Header */}
      <header className="animate-rise flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[32px] leading-none font-medium tracking-tight text-cream md:text-4xl">
            Explore
          </h1>
          <p className="mt-2 text-[13px] text-ash">
            Anonymous kwentos from across the Philippines.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (searchOpen ? setSearchOpen(false) : openSearch())}
          aria-label={searchOpen ? "Close search" : "Search stories"}
          aria-expanded={searchOpen}
          className="grid size-11 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-cream/90 transition-all duration-200 outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
        >
          {searchOpen ? (
            <X aria-hidden className="size-5" />
          ) : (
            <Search aria-hidden className="size-5" />
          )}
        </button>
      </header>

      {/* Search field */}
      {searchOpen ? (
        <div className="animate-rise relative mt-4">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-ash"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search stories, places, feelings…"
            aria-label="Search stories"
            className="h-12 w-full rounded-2xl border border-white/10 bg-white/[0.05] pr-4 pl-11 text-[15px] text-cream placeholder:text-ash/70 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
          />
        </div>
      ) : null}

      {/* Emotion chips */}
      <div
        className="no-scrollbar animate-rise -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 md:mx-0 md:flex-wrap md:px-0"
        role="group"
        aria-label="Filter stories by emotion"
      >
        <button
          type="button"
          onClick={() => setEmotion("all")}
          aria-pressed={emotion === "all"}
          className={cn(
            "shrink-0 rounded-full border px-4 py-2 text-[13px] font-semibold transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95",
            emotion === "all"
              ? "border-gold bg-gold text-ink shadow-[0_6px_20px_-8px_rgba(255,198,41,0.8)]"
              : "border-white/10 bg-white/[0.03] text-cream/80 hover:border-gold/35 hover:text-gold",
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
                "flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-[13px] font-semibold whitespace-nowrap transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95",
                active
                  ? "border-gold bg-gold text-ink shadow-[0_6px_20px_-8px_rgba(255,198,41,0.8)]"
                  : "border-white/10 bg-white/[0.03] text-cream/80 hover:border-gold/35 hover:text-gold",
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

      {/* Results */}
      <div className="mt-5 flex items-center justify-between text-xs text-ash">
        <span>
          {filtered.length} {filtered.length === 1 ? "story" : "stories"}
          {emotion !== "all"
            ? ` · ${EMOTIONS.find((e) => e.value === emotion)?.label ?? ""}`
            : ""}
        </span>
        {hasFilters ? (
          <button
            type="button"
            onClick={clearFilters}
            className="font-semibold text-gold/90 transition-colors hover:text-gold"
          >
            Clear filters
          </button>
        ) : null}
      </div>

      {filtered.length > 0 ? (
        <div className="mt-3 flex flex-col gap-3">
          {filtered.map((story, index) => (
            <StoryCard
              key={story.id}
              story={story}
              showAuthor
              style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
            />
          ))}
        </div>
      ) : (
        <div className="animate-rise surface-card mt-5 flex flex-col items-center rounded-3xl px-6 py-12 text-center">
          <div className="grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
            {databaseIsEmpty ? (
              <Sparkles aria-hidden className="size-7" />
            ) : (
              <SearchX aria-hidden className="size-7" />
            )}
          </div>
          <h2 className="mt-4 font-display text-xl text-cream">
            {databaseIsEmpty
              ? "No kwentos here yet."
              : "No stories found."}
          </h2>
          <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ash">
            {databaseIsEmpty
              ? reachable === false
                ? "Stories can't be loaded right now. Please check back in a moment."
                : "Every place has a story — maybe yours will be the first. Share a kwento and it appears here the moment you publish."
              : query.trim()
                ? "Try a different search or another emotion."
                : "Try another emotion — or be the first to share a kwento like this."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
              >
                Clear filters
              </button>
            ) : null}
            <Link
              href="/share"
              className="rounded-full bg-gold px-4 py-2 text-xs font-bold text-ink transition-all hover:brightness-105"
            >
              Share your kwento
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
