"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, ImageIcon, Link2, Share2 } from "lucide-react";
import { absoluteUrl, copyText } from "@/lib/clipboard";
import { cn } from "@/lib/utils";

interface ShareStoryProps {
  storyId: string;
  title?: string | null;
  excerpt?: string;
  variant?: "detail" | "icon" | "primary" | "inline";
  className?: string;
}

function storyUrl(storyId: string) {
  return absoluteUrl(`/story/${storyId}`);
}

export function ShareStoryButton({
  storyId,
  title,
  excerpt,
  variant = "detail",
  className,
}: ShareStoryProps) {
  async function handleShare() {
    const url = storyUrl(storyId);
    const shareTitle = title?.trim()
      ? `${title.trim()} · LetItOut`
      : "A story from LetItOut";

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: shareTitle,
          text: excerpt ?? "Every place has a story.",
          url,
        });
        return;
      } catch (error) {
        if ((error as DOMException)?.name === "AbortError") return;
      }
    }

    const ok = await copyText(url);
    if (ok) {
      toast.success("Link copied to clipboard", {
        description: "Share this story with anyone.",
      });
    } else {
      toast.error("Couldn't copy the link. Please copy it from the address bar.");
    }
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleShare}
        aria-label="Share this story"
        className={cn(
          "grid size-10 place-items-center rounded-full text-cream/90 transition-colors outline-none hover:bg-white/[0.06] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95",
          className,
        )}
      >
        <Share2 aria-hidden className="size-5" />
      </button>
    );
  }

  if (variant === "primary") {
    return (
      <button
        type="button"
        onClick={handleShare}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-5 py-3.5 text-sm font-bold text-ink shadow-[0_14px_36px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b0d] active:scale-[0.99]",
          className,
        )}
      >
        <Share2 aria-hidden className="size-4" strokeWidth={2.4} />
        Share
      </button>
    );
  }

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={handleShare}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-ash transition-colors outline-none hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70",
          className,
        )}
      >
        <Share2 aria-hidden className="size-3.5" />
        Share
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className={cn(
        "flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-5 py-3.5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]",
        className,
      )}
    >
      <Share2 aria-hidden className="size-4" />
      Share this story
    </button>
  );
}

export function CopyLinkButton({
  storyId,
  variant = "inline",
  className,
}: {
  storyId: string;
  variant?: "inline" | "pill";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current != null) {
        window.clearTimeout(resetTimer.current);
      }
    };
  }, []);

  async function handleCopy() {
    const ok = await copyText(storyUrl(storyId));
    if (ok) {
      toast.success("Link copied to clipboard");
      setCopied(true);
      if (resetTimer.current != null) {
        window.clearTimeout(resetTimer.current);
      }
      resetTimer.current = window.setTimeout(() => setCopied(false), 1800);
    } else {
      toast.error("Couldn't copy the link.");
    }
  }

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleCopy}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-4 py-3.5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]",
          className,
        )}
      >
        {copied ? (
          <Check aria-hidden className="size-4 text-gold" strokeWidth={2.4} />
        ) : (
          <Link2 aria-hidden className="size-4" />
        )}
        {copied ? "Link copied" : "Copy link"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-ash transition-colors outline-none hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70",
        className,
      )}
    >
      {copied ? (
        <Check aria-hidden className="size-3.5 text-gold" />
      ) : (
        <Link2 aria-hidden className="size-3.5" />
      )}
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}

/** Plain anchor: image route handlers shouldn't be navigated with next/link. */
export function PostcardLink({
  storyId,
  className,
}: {
  storyId: string;
  className?: string;
}) {
  return (
    <a
      href={`/story/${storyId}/postcard`}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-ash transition-colors outline-none hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70",
        className,
      )}
    >
      <ImageIcon aria-hidden className="size-3.5" />
      Postcard
    </a>
  );
}
