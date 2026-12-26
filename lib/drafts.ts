import { normalizeStoryKind, type StoryKind } from "@/lib/story-kinds";
import { EMOTION_VALUES, type EmotionValue } from "@/lib/types";

export type DraftStep = 1 | 2 | 3 | 4;
/** Location is required, so old "none" drafts are migrated to "manual". */
export type DraftLocationMode = "approximate" | "manual";

/** Structural match for a picked city/municipality plus optional barangay. */
export interface DraftPlace {
  city: string;
  province: string;
  lat: number;
  lng: number;
  region: string;
  barangay?: string | null;
}

export interface DraftGeo {
  latitude: number;
  longitude: number;
  city: string | null;
  province: string | null;
}

export interface StoryDraft {
  version: 1;
  step: DraftStep;
  /** Writing format picked in the share flow (Note, Thought, Piece, Rant). */
  kind: StoryKind | null;
  emotion: EmotionValue | null;
  customEmotion: string;
  title: string;
  message: string;
  locationMode: DraftLocationMode;
  place: DraftPlace | null;
  geo: DraftGeo | null;
  isAnonymous: boolean;
  prompt: string | null;
  updatedAt: number;
}

const DRAFT_PREFIX = "kwento:draft:v1:";
const MAX_TITLE = 100;
const MAX_MESSAGE = 1500;
const MAX_CUSTOM_EMOTION = 30;

function draftKey(username: string) {
  return `${DRAFT_PREFIX}${username.trim().toLowerCase()}`;
}

function cleanString(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function normalizePlace(value: unknown): DraftPlace | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  if (typeof data.city !== "string" || !data.city.trim()) return null;
  if (typeof data.province !== "string" || !data.province.trim()) return null;
  if (!isFiniteNumber(data.lat) || !isFiniteNumber(data.lng)) return null;

  const barangay =
    typeof data.barangay === "string" && data.barangay.trim()
      ? data.barangay.trim()
      : null;

  return {
    city: data.city,
    province: data.province,
    lat: data.lat,
    lng: data.lng,
    region: typeof data.region === "string" ? data.region : "",
    barangay,
  };
}

function normalizeGeo(value: unknown): DraftGeo | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  if (!isFiniteNumber(data.latitude) || !isFiniteNumber(data.longitude)) {
    return null;
  }
  return {
    latitude: data.latitude,
    longitude: data.longitude,
    city: typeof data.city === "string" && data.city.trim() ? data.city : null,
    province:
      typeof data.province === "string" && data.province.trim()
        ? data.province
        : null,
  };
}

/** Validate untrusted JSON from localStorage and clamp the restored step. */
export function normalizeDraft(raw: unknown): StoryDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  if (data.version !== 1) return null;

  const emotion =
    typeof data.emotion === "string" &&
    (EMOTION_VALUES as readonly string[]).includes(data.emotion)
      ? (data.emotion as EmotionValue)
      : null;

  const rawMode =
    data.locationMode === "approximate" || data.locationMode === "manual"
      ? data.locationMode
      : "manual";

  const savedPlace = normalizePlace(data.place);
  const savedGeo = normalizeGeo(data.geo);

  // Legacy drafts saved without a place ("none") or with missing coordinates
  // fall back to manual placement so the writer can pick a place.
  const locationMode: DraftLocationMode =
    rawMode === "approximate"
      ? savedGeo
        ? "approximate"
        : "manual"
      : "manual";
  const place = locationMode === "manual" ? savedPlace : null;
  const geo = locationMode === "approximate" ? savedGeo : null;
  const title = cleanString(data.title, MAX_TITLE);
  const message = cleanString(data.message, MAX_MESSAGE);
  const customEmotion = cleanString(data.customEmotion, MAX_CUSTOM_EMOTION);

  const rawStep =
    typeof data.step === "number" && Number.isFinite(data.step)
      ? Math.trunc(data.step)
      : 1;
  let step = (rawStep >= 1 && rawStep <= 4 ? rawStep : 1) as DraftStep;

  // Only restore deeper steps when their required fields are still valid.
  if (step >= 2 && !emotion) step = 1;
  if (step >= 3 && message.trim().length < 10) step = 2;
  if (
    step === 4 &&
    !(
      (locationMode === "manual" && place) ||
      (locationMode === "approximate" && geo)
    )
  ) {
    step = 3;
  }

  return {
    version: 1,
    step,
    kind: normalizeStoryKind(data.kind),
    emotion,
    customEmotion,
    title,
    message,
    locationMode,
    place,
    geo,
    isAnonymous: data.isAnonymous === true,
    prompt: typeof data.prompt === "string" ? data.prompt.slice(0, 160) : null,
    updatedAt: isFiniteNumber(data.updatedAt) ? data.updatedAt : Date.now(),
  };
}

export function readDraft(username: string): StoryDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(draftKey(username));
    if (!raw) return null;
    return normalizeDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Persist the draft for this username on this device. */
export function writeDraft(username: string, draft: StoryDraft): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(
      draftKey(username),
      JSON.stringify({ ...draft, version: 1, updatedAt: Date.now() }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(username: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(draftKey(username));
  } catch {
    // Storage may be blocked (private mode); nothing else to clear.
  }
}

export function hasDraftContent(draft: {
  emotion?: EmotionValue | null;
  customEmotion?: string;
  title?: string;
  message?: string;
  place?: unknown;
  geo?: unknown;
}): boolean {
  return Boolean(
    draft.emotion ||
      draft.customEmotion?.trim() ||
      draft.title?.trim() ||
      draft.message?.trim() ||
      draft.place ||
      draft.geo,
  );
}

/** Lightweight summary used by the "My Kwentos" resume card. */
export function draftSummary(draft: StoryDraft): string {
  const title = draft.title.trim();
  const message = draft.message.trim().replace(/\s+/g, " ");
  if (title && message) return `${title} — ${message}`;
  return title || message || "A story in progress";
}
