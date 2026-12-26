"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { MessageDialog } from "@/components/messages/message-dialog";
import type { Story } from "@/lib/types";
import { useViewer } from "@/lib/use-viewer";
import { cn } from "@/lib/utils";

interface StoryMessageButtonProps {
  story: Story;
  /** Optional override; when omitted the signed-in viewer is resolved client-side. */
  viewerUsername?: string | null;
  variant?: "pill" | "icon";
  className?: string;
}

/**
 * "Message @author" action for a story page. Opens the private composer and
 * renders nothing for anonymous stories or the author's own story.
 */
export function StoryMessageButton({
  story,
  viewerUsername: providedViewer,
  variant = "pill",
  className,
}: StoryMessageButtonProps) {
  const viewer = useViewer();
  const [open, setOpen] = useState(false);
  const viewerUsername =
    providedViewer !== undefined ? providedViewer : viewer.username;
  const viewerReady = providedViewer !== undefined ? true : viewer.ready;
  const author = story.author_username?.trim();
  if (!author) return null;
  if (viewerUsername && viewerUsername === author) return null;

  if (variant === "icon") {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Message @${author}`}
          title={`Message @${author}`}
          className={cn(
            "grid size-10 place-items-center rounded-full border border-gold/30 bg-gold/[0.08] text-gold transition-all outline-none hover:border-gold/60 hover:bg-gold/[0.14] focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95",
            className,
          )}
        >
          <MessageCircle aria-hidden className="size-[18px]" />
        </button>
        <MessageDialog
          story={story}
          open={open}
          onOpenChange={setOpen}
          viewerUsername={viewerUsername}
          viewerReady={viewerReady}
        />
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-full border border-gold/30 bg-gold/[0.08] px-5 py-3 text-sm font-semibold text-gold transition-all outline-none hover:border-gold/60 hover:bg-gold/[0.14] focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]",
          className,
        )}
      >
        <MessageCircle aria-hidden className="size-4" strokeWidth={2.2} />
        Message @{author} privately
      </button>
      <MessageDialog
        story={story}
        open={open}
        onOpenChange={setOpen}
        viewerUsername={viewerUsername}
        viewerReady={viewerReady}
      />
    </>
  );
}
