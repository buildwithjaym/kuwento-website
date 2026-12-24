import { cacheLife, cacheTag } from "next/cache";
import { getPublicClient } from "@/lib/supabase/public";
import { withResolvedLocation } from "@/lib/data/stories";
import { USERNAME_REGEX } from "@/lib/validation";
import type { PublicProfile, Story } from "@/lib/types";

const STORY_COLUMNS =
  "id, title, message, emotion, custom_emotion, city, province, latitude, longitude, author_id, author_username, status, created_at, approved_at";

/** Cached public profile lookup (username is normalized to lowercase). */
export async function getPublicProfile(
  rawUsername: string,
): Promise<PublicProfile | null> {
  "use cache";
  const username = rawUsername.toLowerCase();
  cacheTag("profiles", `profile-${username}`);
  cacheLife("minutes");

  if (!USERNAME_REGEX.test(username)) return null;
  const supabase = getPublicClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from("public_profiles")
      .select("id, username, display_name, bio, created_at, story_count")
      .eq("username", username)
      .maybeSingle();

    if (error || !data) return null;
    return data as PublicProfile;
  } catch {
    return null;
  }
}

/** Cached approved stories written by a given username. */
export async function getStoriesByAuthor(
  rawUsername: string,
): Promise<Story[]> {
  "use cache";
  const username = rawUsername.toLowerCase();
  cacheTag("stories", `profile-stories-${username}`);
  cacheLife("minutes");

  if (!USERNAME_REGEX.test(username)) return [];
  const supabase = getPublicClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from("public_stories")
      .select(STORY_COLUMNS)
      .eq("author_username", username)
      .order("approved_at", { ascending: false, nullsFirst: false })
      .limit(100);

    if (error || !data) return [];
    return (data as Story[]).map(withResolvedLocation);
  } catch {
    return [];
  }
}
