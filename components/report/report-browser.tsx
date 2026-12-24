"use client";

import { useMemo, useState } from "react";
import { Flag, Search } from "lucide-react";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { ReportDialogButton } from "@/components/story/report-story";
import { StoryArt } from "@/components/story/story-art";
import { placeLabel } from "@/lib/locations";
import { truncate } from "@/lib/format";
import type { Story } from "@/lib/types";

interface ReportBrowserProps {
  stories: Story[];
}

export function ReportBrowser({ stories }: ReportBrowserProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stories;
    return stories.filter((story) =>
      [story.title, story.message, story.city, story.province, story.author_username]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [stories, query]);

  return (
    <div>
      <div className="relative mt-5">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-ash"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for a story to report…"
          aria-label="Search published stories"
          className="h-12 w-full rounded-2xl border border-white/10 bg-white/[0.05] pr-4 pl-11 text-[15px] text-cream placeholder:text-ash/70 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
        />
      </div>

      {stories.length === 0 ? (
        <div className="surface-card mt-5 rounded-3xl px-6 py-10 text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
            <Flag aria-hidden className="size-7" />
          </div>
          <h2 className="mt-4 font-display text-xl text-cream">
            Nothing to report yet.
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ash">
            Once stories are on the map, you&apos;ll be able to find them here. You
            can also report any story directly from its page.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <p className="surface-card mt-5 rounded-2xl px-5 py-8 text-center text-sm text-ash">
          No stories match “{query.trim()}”. Try another word.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {filtered.map((story) => (
            <li
              key={story.id}
              className="surface-card flex items-center gap-3.5 rounded-2xl p-3"
            >
              <StoryArt
                emotion={story.emotion}
                customEmotion={story.custom_emotion}
                seed={story.id}
                className="h-[72px] w-[64px] shrink-0 ring-1 ring-white/10"
              />
              <div className="min-w-0 flex-1">
                <EmotionBadge
                  emotion={story.emotion}
                  customEmotion={story.custom_emotion}
                />
                <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-cream/90">
                  {story.title ? (
                    <span className="font-semibold text-cream">{story.title} — </span>
                  ) : null}
                  {truncate(story.message, 110)}
                </p>
                <p className="mt-1 truncate text-[11px] text-ash">
                  {placeLabel(story.city, story.province) || "Somewhere in the Philippines"}
                </p>
              </div>
              <ReportDialogButton
                storyId={story.id}
                triggerLabel="Report"
                variant="outline"
                className="shrink-0"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
