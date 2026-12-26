"use client";

import { toast } from "sonner";
import { Bookmark } from "lucide-react";
import { warmStoryCache } from "@/lib/pwa";
import { toggleSavedStory } from "@/lib/saved-stories";
import { useSavedStories } from "@/lib/use-saved-stories";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SaveStoryButtonProps {
  story: Story;
  variant?: "inline" | "pill";
  className?: string;
}

/**
 * Saves a small story snapshot in this device's storage so it can be read
 * from Saved stories even with weak or no signal. Never sends anything to a
 * server and never shows a public count - it's a private offline bookmark.
 */
export function SaveStoryButton({
  story,
  variant = "inline",
  className,
}: SaveStoryButtonProps) {
  const savedStories = useSavedStories();
  const saved = savedStories.some((entry) => entry.story.id === story.id);

  function handleToggle() {
    const result = toggleSavedStory(story);
    if (result === "error") {
      toast.error("Couldn't save on this device", {
        description: "Storage may be full or blocked in this browser.",
      });
      return;
    }
    if (result === "saved") {
      warmStoryCache(story.id);
      toast.success("Saved for offline reading", {
        description:
          "Open it any time from Saved stories, even without signal.",
      });
      return;
    }
    toast("Removed from Saved");
  }

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={saved}
        aria-label={
          saved ? "Remove from saved stories" : "Save for offline reading"
        }
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-full border px-4 py-3 text-sm font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]",
          saved
            ? "border-gold/40 bg-gold/10 text-gold hover:border-gold/60 hover:bg-gold/15"
            : "border-white/12 bg-white/[0.04] text-cream hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold",
          className,
        )}
      >
        <Bookmark
          aria-hidden
          className={cn("size-4", saved && "fill-gold text-gold")}
        />
        {saved ? "Saved for offline" : "Save for offline"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={saved}
      aria-label={
        saved ? "Remove from saved stories" : "Save for offline reading"
      }
      title={saved ? "Saved on this device - tap to remove" : "Save for offline reading"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
        saved ? "text-gold" : "text-ash hover:text-gold",
        className,
      )}
    >
      <Bookmark
        aria-hidden
        className={cn("size-3.5", saved && "fill-gold text-gold")}
      />
      {saved ? "Saved" : "Save"}
    </button>
  );
}
