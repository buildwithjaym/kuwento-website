import { cacheLife, cacheTag } from "next/cache";
import { getPublicClient } from "@/lib/supabase/public";
import { isUuid } from "@/lib/format";
import { resolveStoryLocation } from "@/lib/locations";
import type { Story } from "@/lib/types";

export interface StoriesResult {
  stories: Story[];
  /** False when Supabase is not configured or the query failed. */
  reachable: boolean;
}

const STORY_COLUMNS =
  "id, title, message, emotion, custom_emotion, city, province, latitude, longitude, author_id, author_username, status, created_at, approved_at";

/**
 * Stories added by hand (for example in the Supabase Table Editor) may carry
 * only a city or province with no latitude/longitude. Resolve those to the
 * place's coordinates so they still show up as pins on the map. Stories with
 * neither a location nor coordinates stay "Somewhere in the Philippines".
 */
export function withResolvedLocation(story: Story): Story {
  if (story.latitude != null && story.longitude != null) return story;
  if (!story.city && !story.province) return story;

  const resolved = resolveStoryLocation(story.city, story.province);
  if (!resolved) return story;

  return {
    ...story,
    city: story.city ?? resolved.city,
    province: story.province ?? resolved.province,
    latitude: resolved.latitude,
    longitude: resolved.longitude,
  };
}

/**
 * Returns approved stories straight from the database. There is no sample
 * fallback: if the community hasn't published anything yet (or the database is
 * unreachable) the list is simply empty and the UI shows an honest empty state.
 *
 * Cached at the data layer and tagged `stories` so moderation actions can
 * invalidate it instantly with `revalidateTag('stories', { expire: 0 })`.
 */
export async function getApprovedStories(): Promise<StoriesResult> {
  "use cache";
  cacheTag("stories");
  cacheLife("minutes");

  const supabase = getPublicClient();
  if (!supabase) {
    return { stories: [], reachable: false };
  }

  try {
    const { data, error } = await supabase
      .from("public_stories")
      .select(STORY_COLUMNS)
      .order("approved_at", { ascending: false, nullsFirst: false })
      .limit(500);

    if (error) {
      console.error("[getApprovedStories]", error.code, error.message);
      return { stories: [], reachable: false };
    }

    return {
      stories: ((data ?? []) as Story[]).map(withResolvedLocation),
      reachable: true,
    };
  } catch (error) {
    console.error("[getApprovedStories]", error);
    return { stories: [], reachable: false };
  }
}

/** Returns one approved story by id, or null when it isn't public. */
export async function getStoryById(id: string): Promise<Story | null> {
  "use cache";
  cacheTag("stories", `story-${id}`);
  cacheLife("hours");

  if (!isUuid(id)) return null;

  const supabase = getPublicClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from("public_stories")
      .select(STORY_COLUMNS)
      .eq("id", id)
      .maybeSingle();

    if (error || !data) return null;
    return withResolvedLocation(data as Story);
  } catch {
    return null;
  }
}
