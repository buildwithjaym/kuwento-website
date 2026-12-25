"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { StoryArt } from "@/components/story/story-art";
import { StoryModal } from "@/components/story/story-modal";
import { TimeAgo } from "@/components/story/time-ago";
import { placeLabel, storyPlaceHref } from "@/lib/locations";
import { truncate } from "@/lib/format";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StoryCardProps {
  story: Story;
  className?: string;
  style?: React.CSSProperties;
  /** Show the author handle (used on profile pages). */
  showAuthor?: boolean;
}

/**
 * Story preview card. Clicking (or pressing Enter on) the card opens an
 * animated modal with the full kwento — no page navigation required.
 */
export function StoryCard({ story, className, style, showAuthor }: StoryCardProps) {
  const [open, setOpen] = useState(false);
  const place = placeLabel(story.city, story.province);
  const placeHref = storyPlaceHref(story.city, story.province);
  const hasTitle = Boolean(story.title?.trim());

  return (
    <>
      <article
        style={style}
        className={cn(
          "group animate-rise surface-card relative rounded-2xl p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/35 hover:bg-[#1e1e22] hover:shadow-[0_20px_45px_-28px_rgba(0,0,0,0.95)]",
          className,
        )}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={`Read story: ${story.title?.trim() || truncate(story.message, 60)}`}
          className="absolute inset-0 z-10 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
        />

        <div className="flex gap-3.5">
          <StoryArt
            emotion={story.emotion}
            customEmotion={story.custom_emotion}
            seed={story.id}
            className="h-[102px] w-[86px] shrink-0 ring-1 ring-white/10 transition-transform duration-500 group-hover:scale-[1.04] sm:h-[110px] sm:w-[94px]"
          />
          <div className="flex min-w-0 flex-1 flex-col py-0.5">
            <div className="flex flex-wrap items-center gap-1.5 pr-5">
              <EmotionBadge
                emotion={story.emotion}
                customEmotion={story.custom_emotion}
              />
            </div>

            {hasTitle ? (
              <>
                <h3 className="mt-2 line-clamp-1 pr-4 font-display text-[17px] leading-snug font-medium text-cream transition-colors duration-300 group-hover:text-gold">
                  {story.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ash">
                  {truncate(story.message, 120)}
                </p>
              </>
            ) : (
              <p className="mt-2 line-clamp-3 pr-2 font-display text-[17px] leading-snug font-medium text-cream transition-colors duration-300 group-hover:text-cream/95">
                {truncate(story.message, 140)}
              </p>
            )}

            <div className="mt-auto flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pt-2.5 text-[11px] text-ash">
              {place ? (
                <>
                  {placeHref ? (
                    <Link
                      href={placeHref}
                      aria-label={`View kwentos from ${place}`}
                      className="relative z-20 -my-1 inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full py-1 pr-1 text-ash underline-offset-4 transition-colors hover:text-gold hover:underline focus-visible:ring-2 focus-visible:ring-gold/70"
                    >
                      <MapPin aria-hidden className="size-3.5 shrink-0 text-gold" />
                      <span className="truncate">{place}</span>
                    </Link>
                  ) : (
                    <>
                      <MapPin aria-hidden className="size-3.5 shrink-0 text-gold" />
                      <span className="truncate">{place}</span>
                    </>
                  )}
                  <span className="text-white/25">·</span>
                </>
              ) : null}
              <TimeAgo iso={story.approved_at ?? story.created_at} withTime />
              {showAuthor && story.author_username ? (
                <>
                  <span className="text-white/25">·</span>
                  <span className="text-gold/90">@{story.author_username}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <span
          aria-hidden
          className="absolute top-3.5 right-3.5 grid size-6 place-items-center rounded-full border border-gold/30 bg-gold/10 text-gold opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 group-focus-within:opacity-100"
        >
          <ArrowUpRight className="size-3.5" strokeWidth={2.4} />
        </span>
      </article>

      <StoryModal story={story} open={open} onOpenChange={setOpen} />
    </>
  );
}
