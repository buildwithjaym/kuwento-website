"use client";

import { Reply, X } from "lucide-react";
import type { ThreadMessage } from "@/lib/data/messages";
import {
  replyQuoteAuthorLabel,
  replyTargetAuthorLabel,
  type ThreadReplyTarget,
} from "@/lib/thread-messages";
import { cn } from "@/lib/utils";

/**
 * Safe quoted preview shown inside a reply bubble/row. Clicking it jumps to
 * the parent message when that message is loaded in the list.
 */
export function ReplyQuote({
  message,
  onJump,
  className,
}: {
  message: ThreadMessage;
  onJump?: () => void;
  className?: string;
}) {
  if (!message.reply_to_id) return null;

  const author = replyQuoteAuthorLabel(message);
  const body =
    message.reply_to_body?.trim() || "Original message is no longer available.";

  const content = (
    <>
      <span className="flex items-center gap-1 text-[10px] font-bold tracking-wide text-gold/90">
        <Reply
          aria-hidden
          className="size-3 shrink-0"
          strokeWidth={2.4}
        />
        <span className="truncate">{author}</span>
      </span>
      <span className="mt-0.5 line-clamp-2 block text-left text-[11.5px] leading-snug break-words whitespace-pre-wrap text-cream/70">
        {body}
      </span>
    </>
  );

  const base =
    "mb-1.5 block w-full min-w-[120px] max-w-full rounded-xl border-l-2 border-gold/60 bg-black/20 px-2.5 py-1.5 text-left";

  if (onJump) {
    return (
      <button
        type="button"
        onClick={onJump}
        title="Jump to replied message"
        className={cn(
          base,
          "transition-all duration-200 outline-none hover:border-gold hover:bg-black/35 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]",
          className,
        )}
      >
        {content}
      </button>
    );
  }

  return <div className={cn(base, className)}>{content}</div>;
}

/** Composer banner shown while replying to a specific message. */
export function ReplyTargetBanner({
  target,
  onCancel,
  className,
}: {
  target: ThreadReplyTarget;
  onCancel: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-2 flex items-start gap-2 rounded-2xl border border-gold/25 bg-gold/[0.07] px-3 py-2 animate-reply-in",
        className,
      )}
    >
      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-gold/15 text-gold">
        <Reply aria-hidden className="size-3.5" strokeWidth={2.3} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10.5px] font-bold tracking-wide text-gold/90">
          Replying to {replyTargetAuthorLabel(target)}
        </p>
        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug break-words whitespace-pre-wrap text-cream/75">
          {target.body}
        </p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Cancel reply"
        title="Cancel reply"
        className="grid size-7 shrink-0 place-items-center rounded-full text-ash transition-all outline-none hover:bg-white/[0.08] hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-90"
      >
        <X aria-hidden className="size-3.5" />
      </button>
    </div>
  );
}
