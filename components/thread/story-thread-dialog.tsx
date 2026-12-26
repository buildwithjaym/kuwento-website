"use client";

import { MessageCircle, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { StoryThread } from "@/components/thread/story-thread";
import { truncate } from "@/lib/format";
import type { Story } from "@/lib/types";

interface StoryThreadDialogProps {
  story: Story | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Public message thread for a story, opened from a map pin or the story
 * modal. Anyone can read the conversation; signed-in readers can post with
 * their username or anonymously.
 */
export function StoryThreadDialog({
  story,
  open,
  onOpenChange,
}: StoryThreadDialogProps) {
  if (!story) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-lg gap-0 overflow-y-auto overscroll-contain rounded-3xl border border-white/10 bg-[#121214] p-5 text-cream ring-0 outline-none sm:max-w-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] text-gold/90 uppercase">
              <MessageCircle aria-hidden className="size-3" />
              Story thread
            </p>
            <DialogTitle className="mt-1.5 font-display text-[24px] leading-tight font-medium tracking-tight text-cream sm:text-[27px]">
              Messages
            </DialogTitle>
            <DialogDescription className="mt-1.5 text-[13px] leading-relaxed text-ash">
              Public for everyone to read — post with your username or
              anonymously.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close messages"
            className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-ash transition-colors outline-none hover:bg-white/[0.06] hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
          >
            <X aria-hidden className="size-4" strokeWidth={2.4} />
          </DialogClose>
        </div>

        {/* Story context */}
        <div className="mt-4 rounded-2xl border border-white/[0.07] bg-[#17171a] px-3.5 py-3">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-ash/80 uppercase">
            On this story
          </p>
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-cream/90">
            {story.title?.trim() ? (
              <span className="font-semibold text-cream">
                {story.title.trim()}
                <span className="text-ash"> · </span>
              </span>
            ) : null}
            {truncate(story.message, 120)}
          </p>
        </div>

        <div className="mt-4">
          <StoryThread
            key={story.id}
            storyId={story.id}
            framed={false}
            compact
            showHeader={false}
            loginNext={`/story/${story.id}`}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
