"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  MapPin,
  MapPinOff,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import {
  MapEmptyHint,
  MapStoryPanel,
  PhilippinesMap,
} from "@/components/map/philippines-map";
import { useUnreadMessages } from "@/components/messages/messages-unread-provider";
import { EmotionIcon } from "@/components/story/emotion-icon";
import { StoryModal } from "@/components/story/story-modal";
import { StoryThreadDialog } from "@/components/thread/story-thread-dialog";
import { EMOTIONS } from "@/lib/emotions";
import {
  findPlaceBySlug,
  placeLabel,
  placeSlug,
  type PhPlace,
} from "@/lib/locations";
import { truncate } from "@/lib/format";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

interface HomeMapProps {
  stories: Story[];
}

function hasValidCoordinates(story: Story) {
  const lat = Number(story.latitude);
  const lng = Number(story.longitude);

  return (
    story.latitude != null &&
    story.longitude != null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 4 &&
    lat <= 22 &&
    lng >= 116 &&
    lng <= 128
  );
}

function emotionKey(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
}

function storyTitle(story: Story) {
  return story.title?.trim() || truncate(story.message, 42);
}

interface MapFocusTarget {
  latitude: number;
  longitude: number;
  zoom?: number;
  key: string;
}

interface MapDeepLink {
  place: PhPlace | null;
  focus: MapFocusTarget | null;
}

/**
 * Parse deep links on the home map: /?place=cebu-city centres a place, and
 * /?lat=&lng=&zoom= centres a newly published story's approximate area.
 */
function parseMapDeepLink(search: string): MapDeepLink {
  if (!search) return { place: null, focus: null };
  const params = new URLSearchParams(search);

  const placeParam = params.get("place");
  if (placeParam) {
    const place = findPlaceBySlug(placeParam);
    if (place) {
      return {
        place,
        focus: {
          latitude: place.lat,
          longitude: place.lng,
          zoom: 9.5,
          key: `place:${place.city}:${place.province}`,
        },
      };
    }
  }

  const latRaw = params.get("lat");
  const lngRaw = params.get("lng");
  if (latRaw === null || lngRaw === null) {
    return { place: null, focus: null };
  }

  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < 4 ||
    lat > 22 ||
    lng < 116 ||
    lng > 128
  ) {
    return { place: null, focus: null };
  }

  const zoomRaw = Number(params.get("zoom"));
  return {
    place: null,
    focus: {
      latitude: lat,
      longitude: lng,
      zoom:
        Number.isFinite(zoomRaw) && zoomRaw >= 4 && zoomRaw <= 18
          ? zoomRaw
          : 11,
      key: `coords:${lat}:${lng}`,
    },
  };
}

function subscribeToLocationSearch(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

function getLocationSearch() {
  return window.location.search;
}

function getServerLocationSearch() {
  return "";
}

/** Gold notification badge with how many stories match a feeling. */
function FilterCount({ count, active }: { count: number; active: boolean }) {
  if (count <= 0) return null;

  return (
    <span
      className={cn(
        "pointer-events-none absolute -top-2 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] leading-none font-extrabold tabular-nums shadow-[0_2px_8px_rgba(0,0,0,0.55)]",
        active
          ? "bg-ink text-gold ring-1 ring-gold/80"
          : "bg-gold text-ink ring-2 ring-[#0d0c0a]"
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

interface ScrollRowProps {
  children: ReactNode;
  className?: string;
  ariaLabel: string;
  /** Fade colour at the scroll edges so the clipped side reads as scrollable. */
  fadeColor?: string;
}

/**
 * Horizontal scroller that works with touch, trackpad, a vertical mouse wheel,
 * and mouse drag. Edge fades only appear on sides that still have content.
 */
function ScrollRow({
  children,
  className,
  ariaLabel,
  fadeColor = "from-[#0c0c0e]",
}: ScrollRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    active: boolean;
    startX: number;
    startLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startLeft: 0, moved: false });
  const [edges, setEdges] = useState({ left: false, right: false });

  const updateEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const maxLeft = Math.max(0, el.scrollWidth - el.clientWidth);
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft < maxLeft - 2;

    setEdges((current) =>
      current.left === left && current.right === right
        ? current
        : { left, right }
    );
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateEdges();

    const observer = new ResizeObserver(updateEdges);
    observer.observe(el);

    el.addEventListener("scroll", updateEdges, { passive: true });

    const onWheel = (event: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;

      event.preventDefault();
      el.scrollLeft += event.deltaY;
    };

    el.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", updateEdges);
      el.removeEventListener("wheel", onWheel);
    };
  }, [updateEdges]);

  // Re-check when the number of chips changes (for example filter switch).
  useEffect(() => {
    updateEdges();
  }, [children, updateEdges]);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;

    const el = event.currentTarget;
    if (el.scrollWidth <= el.clientWidth + 1) return;

    drag.current = {
      active: true,
      startX: event.clientX,
      startLeft: el.scrollLeft,
      moved: false,
    };
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state.active) return;

    const el = event.currentTarget;
    const delta = event.clientX - state.startX;

    if (!state.moved && Math.abs(delta) > 5) {
      state.moved = true;
      el.setPointerCapture(event.pointerId);
    }

    if (state.moved) {
      el.scrollLeft = state.startLeft - delta;
    }
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state.active) return;

    state.active = false;

    if (state.moved && event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function suppressClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!drag.current.moved) return;

    drag.current.moved = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        role="group"
        aria-label={ariaLabel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={suppressClick}
        className={cn(
          "no-scrollbar touch-pan-x overflow-x-auto select-none",
          "[scrollbar-width:none]",
          className
        )}
      >
        {children}
      </div>

      {edges.left ? (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r to-transparent",
            fadeColor
          )}
        />
      ) : null}

      {edges.right ? (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l to-transparent",
            fadeColor
          )}
        />
      ) : null}
    </div>
  );
}

export function HomeMap({ stories }: HomeMapProps) {
  const [emotion, setEmotion] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalStory, setModalStory] = useState<Story | null>(null);
  const [messageStory, setMessageStory] = useState<Story | null>(null);
  const { unreadCount } = useUnreadMessages();
  // Only in memory: a refresh brings the welcome panel back.
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const filterRowRef = useRef<HTMLDivElement>(null);

  // Read deep-link query params via an external store so SSR/hydration keeps
  // the cached home page shell unchanged, then centres the map on mount.
  const locationSearch = useSyncExternalStore(
    subscribeToLocationSearch,
    getLocationSearch,
    getServerLocationSearch,
  );
  const deepLink = useMemo(
    () => parseMapDeepLink(locationSearch),
    [locationSearch],
  );
  const focusedPlace = deepLink.place;
  const mapFocus = deepLink.focus;

  const filtered = useMemo(() => {
    if (emotion === "all") return stories;

    return stories.filter(
      (story) => emotionKey(String(story.emotion)) === emotion
    );
  }, [stories, emotion]);

  const selectedStory = useMemo(
    () =>
      filtered.find((story) => story.id === selectedId) ?? null,
    [filtered, selectedId]
  );

  const unplacedStories = useMemo(
    () => filtered.filter((story) => !hasValidCoordinates(story)),
    [filtered]
  );

  const pinnedCount = filtered.length - unplacedStories.length;

  const emotionCounts = useMemo(() => {
    const counts: Record<string, number> = { all: stories.length };

    for (const story of stories) {
      const key = emotionKey(String(story.emotion));
      counts[key] = (counts[key] ?? 0) + 1;
    }

    return counts;
  }, [stories]);

  const activeEmotionLabel =
    emotion === "all"
      ? null
      : EMOTIONS.find((item) => item.value === emotion)?.label ?? null;

  /* Keep the active filter chip visible in the horizontal strip. */
  useEffect(() => {
    const row = filterRowRef.current;
    const chip = row?.querySelector<HTMLElement>(
      `[data-emotion="${emotion}"]`
    );
    chip?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [emotion]);

  /* Escape closes an open story preview. */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !modalStory) {
        setSelectedId(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalStory]);

  function handleEmotionChange(value: string) {
    setEmotion(value);
    setSelectedId(null);
    setModalStory(null);
    setMessageStory(null);
  }

  /** Right-click on a pin: open its public message thread. */
  function handlePinMessage(storyId: string) {
    const story = stories.find((item) => item.id === storyId);
    if (story) setMessageStory(story);
  }

  let hintTitle = "No stories here yet. Maybe yours will be the first.";
  let hintDescription: string | undefined;

  if (stories.length > 0 && filtered.length === 0) {
    hintTitle = `No ${activeEmotionLabel ?? "matching"} stories yet.`;
    hintDescription =
      "Try another feeling, or share the first one from where you are.";
  }

  const all: number = emotionCounts.all ?? 0;
  const countLabel = `${all} ${all === 1 ? "story" : "stories"}`;
  const filteredUnplacedNote =
    unplacedStories.length === 0
      ? null
      : pinnedCount === 0
        ? `${
            emotion === "all"
              ? "These stories weren't"
              : `${activeEmotionLabel ?? "These"} stories weren't`
          } shared with a place, so they have no map pin. Tap one to read it.`
        : `${unplacedStories.length} ${
            unplacedStories.length === 1
              ? "story wasn't"
              : "stories weren't"
          } shared with a place — tap to read.`;

  return (
    <section className="relative h-[calc(100dvh-66px-env(safe-area-inset-bottom,0px))] w-full overflow-hidden bg-ink md:h-dvh">

      {/* Interactive Philippines map */}
      <PhilippinesMap
        stories={stories}
        emotion={emotion}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onStoryMessage={handlePinMessage}
        focus={mapFocus}
      />

      {/* Ambient sea vignette & warm gold light around the map edges */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(65%_55%_at_58%_50%,rgba(255,198,41,0.06),transparent_70%)] shadow-[inset_0_0_0_1px_rgba(255,198,41,0.12),inset_0_0_100px_-14px_rgba(0,0,0,0.85)]"
      />

      {/* Top readability fade */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-32 bg-gradient-to-b from-black/75 via-black/25 to-transparent" />

      {/* Header: balanced Philippines status pill + quick actions */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] sm:px-6 md:px-8 md:pt-5">
        <div className="glass-dark animate-rise pointer-events-auto inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-cream/90 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.8)]">
          <span className="relative inline-flex size-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-gold" />
          </span>
          {focusedPlace ? (
            <Link
              href={`/place/${placeSlug(focusedPlace)}`}
              title={`View all stories from ${focusedPlace.city}`}
              className="font-semibold tracking-tight text-cream underline-offset-4 transition-colors hover:text-gold hover:underline"
            >
              {focusedPlace.city}
            </Link>
          ) : (
            <span className="font-semibold tracking-tight text-cream">
              Philippines
            </span>
          )}
          <span className="text-white/25">·</span>
          <span className="text-ash tabular-nums">
            {emotion === "all" ? countLabel : `${filtered.length} ${activeEmotionLabel ?? ""}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/share"
            className="pointer-events-auto hidden items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-4 py-2 text-xs font-bold text-ink shadow-[0_8px_22px_-8px_rgba(255,198,41,0.75)] transition-all duration-200 outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95 sm:inline-flex"
          >
            <Sparkles aria-hidden className="size-3.5" strokeWidth={2.4} />
            Let it out
          </Link>
          <Link
            href="/more"
            aria-label={
              unreadCount > 0
                ? `Open menu and settings — ${unreadCount} unread ${
                    unreadCount === 1 ? "message" : "messages"
                  }`
                : "Open menu and settings"
            }
            className="glass-dark pointer-events-auto relative grid size-10 shrink-0 place-items-center rounded-full text-cream/90 transition-all duration-200 outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
          >
            <SlidersHorizontal aria-hidden className="size-[18px]" />
            {unreadCount > 0 ? (
              <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[10px] leading-none font-extrabold text-ink shadow-[0_4px_12px_-2px_rgba(255,198,41,0.9)]">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            ) : null}
          </Link>
        </div>
      </header>

      {/* Emotion filters: a horizontal scroll strip with live counts */}
      <div
        ref={filterRowRef}
        className="animate-rise absolute inset-x-0 top-[56px] z-20 sm:px-6 md:top-[64px] md:px-8"
      >
        <ScrollRow
          ariaLabel="Filter stories by emotion"
          className="flex gap-2 px-4 pt-2.5 pb-2.5 sm:px-0"
          fadeColor="from-[#0a0a0c]"
        >
          <button
            type="button"
            data-emotion="all"
            onClick={() => handleEmotionChange("all")}
            aria-pressed={emotion === "all"}
            aria-label={`All, ${countLabel}`}
            className={cn(
              "relative shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95",
              emotion === "all"
                ? "border-gold bg-gold text-ink shadow-[0_6px_20px_-6px_rgba(255,198,41,0.7)]"
                : "glass-dark text-cream/85 hover:border-gold/40 hover:text-gold"
            )}
          >
            All
            <FilterCount count={emotionCounts.all ?? 0} active={emotion === "all"} />
          </button>

          {EMOTIONS.map((item) => {
            const active = emotion === item.value;
            const count = emotionCounts[item.value] ?? 0;

            return (
              <button
                key={item.value}
                type="button"
                data-emotion={item.value}
                onClick={() =>
                  handleEmotionChange(active ? "all" : item.value)
                }
                aria-pressed={active}
                aria-label={`${item.label}, ${count} ${
                  count === 1 ? "story" : "stories"
                }`}
                className={cn(
                  "relative flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95",
                  active
                    ? "border-gold bg-gold text-ink shadow-[0_6px_20px_-6px_rgba(255,198,41,0.7)]"
                    : count === 0
                      ? "glass-dark text-cream/50 hover:border-gold/30 hover:text-cream/75"
                      : "glass-dark text-cream/85 hover:border-gold/40 hover:text-gold"
                )}
              >
                <EmotionIcon
                  emotion={item.value}
                  className="size-3.5"
                  strokeWidth={2.3}
                />
                {item.label}
                <FilterCount count={count} active={active} />
              </button>
            );
          })}
        </ScrollRow>
      </div>

      {/* Bottom story preview / welcome panel */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3.5 md:right-auto md:bottom-6 md:left-8 md:w-[336px] md:p-0">

        {selectedStory ? (
          <MapStoryPanel
            story={selectedStory}
            onClose={() => setSelectedId(null)}
            onOpen={setModalStory}
            onMessage={setMessageStory}
          />
        ) : !welcomeDismissed ? (
          <div className="glass-dark pointer-events-auto animate-rise relative overflow-hidden rounded-2xl p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]">

            <span
              aria-hidden
              className="animate-glow pointer-events-none absolute -top-12 -right-10 size-36 rounded-full bg-gold/15 blur-2xl"
            />

            <button
              type="button"
              onClick={() => setWelcomeDismissed(true)}
              aria-label="Close welcome message"
              title="Close"
              className="absolute top-3 right-3 z-10 grid size-8 place-items-center rounded-full text-ash transition-colors outline-none hover:bg-white/[0.06] hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
            >
              <X aria-hidden className="size-4" strokeWidth={2.4} />
            </button>

            <div className="relative">

              <p className="inline-flex items-center gap-1.5 rounded-full border border-gold/25 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold">
                <MapPin aria-hidden className="size-3.5" />

                {emotion === "all"
                  ? stories.length > 0
                    ? `${countLabel} from across the Philippines`
                    : "Stories from across the Philippines"
                  : `${filtered.length} ${
                      activeEmotionLabel ?? ""
                    } ${filtered.length === 1 ? "story" : "stories"}`}
              </p>

              <h1 className="mt-3 font-display text-[22px] leading-[1.15] font-medium text-cream md:text-[26px]">
                Discover stories from across the Philippines.
              </h1>

              {filtered.length > 0 ? (
                <div className="mt-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-ash/80 uppercase">
                      {activeEmotionLabel
                        ? `${activeEmotionLabel} stories`
                        : "Stories on the map"}
                    </p>
                    <p className="shrink-0 text-[10px] text-ash/70">
                      {pinnedCount} pinned
                      {unplacedStories.length > 0
                        ? ` · ${unplacedStories.length} anywhere`
                        : ""}
                    </p>
                  </div>

                  <ScrollRow
                    ariaLabel="Stories matching the current filter"
                    className="-mx-1 mt-1.5 flex gap-1.5 px-1 pb-1"
                    fadeColor="from-[#151416]"
                  >
                    {filtered.map((story) => {
                      const pinned = hasValidCoordinates(story);
                      const active = selectedId === story.id;

                      return (
                        <button
                          key={story.id}
                          type="button"
                          onClick={() => {
                            // Selecting a story flies the map to its pin; the
                            // modal opens with it and closing returns home.
                            setSelectedId(story.id);
                            setModalStory(story);
                          }}
                          title={
                            pinned
                              ? `${storyTitle(story)} · ${placeLabel(story.city, story.province) ?? "Philippines"}`
                              : `${storyTitle(story)} · earlier story without a pin`
                          }
                          className={cn(
                            "inline-flex max-w-[230px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all duration-200 outline-none hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-gold/70 active:translate-y-0 active:scale-[0.97]",
                            active
                              ? "border-gold/70 bg-gold/[0.14] text-gold shadow-[0_8px_20px_-12px_rgba(255,198,41,0.8)]"
                              : "border-white/10 bg-white/[0.04] text-cream/85 hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold"
                          )}
                        >
                          <EmotionIcon
                            emotion={story.emotion}
                            className="size-3.5 shrink-0 text-gold"
                            strokeWidth={2.2}
                          />
                          <span className="truncate">
                            {storyTitle(story)}
                          </span>
                          {pinned ? (
                            <MapPin
                              aria-hidden
                              className="size-3 shrink-0 text-gold/85"
                              strokeWidth={2.4}
                            />
                          ) : (
                            <MapPinOff
                              aria-hidden
                              className="size-3 shrink-0 text-ash/70"
                              strokeWidth={2.2}
                            />
                          )}
                        </button>
                      );
                    })}
                  </ScrollRow>

                  {filteredUnplacedNote ? (
                    <p className="mt-1.5 flex items-start gap-1.5 text-[10px] leading-snug text-ash">
                      <MapPinOff
                        aria-hidden
                        className="mt-px size-3 shrink-0 text-gold/70"
                      />
                      <span>{filteredUnplacedNote}</span>
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[10px] leading-snug text-ash">
                      Gold pins mark stories shared with a place. Tap a pin
                      or a story chip to preview it — then open its public
                      messages to read the thread or reply. On desktop,
                      right-click a pin to jump straight to messages.
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-1.5 text-[12px] leading-relaxed text-ash">
                  No {activeEmotionLabel ?? "matching"} stories yet — try
                  another feeling, or share the first one from where you are.
                </p>
              )}

              <Link
                href="/share"
                className="group mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-5 py-3 text-sm font-bold text-ink shadow-[0_10px_28px_-8px_rgba(255,198,41,0.7)] transition-all duration-200 outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141416] active:scale-[0.98]"
              >
                <Sparkles
                  aria-hidden
                  className="size-4 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110"
                  strokeWidth={2.4}
                />
                Share a story
              </Link>

            </div>
          </div>
        ) : (
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWelcomeDismissed(false)}
              className="glass-dark animate-pop inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-cream/90 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.85)] transition-all duration-200 hover:border-gold/45 hover:text-gold active:scale-95"
            >
              <MapPin aria-hidden className="size-3.5 text-gold" />
              Discover stories
            </button>
          </div>
        )}
      </div>

      {/* Empty map message */}
      <MapEmptyHint
        show={
          !selectedStory &&
          (stories.length === 0 || filtered.length === 0)
        }
        title={hintTitle}
        description={hintDescription}
      />

      {/* Full story modal */}
      <StoryModal
        story={modalStory}
        open={modalStory !== null}
        onOpenChange={(open) => {
          if (!open) {
            setModalStory(null);
            // Closing the story sends the map back to where it was before.
            setSelectedId(null);
          }
        }}
      />

      {/* Public story thread */}
      <StoryThreadDialog
        story={messageStory}
        open={messageStory !== null}
        onOpenChange={(open) => {
          if (!open) setMessageStory(null);
        }}
      />

    </section>
  );
}
