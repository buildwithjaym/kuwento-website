"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  CloudOff,
  Eye,
  EyeOff,
  Loader2,
  LocateFixed,
  Lock,
  MapPin,
  Pencil,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  UserRound,
} from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import {
  PlacePicker,
  type PickedPlace,
} from "@/components/share/place-picker";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { EmotionChipIcon } from "@/components/story/emotion-icon";
import {
  CopyLinkButton,
  PostcardLink,
  ShareStoryButton,
} from "@/components/story/share-story";
import { StoryArt } from "@/components/story/story-art";
import { submitStoryAction } from "@/app/actions/stories";
import {
  clearDraft,
  hasDraftContent,
  readDraft,
  writeDraft,
  type StoryDraft,
} from "@/lib/drafts";
import { EMOTIONS } from "@/lib/emotions";
import { truncate } from "@/lib/format";
import {
  approximateCoords,
  findNearestPlace,
  findPlace,
  isWithinPhilippines,
  manualPlaceCity,
  placeLabel,
  placeSlug,
  searchPlaces,
  type PhPlace,
} from "@/lib/locations";
import {
  findWritingPrompt,
  PROMPT_BATCH_SIZE,
  WRITING_PROMPTS,
  type WritingPrompt,
} from "@/lib/prompts";
import {
  PROFANITY_STORY_ERROR,
  hasProfanity,
} from "@/lib/profanity";
import {
  STORY_KIND_LIST,
  getStoryKind,
  type StoryKind,
} from "@/lib/story-kinds";
import type { EmotionValue } from "@/lib/types";
import { cn } from "@/lib/utils";

type LocationMode = "approximate" | "manual";
type Step = 1 | 2 | 3 | 4;

interface GeoResult {
  latitude: number;
  longitude: number;
  city: string | null;
  province: string | null;
  accuracyMeters?: number;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

function scrollToTop() {
  window.scrollTo({
    top: 0,
    behavior: prefersReducedMotion() ? "auto" : "smooth",
  });
}

async function resolveExactPhilippineCity(
  lat: number,
  lng: number,
): Promise<{ city: string | null; province: string | null }> {
  const nearest = findNearestPlace(lat, lng);

  const tryMatchPlace = (
    rawCity: string | undefined,
    rawProvince: string | undefined,
  ) => {
    const city = rawCity?.trim() || "";
    const province = rawProvince?.trim() || "";
    if (!city) return null;

    if (province) {
      const direct = findPlace(city, province);
      if (direct) return direct;
    }

    const candidates = searchPlaces(`${city} ${province}`.trim(), 8);
    if (candidates.length === 0) return null;

    // Pick the candidate closest to the user's GPS coordinates.
    let best = candidates[0];
    let bestDist = Number.POSITIVE_INFINITY;
    for (const candidate of candidates) {
      const d =
        (candidate.lat - lat) ** 2 + (candidate.lng - lng) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = candidate;
      }
    }
    return bestDist <= 0.35 ? best : null;
  };

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=en`,
        { signal: controller.signal },
      );
      if (res.ok) {
        const data = (await res.json()) as {
          city?: string;
          locality?: string;
          principalSubdivision?: string;
          localityInfo?: {
            administrative?: Array<{ name?: string; adminLevel?: number }>;
          };
        };
        const adminNames = (data.localityInfo?.administrative ?? [])
          .map((item) => item.name)
          .filter((name): name is string => Boolean(name));
        const rawProvince =
          data.principalSubdivision || adminNames[1] || "";
        const rawCity =
          data.city || data.locality || adminNames[2] || "";

        const matched = tryMatchPlace(rawCity, rawProvince);
        if (matched) {
          return { city: matched.city, province: matched.province };
        }
        if (rawCity) {
          return {
            city: rawCity,
            province: rawProvince || nearest?.province || null,
          };
        }
      }
    } finally {
      window.clearTimeout(timer);
    }
  } catch {
    // Fall through to nearest known Philippine city/municipality.
  }

  return {
    city: nearest?.city ?? null,
    province: nearest?.province ?? null,
  };
}

export function ShareForm({
  username,
  initialPlace = null,
  initialKind = null,
}: {
  username: string | null;
  /** Optional place page context, e.g. from "Share from Baguio City". */
  initialPlace?: PhPlace | null;
  /** Optional starting tone from ?kind=note|thought|piece|rant. */
  initialKind?: StoryKind | null;
}) {
  const router = useRouter();
  const draftOwner = username?.trim() || "guest";
  const initialPlaceRef = useRef(initialPlace);
  const initialKindRef = useRef<StoryKind>(initialKind ?? "note");
  const skipPrefillSaveRef = useRef(Boolean(initialPlace));
  const [step, setStep] = useState<Step>(1);
  const [kind, setKind] = useState<StoryKind>(initialKind ?? "note");
  const [emotion, setEmotion] = useState<EmotionValue | null>(null);
  const [customEmotion, setCustomEmotion] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [locationMode, setLocationMode] = useState<LocationMode>("manual");
  const kindMeta = getStoryKind(kind);
  const steps: { id: Step; label: string; hint: string }[] = [
    { id: 1, label: "Feeling", hint: "How you feel" },
    { id: 2, label: kindMeta.label, hint: "Your story" },
    { id: 3, label: "Place", hint: "City or area" },
    { id: 4, label: "Preview", hint: "Before posting" },
  ];
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [geoStatus, setGeoStatus] = useState<
    "idle" | "locating" | "ready" | "error"
  >("idle");
  const [geo, setGeo] = useState<GeoResult | null>(null);
  const [geoError, setGeoError] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [formError, setFormError] = useState("");
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [activePrompt, setActivePrompt] = useState<string | null>(null);
  const [promptOffset, setPromptOffset] = useState(0);
  const [draftReady, setDraftReady] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftState, setDraftState] = useState<
    "idle" | "saved" | "unavailable"
  >("idle");
  const latestDraftRef = useRef<StoryDraft | null>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const messageRef = useRef<HTMLTextAreaElement | null>(null);
  const lastStepRef = useRef<Step>(step);

  const visiblePrompts = Array.from(
    { length: Math.min(PROMPT_BATCH_SIZE, WRITING_PROMPTS.length) },
    (_, index) =>
      WRITING_PROMPTS[(promptOffset + index) % WRITING_PROMPTS.length],
  );
  const activePromptObj = findWritingPrompt(activePrompt);
  const openingIncluded = activePromptObj
    ? message.includes(activePromptObj.opening.trim())
    : false;

  const selectedPlace = place;
  const displayEmotion =
    emotion === "other" ? customEmotion.trim() || "Other" : undefined;
  const previewPlaceLabel =
    locationMode === "manual"
      ? selectedPlace
        ? placeLabel(
            manualPlaceCity(selectedPlace.city, selectedPlace.barangay),
            selectedPlace.province,
          )
        : "Choose a place"
      : placeLabel(geo?.city, geo?.province) ||
        "Approximate area in the Philippines";

  // Move focus and scroll to the top whenever the step changes, unless the
  // visitor asked for reduced motion.
  useEffect(() => {
    if (lastStepRef.current === step) return;
    lastStepRef.current = step;
    stepHeadingRef.current?.focus({ preventScroll: true });
    scrollToTop();
  }, [step]);

  // Restore an in-progress draft for this account on this device.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const saved = readDraft(draftOwner);
      if (saved && hasDraftContent(saved)) {
        setEmotion(saved.emotion);
        setCustomEmotion(saved.customEmotion);
        setTitle(saved.title);
        setMessage(saved.message);
        setKind(saved.kind ?? initialKindRef.current);
        setLocationMode(saved.locationMode);
        setPlace(saved.place);
        setGeo(saved.geo);
        setGeoStatus(
          saved.locationMode === "approximate" && saved.geo ? "ready" : "idle",
        );
        setIsAnonymous(saved.isAnonymous);
        setActivePrompt(findWritingPrompt(saved.prompt)?.id ?? null);
        setStep(saved.step);
        setDraftRestored(true);
      } else if (initialPlaceRef.current) {
        // Arriving from a place page ("Share from Baguio City") preselects it.
        setLocationMode("manual");
        setPlace({ ...initialPlaceRef.current, barangay: null });
      }
      setDraftReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [draftOwner]);

  // Autosave form state after a short pause so a refresh or sign-out keeps work.
  useEffect(() => {
    if (!draftReady || publishedId) return;
    // Preselecting a place from a place page shouldn't create a draft on its
    // own; wait until the writer actually fills something in.
    if (skipPrefillSaveRef.current) {
      skipPrefillSaveRef.current = false;
      return;
    }

    const draft: StoryDraft = {
      version: 1,
      step,
      kind,
      emotion,
      customEmotion,
      title,
      message,
      locationMode,
      place: locationMode === "manual" ? place : null,
      geo: locationMode === "approximate" ? geo : null,
      isAnonymous,
      prompt: activePrompt,
      updatedAt: Date.now(),
    };
    latestDraftRef.current = draft;

    const timer = window.setTimeout(() => {
      if (!hasDraftContent(draft)) {
        clearDraft(draftOwner);
        setDraftState("idle");
        return;
      }
      const ok = writeDraft(draftOwner, draft);
      setDraftState(ok ? "saved" : "unavailable");
    }, 300);

    return () => window.clearTimeout(timer);
  }, [
    draftReady,
    draftOwner,
    publishedId,
    step,
    kind,
    emotion,
    customEmotion,
    title,
    message,
    locationMode,
    place,
    geo,
    isAnonymous,
    activePrompt,
  ]);

  // Flush the newest draft immediately when the tab closes or backgrounds.
  useEffect(() => {
    function flushDraft() {
      if (!draftReady || publishedId) return;
      const draft = latestDraftRef.current;
      if (!draft) return;
      if (hasDraftContent(draft)) writeDraft(draftOwner, draft);
      else clearDraft(draftOwner);
    }

    function handleVisibility() {
      if (document.visibilityState === "hidden") flushDraft();
    }

    window.addEventListener("pagehide", flushDraft);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", flushDraft);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [draftReady, draftOwner, publishedId]);

  function requestApproximateLocation() {
    setGeoError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("error");
      setGeoError("Location isn't available on this device. Choose a place instead.");
      return;
    }
    setGeoStatus("locating");

    const onPosition = async (position: GeolocationPosition) => {
      const { latitude, longitude, accuracy } = position.coords;
      if (!isWithinPhilippines(latitude, longitude)) {
        setGeoStatus("error");
        setGeoError(
          "Your location seems to be outside the Philippines. Choose a place instead.",
        );
        return;
      }

      const resolved = await resolveExactPhilippineCity(latitude, longitude);
      const approx = approximateCoords(latitude, longitude);
      setGeo({
        latitude: approx.latitude,
        longitude: approx.longitude,
        city: resolved.city,
        province: resolved.province,
        accuracyMeters: Number.isFinite(accuracy) ? Math.round(accuracy) : undefined,
      });
      setGeoStatus("ready");
    };

    const onError = (err: GeolocationPositionError) => {
      setGeoStatus("error");
      if (err.code === err.PERMISSION_DENIED) {
        setGeoError("Location permission was denied. You can still choose a place manually.");
      } else if (err.code === err.TIMEOUT) {
        setGeoError("Finding your location took too long. Please try again.");
      } else {
        setGeoError("We couldn't determine your exact city. Choose a place instead.");
      }
    };

    navigator.geolocation.getCurrentPosition(
      onPosition,
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          onError(err);
          return;
        }
        // Fallback to network-based location if high-accuracy GPS times out.
        navigator.geolocation.getCurrentPosition(onPosition, onError, {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 300000,
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  function validateStep(target: Step): string | null {
    if (target === 1) {
      if (!emotion) return "Choose how you're feeling today.";
      if (emotion === "other") {
        if (customEmotion.trim().length === 0) {
          return "Name the feeling in a word or two.";
        }
        if (hasProfanity(customEmotion)) return PROFANITY_STORY_ERROR;
      }
    }
    if (target === 2) {
      if (title.trim().length > 100) return "Keep the title under 100 characters.";
      if (title.trim() && hasProfanity(title)) return PROFANITY_STORY_ERROR;
      if (message.trim().length < 10) return "Your story needs at least 10 characters.";
      if (message.trim().length > 1500) return "Keep your story under 1,500 characters.";
      if (hasProfanity(message)) return PROFANITY_STORY_ERROR;
    }
    if (target === 3) {
      if (locationMode === "manual" && !selectedPlace) {
        return "Choose a city or province to place your story.";
      }
      if (locationMode === "approximate" && (!geo || geoStatus !== "ready")) {
        return "Tap “Use my location” to share your approximate area, or choose a place instead.";
      }
    }
    return null;
  }

  function goNext() {
    if (isPending) return;
    const error = validateStep(step);
    if (error) {
      setFormError(error);
      toast.error(error);
      return;
    }
    setFormError("");
    if (step < 4) {
      setStep((step + 1) as Step);
    }
  }

  function goBack() {
    if (isPending) return;
    setFormError("");
    if (step > 1) {
      setStep((step - 1) as Step);
    }
  }

  function goToStep(target: Step) {
    if (isPending || target >= step) return;
    setFormError("");
    setStep(target);
  }

  function publishStory() {
    if (step !== 4 || isPending) return;
    setFormError("");
    const validationError = validateStep(3);
    if (validationError) {
      setFormError(validationError);
      toast.error(validationError);
      return;
    }

    if (
      hasProfanity(message) ||
      (title.trim() && hasProfanity(title)) ||
      (emotion === "other" && hasProfanity(customEmotion))
    ) {
      setFormError(PROFANITY_STORY_ERROR);
      toast.error(PROFANITY_STORY_ERROR);
      return;
    }

    const payload = {
      title: title.trim() || null,
      message: message.trim(),
      emotion: emotion as EmotionValue,
      customEmotion: emotion === "other" ? customEmotion.trim() : null,
      isAnonymous,
      locationMode,
      city:
        locationMode === "manual"
          ? (selectedPlace?.city ?? null)
          : (geo?.city ?? null),
      barangay:
        locationMode === "manual"
          ? (selectedPlace?.barangay ?? null)
          : null,
      province:
        locationMode === "manual"
          ? (selectedPlace?.province ?? null)
          : (geo?.province ?? null),
      latitude:
        locationMode === "approximate"
          ? (geo?.latitude ?? null)
          : (selectedPlace?.lat ?? null),
      longitude:
        locationMode === "approximate"
          ? (geo?.longitude ?? null)
          : (selectedPlace?.lng ?? null),
    };

    startTransition(async () => {
      const result = await submitStoryAction(payload);
      if (result.ok) {
        clearDraft(draftOwner);
        latestDraftRef.current = null;
        setDraftState("idle");
        setDraftRestored(false);
        setPublishedId(result.id);
        toast.success(kindMeta.toastTitle, {
          description: "It's on the map for everyone to discover.",
        });
        scrollToTop();
      } else if (result.code === "AUTH") {
        toast.error(result.error);
        router.push("/login?next=/share");
      } else {
        setFormError(result.error);
        toast.error(result.error);
      }
    });
  }

  function resetForm() {
    clearDraft(draftOwner);
    latestDraftRef.current = null;
    setDraftState("idle");
    setDraftRestored(false);
    setStep(1);
    setKind(initialKindRef.current);
    setEmotion(null);
    setCustomEmotion("");
    setTitle("");
    setMessage("");
    setLocationMode("manual");
    setPlace(null);
    setGeo(null);
    setGeoStatus("idle");
    setGeoError("");
    setIsAnonymous(false);
    setActivePrompt(null);
    setPromptOffset(0);
    setFormError("");
    setPublishedId(null);
  }

  function discardDraft() {
    resetForm();
  }

  function shufflePrompts() {
    setPromptOffset(
      (current) => (current + PROMPT_BATCH_SIZE) % WRITING_PROMPTS.length,
    );
  }

  function focusMessageAtEnd(nextValue: string) {
    window.requestAnimationFrame(() => {
      const el = messageRef.current;
      if (!el) return;
      el.focus();
      const end = nextValue.length;
      try {
        el.setSelectionRange(end, end);
      } catch {
        // Some browsers restrict selection on certain input types.
      }
    });
  }

  /**
   * Tapping a spark immediately drops its opening line into the story box.
   * It replaces an empty box or a previous spark line; real writing is kept
   * and the new opening is added below it on a fresh paragraph.
   */
  function applyPrompt(prompt: WritingPrompt) {
    const opening = prompt.opening.trim();
    const current = message;
    const trimmed = current.trim();
    const onlyOpening =
      trimmed.length > 0 &&
      WRITING_PROMPTS.some((item) => item.opening.trim() === trimmed);

    let next = current;
    if (!trimmed || onlyOpening) {
      next = opening;
    } else if (!current.includes(opening)) {
      next = `${current.replace(/\s+$/, "")}\n\n${opening}`;
    }

    setActivePrompt(prompt.id);
    if (next !== current) setMessage(next);
    focusMessageAtEnd(next);
  }

  /* ------------------------------- Success ------------------------------- */
  if (publishedId) {
    const shareTitle = title.trim() || truncate(message.trim(), 60);
    const shareExcerpt = truncate(message.trim(), 120);
    const resolvedPlace =
      locationMode === "manual" && place
        ? findPlace(place.city, place.province)
        : null;
    const mapHref =
      locationMode === "approximate" && geo
        ? `/?lat=${geo.latitude}&lng=${geo.longitude}&zoom=12`
        : locationMode === "manual" && resolvedPlace
          ? `/?place=${placeSlug(resolvedPlace)}`
          : "/";
    const storyPlaceLabel =
      locationMode === "manual" && place
        ? placeLabel(place.city, place.province)
        : placeLabel(geo?.city, geo?.province) ||
          "Approximate area in the Philippines";

    return (
      <div className="mx-auto flex w-full max-w-xl flex-col px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
        <div className="flex items-center justify-between">
          <BackButton fallbackHref="/" />
          <h1 className="text-[15px] font-semibold text-cream">{kindMeta.action}</h1>
          <span className="grid size-10 place-items-center text-gold" aria-hidden>
            <Sparkles className="size-5" />
          </span>
        </div>

        <div className="animate-pop surface-card relative mt-6 flex flex-col items-center overflow-hidden rounded-3xl px-5 py-8 text-center sm:px-8">
          <span
            aria-hidden
            className="animate-glow pointer-events-none absolute -top-16 left-1/2 size-56 -translate-x-1/2 rounded-full bg-gold/15 blur-3xl"
          />
          <div className="relative grid size-[68px] place-items-center rounded-full border border-gold/40 bg-gold/10 text-gold">
            <span aria-hidden className="absolute inset-0 rounded-full bg-gold/20 blur-xl" />
            <Check aria-hidden className="relative size-8" strokeWidth={2.5} />
          </div>
          <h2 className="relative mt-5 font-display text-[26px] leading-tight font-medium text-cream sm:text-3xl">
            {kindMeta.successHeading}
          </h2>
          <p className="relative mt-2 max-w-sm text-sm leading-relaxed text-ash">
            {isAnonymous ? (
              <>
                Your story was posted{" "}
                <span className="font-semibold text-cream">anonymously</span> and is
                now live on the map and in Explore.
              </>
            ) : (
              <>
                Your story is now on the map, in Explore, and on your storyteller
                page
                {username ? (
                  <>
                    {" "}
                    <Link
                      href={`/${username}`}
                      className="font-semibold text-gold/90 underline-offset-4 hover:text-gold hover:underline"
                    >
                      @{username}
                    </Link>
                  </>
                ) : null}
                .
              </>
            )}
          </p>

          {/* Mini story preview */}
          <div className="relative mt-5 w-full rounded-2xl border border-gold/20 bg-[#121215] p-4 text-left shadow-[0_18px_45px_-25px_rgba(255,198,41,0.35)]">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] text-gold uppercase">
                <Eye aria-hidden className="size-3.5" />
                Mini preview
              </span>
              <span className="text-[10px] text-ash">Published just now</span>
            </div>

            <div className="mt-3 flex gap-3.5">
              <StoryArt
                emotion={emotion}
                customEmotion={displayEmotion}
                seed={publishedId}
                className="h-[96px] w-[80px] shrink-0 ring-1 ring-white/10"
              />
              <div className="min-w-0 flex-1">
                <EmotionBadge
                  emotion={emotion}
                  customEmotion={displayEmotion}
                />
                {title.trim() ? (
                  <h3 className="mt-1.5 font-display text-[17px] leading-snug font-medium text-cream">
                    {title.trim()}
                  </h3>
                ) : null}
                <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-[13px] leading-relaxed text-cream/90">
                  {message.trim()}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/[0.06] pt-2.5 text-[11px] text-ash">
              <span className="inline-flex items-center gap-1 text-cream/85">
                <MapPin aria-hidden className="size-3.5 text-gold" />
                {storyPlaceLabel}
              </span>
              <span className="text-white/25">·</span>
              <span>Just now</span>
              <span className="text-white/25">·</span>
              {isAnonymous ? (
                <span className="inline-flex items-center gap-1 font-medium text-ash">
                  <EyeOff aria-hidden className="size-3 text-gold/70" />
                  Anonymous
                </span>
              ) : (
                <span className="font-semibold text-gold/90">@{username}</span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="relative mt-6 flex w-full max-w-sm flex-col gap-2.5">
            <ShareStoryButton
              storyId={publishedId}
              title={shareTitle}
              excerpt={shareExcerpt}
              variant="primary"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <CopyLinkButton storyId={publishedId} variant="pill" />
              <Link
                href={mapHref}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-4 py-3.5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
              >
                <MapPin aria-hidden className="size-4 text-gold" />
                View on map
              </Link>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-full border border-white/12 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-cream transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              Let it out again
            </button>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-semibold">
              <Link
                href={`/story/${publishedId}`}
                className="text-gold/90 underline-offset-4 transition-colors hover:text-gold hover:underline"
              >
                View your {kindMeta.noun}
              </Link>
              <Link
                href="/my-kwentos"
                className="text-gold/90 underline-offset-4 transition-colors hover:text-gold hover:underline"
              >
                My Stories
              </Link>
              <PostcardLink
                storyId={publishedId}
                className="!px-0 !py-0 text-xs font-semibold text-gold/90 hover:text-gold"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------- Form --------------------------------- */
  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
      {/* Header */}
      <div className="flex items-center justify-between">
        {step === 1 ? (
          <BackButton fallbackHref="/" />
        ) : (
          <button
            type="button"
            onClick={goBack}
            disabled={isPending}
            aria-label="Previous step"
            className="grid size-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-cream/90 transition-all outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowLeft aria-hidden className="size-[18px]" />
          </button>
        )}
        <h1 className="text-[15px] font-semibold tracking-tight text-cream">
          {kindMeta.action}
        </h1>
        <span className="grid size-10 place-items-center text-gold" aria-hidden>
          <Sparkles className="size-5" />
        </span>
      </div>

      {/* Account line */}
      {username ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ash">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <AtSign aria-hidden className="size-3.5 shrink-0 text-gold" />
            <span className="truncate">
              Sharing as{" "}
              <Link
                href={`/${username}`}
                className="font-semibold text-cream transition-colors hover:text-gold"
              >
                @{username}
              </Link>
            </span>
          </span>
          <Link
            href="/more/settings"
            className="inline-flex items-center gap-1 text-[11px] text-ash/80 underline-offset-4 transition-colors hover:text-gold hover:underline"
          >
            <UserRound aria-hidden className="size-3" />
            Account settings
          </Link>
        </div>
      ) : null}

      {/* Stepper */}
      <ol className="mt-4 flex items-stretch gap-1.5" aria-label="Sharing steps">
        {steps.map((item, index) => {
          const state = item.id < step ? "done" : item.id === step ? "current" : "upcoming";
          return (
            <li key={item.id} className="flex min-w-0 flex-1 items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToStep(item.id)}
                disabled={state !== "done" || isPending}
                aria-current={state === "current" ? "step" : undefined}
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-2 rounded-2xl border px-2 py-2 text-left transition-all duration-300 outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                  state === "current" &&
                    "border-gold/60 bg-gold/[0.1] shadow-[0_10px_30px_-16px_rgba(255,198,41,0.8)]",
                  state === "done" &&
                    "border-gold/25 bg-gold/[0.05] hover:border-gold/50 hover:bg-gold/[0.09]",
                  state === "upcoming" && "border-white/[0.07] bg-white/[0.02] opacity-70",
                )}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-bold transition-all duration-300",
                    state === "current" &&
                      "bg-gold text-ink shadow-[0_0_18px_-2px_rgba(255,198,41,0.85)]",
                    state === "done" && "bg-gold text-ink",
                    state === "upcoming" && "border border-white/15 text-ash",
                  )}
                >
                  {state === "done" ? (
                    <Check aria-hidden className="size-3.5" strokeWidth={3} />
                  ) : (
                    item.id
                  )}
                </span>
                <span className="min-w-0">
                  <span
                    className={cn(
                      "block truncate text-[11px] leading-tight font-bold sm:text-xs",
                      state === "upcoming" ? "text-ash" : "text-cream",
                    )}
                  >
                    {item.label}
                  </span>
                  <span className="hidden truncate text-[10px] leading-tight text-ash sm:block">
                    {item.hint}
                  </span>
                </span>
              </button>
              {index < steps.length - 1 ? (
                <span
                  aria-hidden
                  className={cn(
                    "hidden h-px w-2.5 shrink-0 sm:block",
                    item.id < step ? "bg-gold/60" : "bg-white/10",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      {/* Draft restore / autosave status */}
      {draftRestored ? (
        <div
          role="status"
          className="animate-rise mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gold/25 bg-gold/[0.06] px-3.5 py-2.5 text-xs text-cream/85"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <Save aria-hidden className="size-3.5 shrink-0 text-gold" />
            <span className="min-w-0 leading-relaxed">
              Draft restored from this device. Changes save automatically.
            </span>
          </span>
          <button
            type="button"
            onClick={discardDraft}
            disabled={isPending}
            className="shrink-0 rounded-full border border-white/12 bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-cream/90 transition-colors outline-none hover:border-gold/45 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 disabled:opacity-50"
          >
            Start fresh
          </button>
        </div>
      ) : draftState === "saved" ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-medium text-ash/85"
        >
          <Save aria-hidden className="size-3.5 text-gold/80" />
          Draft saved on this device
        </p>
      ) : draftState === "unavailable" ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-amber-200/85"
        >
          <CloudOff aria-hidden className="size-3.5 shrink-0 text-gold/80" />
          Draft couldn&apos;t be saved on this device. Keep this tab open until
          you publish.
        </p>
      ) : null}

      <form onSubmit={(e) => e.preventDefault()} noValidate className="mt-5">
        <div className="surface-card rounded-3xl p-4 sm:p-6">
          {/* ------------------------------ Step 1 ------------------------------ */}
          {step === 1 ? (
            <div key="step-1" className="animate-rise">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
                Step 1 of 4
              </p>
              <h2
                ref={stepHeadingRef}
                tabIndex={-1}
                className="mt-1.5 font-display text-[26px] leading-[1.15] font-medium tracking-tight text-cream outline-none sm:text-3xl"
              >
                How are you feeling today?
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ash">
                Every story matters. What&apos;s yours? Start with the feeling.
              </p>

              <div
                className="mt-5 grid grid-cols-3 gap-2.5"
                role="group"
                aria-label="How are you feeling?"
              >
                {EMOTIONS.map((item) => {
                  const active = emotion === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => {
                        setEmotion(item.value);
                        setFormError("");
                      }}
                      aria-pressed={active}
                      className={cn(
                        "flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-3 text-center transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.97]",
                        active
                          ? "border-gold bg-gold/[0.12] text-cream shadow-[0_0_0_1px_rgba(255,198,41,0.35),0_10px_30px_-12px_rgba(255,198,41,0.55)]"
                          : "border-white/[0.07] bg-[#18181b] text-cream/80 hover:border-gold/35 hover:bg-[#1d1d21]",
                      )}
                    >
                      <EmotionChipIcon
                        emotion={item.value}
                        size="lg"
                        className={cn(
                          "transition-transform duration-200",
                          active && "scale-110",
                        )}
                      />
                      <span
                        className={cn(
                          "text-[11px] leading-tight font-medium sm:text-xs",
                          active && "text-gold",
                        )}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {emotion === "other" ? (
                <div className="animate-rise mt-3">
                  <label htmlFor="custom-emotion" className="sr-only">
                    What&apos;s the feeling?
                  </label>
                  <input
                    id="custom-emotion"
                    type="text"
                    value={customEmotion}
                    onChange={(e) => setCustomEmotion(e.target.value)}
                    maxLength={30}
                    placeholder="Name the feeling — e.g. Nostalgic"
                    className="h-12 w-full rounded-2xl border border-white/10 bg-[#161619] px-4 text-[15px] text-cream placeholder:text-ash/60 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {/* ------------------------------ Step 2 ------------------------------ */}
          {step === 2 ? (
            <div key="step-2" className="animate-rise">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
                Step 2 of 4
              </p>
              <div className="mt-1.5 flex flex-wrap items-end justify-between gap-3">
                <h2
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="font-display text-[26px] leading-[1.15] font-medium tracking-tight text-cream outline-none sm:text-3xl"
                >
                  {kindMeta.stepHeading}
                </h2>
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                  aria-label="Change feeling"
                >
                  <EmotionBadge
                    emotion={emotion}
                    customEmotion={displayEmotion}
                    size="md"
                  />
                </button>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ash">
                {kindMeta.helper}
              </p>

              {/* Choose the broad name for this submission: Note, Thought, Piece, or Rant. */}
              <div className="mt-4">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-ash/85 uppercase">
                  What are you sharing?
                </p>
                <div
                  className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
                  role="group"
                  aria-label="What are you sharing?"
                >
                  {STORY_KIND_LIST.map((item) => {
                    const active = kind === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setKind(item.value)}
                        aria-pressed={active}
                        className={cn(
                          "rounded-full border px-3 py-2 text-xs font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.97]",
                          active
                            ? "border-gold bg-gold/[0.12] text-gold shadow-[0_8px_20px_-12px_rgba(255,198,41,0.8)]"
                            : "border-white/[0.07] bg-[#18181b] text-cream/75 hover:border-gold/35 hover:text-gold",
                        )}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                {kindMeta.note ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-ash/85">
                    {kindMeta.note}
                  </p>
                ) : null}
              </div>

              {/* Need a spark? A small, one-tap story starter bar. */}
              <section
                aria-label="Need a spark?"
                className="mt-4 rounded-2xl border border-gold/20 bg-[linear-gradient(180deg,rgba(255,198,41,0.075),rgba(255,198,41,0.025))] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] text-gold uppercase">
                    <Sparkles aria-hidden className="size-3.5" />
                    Need a spark?
                  </p>
                  <button
                    type="button"
                    onClick={shufflePrompts}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-cream/85 transition-colors outline-none hover:border-gold/45 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
                  >
                    <RefreshCw aria-hidden className="size-3" />
                    Shuffle
                  </button>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-ash">
                  Tap one to start your first line - edit it however you like.
                </p>

                <div
                  className="mt-2.5 grid grid-cols-2 gap-1.5"
                  role="group"
                  aria-label="Story starters"
                >
                  {visiblePrompts.map((prompt) => {
                    const active = activePrompt === prompt.id;
                    return (
                      <button
                        key={prompt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyPrompt(prompt)}
                        className={cn(
                          "flex min-h-10 min-w-0 items-center justify-between gap-1.5 rounded-full border px-3 py-1.5 text-left text-xs font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.97]",
                          active
                            ? "border-gold bg-gold text-ink shadow-[0_6px_18px_-8px_rgba(255,198,41,0.85)]"
                            : "border-white/10 bg-white/[0.03] text-cream/85 hover:border-gold/40 hover:bg-gold/[0.08] hover:text-gold",
                        )}
                      >
                        <span className="min-w-0 leading-tight">
                          {prompt.label}
                        </span>
                        {active ? (
                          <Check
                            aria-hidden
                            className="size-3 shrink-0"
                            strokeWidth={2.8}
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                <p role="status" aria-live="polite" className="sr-only">
                  {activePromptObj && openingIncluded
                    ? `${activePromptObj.label}: first line added to your story.`
                    : ""}
                </p>
              </section>

              <div className="mt-5 space-y-3">
                <div>
                  <label
                    htmlFor="story-title"
                    className="mb-1.5 block text-xs font-semibold text-cream/80"
                  >
                    Title <span className="font-normal text-ash">(optional)</span>
                  </label>
                  <input
                    id="story-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={100}
                    placeholder="e.g. The jeepney ride home"
                    className="h-12 w-full rounded-2xl border border-white/[0.07] bg-[#161619] px-4 text-[15px] text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                  />
                </div>
                <div className="relative">
                  <label htmlFor="story-message" className="sr-only">
                    Your story
                  </label>
                  <textarea
                    id="story-message"
                    ref={messageRef}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    maxLength={1500}
                    rows={7}
                    required
                    placeholder={kindMeta.placeholder}
                    aria-describedby="story-message-hint"
                    className="min-h-[170px] w-full resize-y rounded-2xl border border-white/[0.07] bg-[#161619] p-4 pb-9 text-[15px] leading-relaxed text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                  />
                  <span className="pointer-events-none absolute right-4 bottom-3 text-[11px] text-ash/70">
                    {message.length}/1500
                  </span>
                </div>
                <p id="story-message-hint" className="text-xs leading-relaxed text-ash/85">
                  Tip: Start with where you were or what you remember most - or
                  borrow an opening line from a spark above.
                </p>
              </div>
            </div>
          ) : null}

          {/* ------------------------------ Step 3 ------------------------------ */}
          {step === 3 ? (
            <div key="step-3" className="animate-rise">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
                Step 3 of 4
              </p>
              <h2
                ref={stepHeadingRef}
                tabIndex={-1}
                className="mt-1.5 font-display text-[26px] leading-[1.15] font-medium tracking-tight text-cream outline-none sm:text-3xl"
              >
                Where is this story from?
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ash">
                Add an approximate place so others can find your story on the map.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      value: "approximate" as const,
                      label: "Use my location",
                      icon: LocateFixed,
                    },
                    {
                      value: "manual" as const,
                      label: "Choose a place",
                      icon: MapPin,
                    },
                  ] as const
                ).map((option) => {
                  const Icon = option.icon;
                  const active = locationMode === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setLocationMode(option.value);
                        setFormError("");
                      }}
                      aria-pressed={active}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 text-center text-[11px] leading-tight font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98] sm:text-xs",
                        active
                          ? "border-gold bg-gold/[0.1] text-gold"
                          : "border-white/[0.07] bg-[#18181b] text-cream/75 hover:border-gold/35",
                      )}
                    >
                      <Icon aria-hidden className="size-[18px]" />
                      {option.label}
                    </button>
                  );
                })}
              </div>

              {locationMode === "approximate" ? (
                <div className="animate-rise mt-3 rounded-2xl border border-white/[0.07] bg-[#141416] p-3.5">
                  {geoStatus === "ready" && geo ? (
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold tracking-[0.14em] text-gold/80 uppercase">
                            Detected city
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-cream">
                            <MapPin aria-hidden className="size-4 shrink-0 text-gold" />
                            <span className="truncate">
                              {geo.city && geo.province
                                ? `${geo.city}, ${geo.province}`
                                : geo.city || "Approximate area in the Philippines"}
                            </span>
                          </p>
                          <p className="mt-1 text-[11px] text-ash">
                            Exact city matched · coordinates are rounded to ~1 km for privacy.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={requestApproximateLocation}
                          className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
                        >
                          Refresh
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLocationMode("manual")}
                        className="text-[11px] font-medium text-gold/85 underline-offset-4 transition-colors hover:text-gold hover:underline"
                      >
                        Not the right city? Choose manually instead
                      </button>
                    </div>
                  ) : (
                    <div>
                      <button
                        type="button"
                        onClick={requestApproximateLocation}
                        disabled={geoStatus === "locating"}
                        className="flex w-full items-center justify-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm font-semibold text-gold transition-all hover:bg-gold/15 active:scale-[0.99] disabled:opacity-60"
                      >
                        {geoStatus === "locating" ? (
                          <>
                            <Loader2 aria-hidden className="size-4 animate-spin" />
                            Detecting your exact city…
                          </>
                        ) : (
                          <>
                            <LocateFixed aria-hidden className="size-4" />
                            Get my exact city
                          </>
                        )}
                      </button>
                      {geoStatus === "error" && geoError ? (
                        <p className="mt-2 text-xs leading-relaxed text-red-300" role="alert">
                          {geoError}
                        </p>
                      ) : (
                        <p className="mt-2 text-[11px] leading-relaxed text-ash">
                          We&apos;ll ask for permission to detect your exact city or municipality.
                          Your exact GPS coordinates are rounded to ~1 km before saving.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : null}

              {locationMode === "manual" ? (
                <PlacePicker
                  value={place}
                  onChange={(next) => {
                    setPlace(next);
                    setFormError("");
                  }}
                />
              ) : null}
            </div>
          ) : null}

          {/* ------------------------------ Step 4 ------------------------------ */}
          {step === 4 ? (
            <div key="step-4" className="animate-rise">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
                Step 4 of 4 · Preview
              </p>
              <h2
                ref={stepHeadingRef}
                tabIndex={-1}
                className="mt-1.5 font-display text-[26px] leading-[1.15] font-medium tracking-tight text-cream outline-none sm:text-3xl"
              >
                Preview your story.
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ash">
                Choose how you want to be credited, then review how your story will look
                before publishing.
              </p>

              {/* Author visibility toggle */}
              <div className="mt-4">
                <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-ash/85 uppercase">
                  Post as
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAnonymous(false)}
                    disabled={isPending}
                    aria-pressed={!isAnonymous}
                    className={cn(
                      "flex items-center gap-2.5 rounded-2xl border px-3 py-3 text-left transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60",
                      !isAnonymous
                        ? "border-gold bg-gold/[0.1] text-cream shadow-[0_8px_24px_-14px_rgba(255,198,41,0.75)]"
                        : "border-white/[0.07] bg-[#18181b] text-cream/75 hover:border-gold/35",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-xl border",
                        !isAnonymous
                          ? "border-gold/40 bg-gold/15 text-gold"
                          : "border-white/10 bg-white/[0.04] text-ash",
                      )}
                    >
                      <AtSign aria-hidden className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold">
                        {username ? `@${username}` : "Username"}
                      </span>
                      <span className="block truncate text-[10px] text-ash">
                        Show your handle
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsAnonymous(true)}
                    disabled={isPending}
                    aria-pressed={isAnonymous}
                    className={cn(
                      "flex items-center gap-2.5 rounded-2xl border px-3 py-3 text-left transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60",
                      isAnonymous
                        ? "border-gold bg-gold/[0.1] text-cream shadow-[0_8px_24px_-14px_rgba(255,198,41,0.75)]"
                        : "border-white/[0.07] bg-[#18181b] text-cream/75 hover:border-gold/35",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-xl border",
                        isAnonymous
                          ? "border-gold/40 bg-gold/15 text-gold"
                          : "border-white/10 bg-white/[0.04] text-ash",
                      )}
                    >
                      <EyeOff aria-hidden className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold">
                        Anonymous
                      </span>
                      <span className="block truncate text-[10px] text-ash">
                        Hide username
                      </span>
                    </span>
                  </button>
                </div>
              </div>

              {/* Live story card preview */}
              <div className="mt-4 rounded-2xl border border-gold/25 bg-[#121215] p-4 shadow-[0_18px_45px_-25px_rgba(255,198,41,0.35)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] text-gold uppercase">
                    <Eye aria-hidden className="size-3.5" />
                    Live preview
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { step: 1 as Step, label: "Feeling" },
                        { step: 2 as Step, label: kindMeta.label },
                        { step: 3 as Step, label: "Place" },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.step}
                        type="button"
                        onClick={() => goToStep(item.step)}
                        disabled={isPending}
                        aria-label={`Edit ${item.label.toLowerCase()}`}
                        className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold text-ash transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Pencil aria-hidden className="size-2.5" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3.5 flex gap-3.5">
                  <StoryArt
                    emotion={emotion}
                    customEmotion={displayEmotion}
                    seed={title || message.slice(0, 12) || "preview"}
                    className="h-[100px] w-[84px] shrink-0 ring-1 ring-white/10 sm:h-[108px] sm:w-[92px]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <EmotionBadge
                        emotion={emotion}
                        customEmotion={displayEmotion}
                      />
                    </div>
                    {title.trim() ? (
                      <h3 className="mt-2 font-display text-lg leading-snug font-medium text-cream">
                        {title.trim()}
                      </h3>
                    ) : null}
                    <div
                      role="group"
                      aria-label={`Scrollable ${kindMeta.noun} preview`}
                      tabIndex={0}
                      className="mt-1.5 max-h-[240px] overflow-y-auto overscroll-contain rounded-lg pr-1 outline-none focus-visible:ring-1 focus-visible:ring-gold/40"
                    >
                      <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-cream/90">
                        {message.trim()}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-white/[0.06] pt-3 text-[11px] text-ash">
                  <span className="inline-flex items-center gap-1 text-cream/85">
                    <MapPin aria-hidden className="size-3.5 text-gold" />
                    {previewPlaceLabel}
                  </span>
                  <span className="text-white/25">·</span>
                  <span>Just now</span>
                  <span className="text-white/25">·</span>
                  {isAnonymous ? (
                    <span className="inline-flex items-center gap-1 font-medium text-ash">
                      <EyeOff aria-hidden className="size-3 text-gold/70" />
                      Anonymous
                    </span>
                  ) : (
                    <span className="font-semibold text-gold/90">
                      @{username}
                    </span>
                  )}
                </div>
              </div>

              <p className="mt-4 flex items-start gap-2.5 rounded-2xl border border-gold/15 bg-gold/[0.06] px-4 py-3 text-xs leading-relaxed text-cream/80">
                <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-gold" />
                <span>
                  {isAnonymous
                    ? "Your identity stays hidden — your username won't appear on this story or your profile."
                    : "Your email is always private — only your username is shown."}{" "}
                  Moderators may remove anything that breaks our{" "}
                  <Link
                    href="/more/guidelines"
                    className="font-semibold text-gold/90 underline-offset-4 hover:text-gold hover:underline"
                  >
                    Community Guidelines
                  </Link>
                  .
                </span>
              </p>
            </div>
          ) : null}

          {/* Error */}
          {formError ? (
            <p
              role="alert"
              className="animate-rise mt-4 rounded-2xl border border-red-400/25 bg-red-400/10 px-4 py-3 text-sm leading-relaxed text-red-200"
            >
              {formError}
            </p>
          ) : null}
        </div>

        {/* Navigation */}
        <div className="mt-4 flex items-center gap-2.5">
          {step > 1 ? (
            <button
              type="button"
              onClick={goBack}
              disabled={isPending}
              className="flex h-13 shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98] disabled:opacity-60"
            >
              <ArrowLeft aria-hidden className="size-4" />
              Back
            </button>
          ) : null}

          {step < 4 ? (
            <button
              key="step-next-btn"
              type="button"
              onClick={goNext}
              className="flex h-13 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 text-[15px] font-bold text-ink shadow-[0_14px_36px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b0d] active:scale-[0.99]"
            >
              {step === 3 ? "Preview story" : "Continue"}
              <ArrowRight aria-hidden className="size-4" strokeWidth={2.4} />
            </button>
          ) : (
            <button
              key="step-publish-btn"
              type="button"
              onClick={publishStory}
              disabled={isPending}
              className="flex h-13 flex-1 items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 text-[15px] font-bold text-ink shadow-[0_14px_36px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b0d] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isPending ? (
                <>
                  <Loader2 aria-hidden className="size-5 animate-spin" />
                  {kindMeta.publishPending}
                </>
              ) : (
                <>
                  <Send aria-hidden className="size-4" strokeWidth={2.4} />
                  {kindMeta.publishLabel}
                  <Sparkles aria-hidden className="size-4" strokeWidth={2.4} />
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
