"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Bookmark,
  BookOpen,
  MapPin,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { InstallAppCard } from "@/components/pwa/install-app-card";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { StoryModal } from "@/components/story/story-modal";
import {
  CopyLinkButton,
  ShareStoryButton,
} from "@/components/story/share-story";
import { formatStoryDateTime, truncate } from "@/lib/format";
import { placeLabel } from "@/lib/locations";
import { useIsOnline } from "@/lib/pwa";
import {
  clearSavedStories,
  removeSavedStory,
} from "@/lib/saved-stories";
import { useSavedStories } from "@/lib/use-saved-stories";
import { cn } from "@/lib/utils";

/**
 * Device-local reading list. Every entry is a snapshot saved in localStorage,
 * so the list and its stories render with no network at all.
 */
export function SavedStoriesView() {
  const saved = useSavedStories();
  const online = useIsOnline();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const selected =
    saved.find((entry) => entry.story.id === selectedId)?.story ?? null;

  function handleRemove(storyId: string) {
    const ok = removeSavedStory(storyId);
    if (!ok) {
      toast.error("Couldn't remove that kwento", {
        description: "Storage may be blocked in this browser.",
      });
      return;
    }
    toast("Removed from Saved");
  }

  function handleClearAll() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    const ok = clearSavedStories();
    setConfirmClear(false);
    if (!ok) {
      toast.error("Couldn't clear saved kwentos", {
        description: "Storage may be blocked in this browser.",
      });
      return;
    }
    setSelectedId(null);
    toast("Saved kwentos cleared", {
      description: "New saves will appear here again.",
    });
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/more" />
        <h1 className="text-[15px] font-semibold tracking-tight text-cream">
          Saved kwentos
        </h1>
        <span className="grid size-10 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
          <Bookmark aria-hidden className="size-[18px]" />
        </span>
      </div>

      <header className="mt-5">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
          On this device
        </p>
        <h2 className="mt-1.5 font-display text-[30px] leading-[1.1] font-medium tracking-tight text-cream sm:text-4xl">
          Stories for no-signal moments.
        </h2>
        <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-ash">
          Saved privately in this browser - no account needed. Tap a kwento to
          read it here, even when the signal drops.
        </p>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-xs text-ash">
        {online ? (
          <span className="inline-flex items-center gap-1.5">
            <Wifi aria-hidden className="size-3.5 text-gold" />
            <span>
              <strong className="font-semibold text-cream">Available offline</strong>{" "}
              - saved on this device
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-gold">
            <WifiOff aria-hidden className="size-3.5" />
            <span className="font-semibold">
              Offline - reading from this device
            </span>
          </span>
        )}
        <span className="ml-auto inline-flex items-center gap-1.5">
          <Bookmark aria-hidden className="size-3.5 text-gold" />
          {saved.length} {saved.length === 1 ? "kwento" : "kwentos"}
        </span>
      </div>

      <InstallAppCard compact className="mt-3" />

      {saved.length > 0 ? (
        <div className="mt-3 flex items-center justify-end">
          {confirmClear ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ash">Remove all saved kwentos?</span>
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-full bg-red-400/15 px-3 py-1.5 font-semibold text-red-200 transition-colors outline-none hover:bg-red-400/25 focus-visible:ring-2 focus-visible:ring-red-300/70"
              >
                Yes, clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-full border border-white/12 px-3 py-1.5 font-semibold text-cream transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-ash transition-colors outline-none hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              <Trash2 aria-hidden className="size-3.5" />
              Clear all
            </button>
          )}
        </div>
      ) : null}

      <section className="mt-4" aria-label="Saved story list">
        {saved.length === 0 ? (
          <div className="surface-card animate-rise rounded-3xl p-6 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
              <Bookmark aria-hidden className="size-6" />
            </span>
            <p className="mt-4 font-display text-2xl leading-snug font-medium text-cream">
              No saved kwentos yet.
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ash">
              Tap <strong className="font-semibold text-cream">Save</strong> on
              any story - from Explore, Random, or a story page - and it will
              wait for you here, even offline.
            </p>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link
                href="/explore"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gold px-5 py-3 text-sm font-bold text-ink transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141416] active:scale-[0.98]"
              >
                <BookOpen aria-hidden className="size-4" />
                Explore kwentos
              </Link>
              <Link
                href="/random"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-cream transition-colors outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98]"
              >
                Surprise me
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {saved.map(({ story, savedAt }, index) => {
              const place = placeLabel(story.city, story.province);
              const savedDate = formatStoryDateTime(
                new Date(savedAt).toISOString(),
              );
              return (
                <article
                  key={story.id}
                  style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
                  className="surface-card animate-rise rounded-3xl p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <EmotionBadge
                      emotion={story.emotion}
                      customEmotion={story.custom_emotion}
                      size="md"
                    />
                    <span className="shrink-0 text-[11px] text-ash/75">
                      Saved {savedDate}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedId(story.id)}
                    aria-label={`Read saved kwento: ${
                      story.title?.trim() || truncate(story.message, 60)
                    }`}
                    className="group mt-3 block w-full cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#1b1b1e]"
                  >
                    {story.title?.trim() ? (
                      <h3 className="font-display text-[21px] leading-snug font-medium tracking-tight text-cream transition-colors group-hover:text-gold">
                        {story.title}
                      </h3>
                    ) : null}
                    <p
                      className={cn(
                        "line-clamp-4 whitespace-pre-wrap text-cream/90 transition-colors group-hover:text-cream",
                        story.title?.trim()
                          ? "mt-1.5 text-sm leading-relaxed"
                          : "font-display text-[19px] leading-[1.5] font-medium text-cream",
                      )}
                    >
                      {story.message}
                    </p>
                    <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-gold/85 transition-colors group-hover:text-gold">
                      <BookOpen aria-hidden className="size-3.5" />
                      Read here
                    </span>
                  </button>

                  <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2 border-t border-white/[0.07] pt-3 text-xs">
                    {place ? (
                      <span className="mr-auto inline-flex min-w-0 items-center gap-1.5 text-ash">
                        <MapPin aria-hidden className="size-3.5 shrink-0 text-gold" />
                        <span className="truncate">{place}</span>
                      </span>
                    ) : (
                      <span className="mr-auto inline-flex items-center gap-1.5 text-ash">
                        <MapPin aria-hidden className="size-3.5 text-gold" />
                        Somewhere in the Philippines
                      </span>
                    )}
                    <ShareStoryButton
                      storyId={story.id}
                      title={story.title?.trim() || truncate(story.message, 60)}
                      excerpt={truncate(story.message, 120)}
                      variant="inline"
                    />
                    <CopyLinkButton storyId={story.id} />
                    <button
                      type="button"
                      onClick={() => handleRemove(story.id)}
                      aria-label={`Remove ${
                        story.title?.trim() || "this kwento"
                      } from saved kwentos`}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-ash transition-colors outline-none hover:text-red-200 focus-visible:ring-2 focus-visible:ring-red-300/70"
                    >
                      <Trash2 aria-hidden className="size-3.5" />
                      Remove
                    </button>
                  </div>
                </article>
              );
            })}

            <div className="mt-1 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link
                href="/explore"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-cream transition-colors outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98]"
              >
                Find more kwentos to save
              </Link>
            </div>
          </div>
        )}
      </section>

      <p className="mt-5 text-center text-[11px] leading-relaxed text-ash/70">
        Saved kwentos live only in this browser&apos;s storage on this device.
        Clearing browsing data removes them.
      </p>

      <StoryModal
        story={selected}
        open={selected !== null}
        onOpenChange={(next) => {
          if (!next) setSelectedId(null);
        }}
      />
    </div>
  );
}
