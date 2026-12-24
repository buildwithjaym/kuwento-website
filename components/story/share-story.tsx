"use client";

import { toast } from "sonner";
import { Link2, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ShareStoryProps {
  storyId: string;
  title?: string | null;
  excerpt?: string;
  variant?: "detail" | "icon";
  className?: string;
}

function storyUrl(storyId: string) {
  if (typeof window === "undefined") return `/story/${storyId}`;
  return `${window.location.origin}/story/${storyId}`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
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
      ? `${title.trim()} · KWENTO`
      : "A kwento from KWENTO";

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
        description: "Share this kwento with anyone.",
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
  className,
}: {
  storyId: string;
  className?: string;
}) {
  async function handleCopy() {
    const ok = await copyText(storyUrl(storyId));
    if (ok) toast.success("Link copied to clipboard");
    else toast.error("Couldn't copy the link.");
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
      <Link2 aria-hidden className="size-3.5" />
      Copy link
    </button>
  );
}
