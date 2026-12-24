"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  CloudOff,
  Loader2,
  LocateFixed,
  Lock,
  MapPin,
  Send,
  Sparkles,
  UserRound,
} from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { PlacePicker } from "@/components/share/place-picker";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { EmotionChipIcon } from "@/components/story/emotion-icon";
import { submitStoryAction } from "@/app/actions/stories";
import { EMOTIONS } from "@/lib/emotions";
import { truncate } from "@/lib/format";
import {
  approximateCoords,
  findNearestPlace,
  isWithinPhilippines,
  type PhPlace,
} from "@/lib/locations";
import type { EmotionValue } from "@/lib/types";
import { cn } from "@/lib/utils";

type LocationMode = "approximate" | "manual" | "none";
type Step = 1 | 2 | 3;

interface GeoResult {
  latitude: number;
  longitude: number;
  city: string | null;
  province: string | null;
}

const STEPS: { id: Step; label: string; hint: string }[] = [
  { id: 1, label: "Feeling", hint: "How you feel" },
  { id: 2, label: "Kwento", hint: "Your story" },
  { id: 3, label: "Place", hint: "Where it's from" },
];

export function ShareForm({ username }: { username: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [emotion, setEmotion] = useState<EmotionValue | null>(null);
  const [customEmotion, setCustomEmotion] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [locationMode, setLocationMode] = useState<LocationMode>("none");
  const [place, setPlace] = useState<PhPlace | null>(null);
  const [geoStatus, setGeoStatus] = useState<
    "idle" | "locating" | "ready" | "error"
  >("idle");
  const [geo, setGeo] = useState<GeoResult | null>(null);
  const [geoError, setGeoError] = useState("");
  const [formError, setFormError] = useState("");
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedPlace = place;
  const displayEmotion =
    emotion === "other" ? customEmotion.trim() || "Other" : undefined;

  function requestApproximateLocation() {
    setGeoError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("error");
      setGeoError("Location isn't available on this device. Choose a place instead.");
      return;
    }
    setGeoStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        if (!isWithinPhilippines(latitude, longitude)) {
          setGeoStatus("error");
          setGeoError(
            "Your location seems to be outside the Philippines. Choose a place instead.",
          );
          return;
        }
        const approx = approximateCoords(latitude, longitude);
        const nearest = findNearestPlace(approx.latitude, approx.longitude);
        setGeo({
          latitude: approx.latitude,
          longitude: approx.longitude,
          city: nearest?.city ?? null,
          province: nearest?.province ?? null,
        });
        setGeoStatus("ready");
      },
      (err) => {
        setGeoStatus("error");
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError("Location permission was denied. You can still choose a place manually.");
        } else if (err.code === err.TIMEOUT) {
          setGeoError("Finding your location took too long. Please try again.");
        } else {
          setGeoError("We couldn't determine your approximate location. Choose a place instead.");
        }
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  }

  function validateStep(target: Step): string | null {
    if (target === 1) {
      if (!emotion) return "Choose how you're feeling today.";
      if (emotion === "other" && customEmotion.trim().length === 0) {
        return "Name the feeling in a word or two.";
      }
    }
    if (target === 2) {
      if (title.trim().length > 100) return "Keep the title under 100 characters.";
      if (message.trim().length < 10) return "Your kwento needs at least 10 characters.";
      if (message.trim().length > 1500) return "Keep your kwento under 1,500 characters.";
    }
    if (target === 3) {
      if (locationMode === "manual" && !selectedPlace) return "Choose a city or province.";
      if (locationMode === "approximate" && (!geo || geoStatus !== "ready")) {
        return "Tap “Use my location” to share your approximate area, or choose another option.";
      }
    }
    return null;
  }

  function goNext() {
    const error = validateStep(step);
    if (error) {
      setFormError(error);
      toast.error(error);
      return;
    }
    setFormError("");
    if (step < 3) {
      setStep((step + 1) as Step);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function goBack() {
    setFormError("");
    if (step > 1) {
      setStep((step - 1) as Step);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function goToStep(target: Step) {
    if (target >= step) return;
    setFormError("");
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 3) {
      goNext();
      return;
    }
    setFormError("");
    const validationError = validateStep(3);
    if (validationError) {
      setFormError(validationError);
      toast.error(validationError);
      return;
    }

    const payload = {
      title: title.trim() || null,
      message: message.trim(),
      emotion: emotion as EmotionValue,
      customEmotion: emotion === "other" ? customEmotion.trim() : null,
      locationMode,
      city:
        locationMode === "manual"
          ? (selectedPlace?.city ?? null)
          : locationMode === "approximate"
            ? (geo?.city ?? null)
            : null,
      province:
        locationMode === "manual"
          ? (selectedPlace?.province ?? null)
          : locationMode === "approximate"
            ? (geo?.province ?? null)
            : null,
      latitude:
        locationMode === "approximate"
          ? (geo?.latitude ?? null)
          : locationMode === "manual"
            ? (selectedPlace?.lat ?? null)
            : null,
      longitude:
        locationMode === "approximate"
          ? (geo?.longitude ?? null)
          : locationMode === "manual"
            ? (selectedPlace?.lng ?? null)
            : null,
    };

    startTransition(async () => {
      const result = await submitStoryAction(payload);
      if (result.ok) {
        setPublishedId(result.id);
        toast.success("Your kwento is live!", {
          description: "It's on the map for everyone to discover.",
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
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
    setStep(1);
    setEmotion(null);
    setCustomEmotion("");
    setTitle("");
    setMessage("");
    setLocationMode("none");
    setPlace(null);
    setGeo(null);
    setGeoStatus("idle");
    setGeoError("");
    setFormError("");
    setPublishedId(null);
  }

  /* ------------------------------- Success ------------------------------- */
  if (publishedId) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
        <div className="flex items-center justify-between">
          <BackButton fallbackHref="/" />
          <h1 className="text-[15px] font-semibold text-cream">Share Your Kwento</h1>
          <span className="grid size-10 place-items-center text-gold" aria-hidden>
            <Sparkles className="size-5" />
          </span>
        </div>

        <div className="animate-pop surface-card relative mt-8 flex flex-col items-center overflow-hidden rounded-3xl px-5 py-10 text-center sm:px-8">
          <span
            aria-hidden
            className="animate-glow pointer-events-none absolute -top-16 left-1/2 size-56 -translate-x-1/2 rounded-full bg-gold/15 blur-3xl"
          />
          <div className="relative grid size-20 place-items-center rounded-full border border-gold/40 bg-gold/10 text-gold">
            <span aria-hidden className="absolute inset-0 rounded-full bg-gold/20 blur-xl" />
            <Check aria-hidden className="relative size-9" strokeWidth={2.5} />
          </div>
          <h2 className="relative mt-6 font-display text-[27px] leading-tight font-medium text-cream sm:text-3xl">
            Your kwento is live!
            <br />
            Thank you for sharing.
          </h2>
          <p className="relative mt-3 max-w-sm text-sm leading-relaxed text-ash">
            Your story is now on the map, in Explore, and on your storyteller page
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
            . People can read it right away.
          </p>
          <div className="relative mt-7 flex w-full max-w-xs flex-col gap-2.5">
            <Link
              href={`/story/${publishedId}`}
              className="rounded-full bg-gradient-to-r from-[#FFD75E] to-[#FFC629] px-5 py-3 text-sm font-bold text-ink shadow-[0_10px_28px_-8px_rgba(255,198,41,0.7)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
            >
              View your kwento
            </Link>
            <Link
              href="/explore"
              className="rounded-full border border-white/15 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-cream transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              Explore all stories
            </Link>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-full px-5 py-3 text-sm font-semibold text-ash transition-colors outline-none hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              Share another kwento
            </button>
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
            aria-label="Previous step"
            className="grid size-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-cream/90 transition-all outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
          >
            <ArrowLeft aria-hidden className="size-[18px]" />
          </button>
        )}
        <h1 className="text-[15px] font-semibold tracking-tight text-cream">
          Share Your Kwento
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
        {STEPS.map((item, index) => {
          const state = item.id < step ? "done" : item.id === step ? "current" : "upcoming";
          return (
            <li key={item.id} className="flex min-w-0 flex-1 items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToStep(item.id)}
                disabled={state !== "done"}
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
              {index < STEPS.length - 1 ? (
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

      <form onSubmit={handleSubmit} noValidate className="mt-5">
        <div className="surface-card rounded-3xl p-4 sm:p-6">
          {/* ------------------------------ Step 1 ------------------------------ */}
          {step === 1 ? (
            <div key="step-1" className="animate-rise">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
                Step 1 of 3
              </p>
              <h2 className="mt-1.5 font-display text-[26px] leading-[1.15] font-medium tracking-tight text-cream sm:text-3xl">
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
                Step 2 of 3
              </p>
              <div className="mt-1.5 flex flex-wrap items-end justify-between gap-3">
                <h2 className="font-display text-[26px] leading-[1.15] font-medium tracking-tight text-cream sm:text-3xl">
                  Write your kwento.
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
                Short or long — write it the way you&apos;d tell a friend.
              </p>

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
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    maxLength={1500}
                    rows={7}
                    required
                    placeholder="Your story starts here..."
                    className="min-h-[170px] w-full resize-y rounded-2xl border border-white/[0.07] bg-[#161619] p-4 pb-9 text-[15px] leading-relaxed text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
                  />
                  <span className="pointer-events-none absolute right-4 bottom-3 text-[11px] text-ash/70">
                    {message.length}/1500
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-ash/85">
                  Tip: Start with where you were or what you remember most.
                </p>
              </div>
            </div>
          ) : null}

          {/* ------------------------------ Step 3 ------------------------------ */}
          {step === 3 ? (
            <div key="step-3" className="animate-rise">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
                Step 3 of 3
              </p>
              <h2 className="mt-1.5 font-display text-[26px] leading-[1.15] font-medium tracking-tight text-cream sm:text-3xl">
                Where is this story from?
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ash">
                Add an approximate place so others can find your kwento on the map — or
                leave it out.
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2">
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
                    {
                      value: "none" as const,
                      label: "No location",
                      icon: CloudOff,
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
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-cream">
                          <MapPin aria-hidden className="size-4 shrink-0 text-gold" />
                          <span className="truncate">
                            {geo.city && geo.province
                              ? `${geo.city}, ${geo.province}`
                              : "Approximate area in the Philippines"}
                          </span>
                        </p>
                        <p className="mt-1 text-[11px] text-ash">
                          Rounded to about 1 km · exact GPS is never stored or shown.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={requestApproximateLocation}
                        className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
                      >
                        Update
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
                            Finding your approximate area…
                          </>
                        ) : (
                          <>
                            <LocateFixed aria-hidden className="size-4" />
                            Use my approximate location
                          </>
                        )}
                      </button>
                      {geoStatus === "error" && geoError ? (
                        <p className="mt-2 text-xs leading-relaxed text-red-300" role="alert">
                          {geoError}
                        </p>
                      ) : (
                        <p className="mt-2 text-[11px] leading-relaxed text-ash">
                          We&apos;ll ask for permission first. Your location is rounded to
                          about 1 km before it is stored — exact GPS is never saved.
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

              {locationMode === "none" ? (
                <p className="animate-rise mt-3 rounded-2xl border border-white/[0.07] bg-[#141416] px-4 py-3 text-xs leading-relaxed text-ash">
                  Your kwento will appear in Explore and on your page without a map pin.
                </p>
              ) : null}

              {/* Recap */}
              <div className="mt-4 rounded-2xl border border-white/[0.07] bg-[#141416] p-4">
                <p className="text-[10px] font-semibold tracking-[0.16em] text-ash/80 uppercase">
                  Your kwento
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <EmotionBadge
                    emotion={emotion}
                    customEmotion={displayEmotion}
                  />
                  {title.trim() ? (
                    <span className="min-w-0 truncate text-sm font-semibold text-cream">
                      {title.trim()}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-ash">
                  {truncate(message.trim(), 170)}
                </p>
              </div>

              <p className="mt-4 flex items-start gap-2.5 rounded-2xl border border-gold/15 bg-gold/[0.06] px-4 py-3 text-xs leading-relaxed text-cream/80">
                <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-gold" />
                <span>
                  Your identity stays private — only your username is shown. Your kwento
                  goes live on the map right away; moderators may remove anything that
                  breaks our{" "}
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

          {step < 3 ? (
            <button
              type="button"
              onClick={goNext}
              className="flex h-13 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 text-[15px] font-bold text-ink shadow-[0_14px_36px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b0d] active:scale-[0.99]"
            >
              Continue
              <ArrowRight aria-hidden className="size-4" strokeWidth={2.4} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={isPending}
              className="flex h-13 flex-1 items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 text-[15px] font-bold text-ink shadow-[0_14px_36px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b0d] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isPending ? (
                <>
                  <Loader2 aria-hidden className="size-5 animate-spin" />
                  Publishing your kwento…
                </>
              ) : (
                <>
                  <Send aria-hidden className="size-4" strokeWidth={2.4} />
                  Publish Kwento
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
