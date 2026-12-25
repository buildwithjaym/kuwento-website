import { EMOTION_VALUES, type Story } from "@/lib/types";

export interface SavedStory {
  story: Story;
  savedAt: number;
}

export type ToggleSavedResult = "saved" | "removed" | "error";

export const MAX_SAVED_STORIES = 100;
const STORAGE_KEY = "kwento:saved-stories:v1";
const CHANGE_EVENT = "kwento:saved-stories-change";
const EMPTY: SavedStory[] = [];

let cachedRaw: string | null = null;
let cachedList: SavedStory[] = EMPTY;

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? value.slice(0, max) : null;
}

/** Keep only public story fields so saved snapshots stay small and private-safe. */
function sanitizeStory(value: unknown): Story | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;

  if (typeof data.id !== "string" || !data.id.trim()) return null;
  if (typeof data.message !== "string" || !data.message.trim()) return null;

  const emotion =
    typeof data.emotion === "string" &&
    (EMOTION_VALUES as readonly string[]).includes(data.emotion)
      ? data.emotion
      : "other";

  const latitude =
    typeof data.latitude === "number" && Number.isFinite(data.latitude)
      ? data.latitude
      : null;
  const longitude =
    typeof data.longitude === "number" && Number.isFinite(data.longitude)
      ? data.longitude
      : null;

  return {
    id: data.id.slice(0, 80),
    title: cleanText(data.title, 100),
    message: data.message.slice(0, 5000),
    emotion,
    custom_emotion: cleanText(data.custom_emotion, 60),
    city: cleanText(data.city, 120),
    province: cleanText(data.province, 120),
    latitude,
    longitude,
    author_id: typeof data.author_id === "string" ? data.author_id.slice(0, 80) : null,
    author_username: cleanText(data.author_username, 60),
    status: typeof data.status === "string" ? data.status : "approved",
    created_at:
      typeof data.created_at === "string" && data.created_at
        ? data.created_at
        : new Date().toISOString(),
    approved_at:
      typeof data.approved_at === "string" && data.approved_at
        ? data.approved_at
        : null,
  };
}

function parseSaved(raw: string): SavedStory[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;

    const list: SavedStory[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const entry = item as { story?: unknown; savedAt?: unknown };
      const story = sanitizeStory(entry.story);
      if (!story || seen.has(story.id)) continue;
      seen.add(story.id);
      list.push({
        story,
        savedAt:
          typeof entry.savedAt === "number" && Number.isFinite(entry.savedAt)
            ? entry.savedAt
            : Date.now(),
      });
    }

    return list.sort((a, b) => b.savedAt - a.savedAt).slice(0, MAX_SAVED_STORIES);
  } catch {
    return EMPTY;
  }
}

/**
 * Stable snapshot of stories saved on this device. Returns the same array
 * reference until storage changes, which keeps useSyncExternalStore happy.
 */
export function readSavedStories(): SavedStory[] {
  if (typeof window === "undefined") return EMPTY;

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return cachedList;
  }

  if (raw === cachedRaw) return cachedList;
  cachedRaw = raw;
  cachedList = raw ? parseSaved(raw) : EMPTY;
  return cachedList;
}

function writeSavedList(list: SavedStory[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = JSON.stringify(list);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedList = list;
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return true;
  } catch {
    // Quota or privacy-mode restrictions: keep the previous snapshot intact.
    return false;
  }
}

export function subscribeSavedStories(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) onStoreChange();
  };
  window.addEventListener(CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function isStorySaved(storyId: string): boolean {
  return readSavedStories().some((entry) => entry.story.id === storyId);
}

/** Save a public snapshot of a story, or remove it if it's already saved. */
export function toggleSavedStory(story: Story): ToggleSavedResult {
  const snapshot = sanitizeStory(story);
  if (!snapshot) return "error";

  const current = readSavedStories();
  const exists = current.some((entry) => entry.story.id === snapshot.id);

  const next = exists
    ? current.filter((entry) => entry.story.id !== snapshot.id)
    : [{ story: snapshot, savedAt: Date.now() }, ...current].slice(
        0,
        MAX_SAVED_STORIES,
      );

  if (!writeSavedList(next)) return "error";
  return exists ? "removed" : "saved";
}

export function removeSavedStory(storyId: string): boolean {
  const current = readSavedStories();
  const next = current.filter((entry) => entry.story.id !== storyId);
  if (next.length === current.length) return true;
  return writeSavedList(next);
}

export function clearSavedStories(): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    cachedRaw = null;
    cachedList = EMPTY;
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return true;
  } catch {
    return false;
  }
}
