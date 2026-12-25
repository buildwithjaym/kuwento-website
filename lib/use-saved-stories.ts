"use client";

import { useSyncExternalStore } from "react";
import {
  readSavedStories,
  subscribeSavedStories,
  type SavedStory,
} from "@/lib/saved-stories";

const EMPTY: SavedStory[] = [];

/** Stories saved for offline reading on this device. Hydration-safe. */
export function useSavedStories(): SavedStory[] {
  return useSyncExternalStore(
    subscribeSavedStories,
    readSavedStories,
    () => EMPTY,
  );
}
