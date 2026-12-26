"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, EyeOff, MapPin, MessageCircle, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { ReportDialogButton } from "@/components/story/report-story";
import { SaveStoryButton } from "@/components/story/save-story-button";
import {
  CopyLinkButton,
  PostcardLink,
  ShareStoryButton,
} from "@/components/story/share-story";
import { StoryArt } from "@/components/story/story-art";
import { StoryThreadDialog } from "@/components/thread/story-thread-dialog";
import { getEmotionMeta } from "@/lib/emotions";
import { formatStoryDateTime, truncate } from "@/lib/format";
import { placeLabel, storyPlaceHref } from "@/lib/locations";
import { useIsOnline } from "@/lib/pwa";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StoryModalProps {
  story: Story | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Animated story dialog. Clicking a story card or a map preview opens this
 * modal with the full story; the dedicated /story/[id] page stays available
 * for direct links and sharing.
 */
export function StoryModal({
  story,
  open,
  onOpenChange,
}: StoryModalProps) {
  const online = useIsOnline();
  const [threadOpen, setThreadOpen] = useState(false);
  if (!story) return null;

  const meta = getEmotionMeta(story.emotion, story.custom_emotion);
  const place = placeLabel(story.city, story.province);
  const placeHref = storyPlaceHref(story.city, story.province);
  const date = formatStoryDateTime(story.approved_at ?? story.created_at);
  const title = story.title?.trim() ?? "";
  const hasTitle = title.length > 0;
  const isShortQuote = !hasTitle && story.message.length <= 160;
  const shareTitle = hasTitle ? title : truncate(story.message, 60);

  return (
    <>
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setThreadOpen(false);
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={cn(
          "story-modal flex max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-3xl border border-white/10 bg-[#121214] p-0 text-cream ring-0 outline-none",
          "duration-300 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-[0.97] data-open:slide-in-from-bottom-4",
          "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-[0.97] data-closed:slide-out-to-bottom-4",
          "sm:max-w-xl",
          "max-sm:top-auto max-sm:bottom-3 max-sm:max-h-[88dvh] max-sm:translate-y-0",
        )}
      >
        {/* Hero artwork */}
        <div className="relative shrink-0">
          <StoryArt
            emotion={story.emotion}
            customEmotion={story.custom_emotion}
            seed={story.id}
            variant="hero"
            className="h-36 w-full rounded-none sm:h-44"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#121214] via-[#121214]/55 to-transparent"
          />
          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
            <EmotionBadge
              emotion={story.emotion}
              customEmotion={story.custom_emotion}
              size="md"
              variant="onArt"
            />
            <DialogClose
              aria-label="Close story"
              className="glass-dark grid size-10 shrink-0 place-items-center rounded-full text-cream/90 transition-all outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
            >
              <X aria-hidden className="size-[18px]" />
            </DialogClose>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="story-modal-body min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5 outline-none sm:px-6 sm:pt-2 sm:pb-6">
          <DialogTitle
            className={cn(
              "font-display font-medium tracking-tight text-cream",
              hasTitle
                ? "text-[23px] leading-[1.18] sm:text-[28px]"
                : "sr-only",
            )}
          >
            {hasTitle ? title : "A story"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {meta.label} story from {place || "the Philippines"}. Open this story
            to read it in full.
          </DialogDescription>

          {hasTitle ? (
            <p className="mt-3 text-[15px] leading-[1.85] whitespace-pre-wrap text-cream/90 sm:text-[16px]">
              {story.message}
            </p>
          ) : isShortQuote ? (
            <blockquote className="font-display text-[24px] leading-[1.32] font-medium tracking-tight text-cream sm:text-[28px]">
              &ldquo;{story.message}&rdquo;
            </blockquote>
          ) : (
            <p className="font-display text-[19px] leading-[1.6] font-medium whitespace-pre-wrap text-cream sm:text-[21px] sm:leading-[1.65]">
              {story.message}
            </p>
          )}

          {/* Meta */}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-white/[0.07] py-3.5 text-[12.5px] text-cream/80">
            {place && placeHref ? (
              <Link
                href={placeHref}
                onClick={() => onOpenChange(false)}
                className="inline-flex items-center gap-1.5 underline-offset-4 transition-colors hover:text-gold hover:underline"
              >
                <MapPin aria-hidden className="size-3.5 text-gold" />
                {place}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden className="size-3.5 text-gold" />
                {place || "Somewhere in the Philippines"}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays aria-hidden className="size-3.5 text-gold" />
              {date}
            </span>
            {story.author_username ? (
              <Link
                href={`/${story.author_username}`}
                onClick={() => onOpenChange(false)}
                className="inline-flex items-center gap-1 font-semibold text-gold/90 underline-offset-4 transition-colors hover:text-gold hover:underline"
              >
                @{story.author_username}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-ash">
                <EyeOff aria-hidden className="size-3.5" />
                Anonymous
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="mt-4 space-y-3">
            <ShareStoryButton
              storyId={story.id}
              title={shareTitle}
              excerpt={truncate(story.message, 120)}
            />
            <SaveStoryButton story={story} variant="pill" />
            <button
              type="button"
              onClick={() => setThreadOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-gold/30 bg-gold/[0.08] px-5 py-3 text-sm font-semibold text-gold transition-all outline-none hover:border-gold/60 hover:bg-gold/[0.14] focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
            >
              <MessageCircle aria-hidden className="size-4" strokeWidth={2.2} />
              Messages on this story
            </button>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-0.5">
                <CopyLinkButton storyId={story.id} />
                <PostcardLink storyId={story.id} />
                <ReportDialogButton storyId={story.id} />
              </div>
              {online ? (
                <Link
                  href={`/story/${story.id}`}
                  onClick={() => onOpenChange(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/[0.08] px-3.5 py-2 text-xs font-bold text-gold transition-all outline-none hover:border-gold/60 hover:bg-gold/15 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98]"
                >
                  Open full page
                  <ArrowUpRight aria-hidden className="size-3.5" />
                </Link>
              ) : (
                <a
                  href={`/story/${story.id}`}
                  onClick={() => onOpenChange(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/[0.08] px-3.5 py-2 text-xs font-bold text-gold transition-all outline-none hover:border-gold/60 hover:bg-gold/15 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98]"
                >
                  Open full page
                  <ArrowUpRight aria-hidden className="size-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <StoryThreadDialog
      story={story}
      open={threadOpen}
      onOpenChange={setThreadOpen}
    />
    </>
  );
}
