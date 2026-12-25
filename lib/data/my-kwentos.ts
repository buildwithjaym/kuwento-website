import { withResolvedLocation } from "@/lib/data/stories";
import { createClient } from "@/lib/supabase/server";
import type { Story } from "@/lib/types";

// Base `stories` columns only: `author_username` lives on the `public_stories`
// view, but owners read the base table through RLS (including anonymous rows).
const BASE_STORY_COLUMNS =
  "id, title, message, emotion, custom_emotion, city, province, latitude, longitude, author_id, status, created_at, approved_at";

export interface MyStoriesResult {
  stories: Story[];
  /** False when Supabase is not configured or the query failed. */
  reachable: boolean;
  /** False until 0002_anonymous_stories.sql (the is_anonymous column) is applied. */
  anonymousReady: boolean;
}

/**
 * Private list of every story owned by the signed-in user, including
 * anonymous ones. Reads the base `stories` table through RLS
 * (`stories_select_own`) so anonymous rows are not hidden from their author.
 */
export async function getMyStories(
  userId: string,
  authorUsername: string | null,
): Promise<MyStoriesResult> {
  const supabase = await createClient();
  if (!supabase) {
    return { stories: [], reachable: false, anonymousReady: false };
  }

  type RawStory = Omit<Story, "author_username"> & {
    is_anonymous?: boolean | null;
  };

  let anonymousReady = true;
  let data: RawStory[] | null = null;

  const withFlag = await supabase
    .from("stories")
    .select(`${BASE_STORY_COLUMNS}, is_anonymous`)
    .eq("author_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (
    withFlag.error &&
    (withFlag.error.code === "42703" ||
      withFlag.error.message.includes("is_anonymous"))
  ) {
    anonymousReady = false;
    const withoutFlag = await supabase
      .from("stories")
      .select(BASE_STORY_COLUMNS)
      .eq("author_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (withoutFlag.error) {
      console.error(
        "[getMyStories]",
        withoutFlag.error.code,
        withoutFlag.error.message,
      );
      return { stories: [], reachable: false, anonymousReady };
    }
    data = (withoutFlag.data ?? []) as RawStory[];
  } else if (withFlag.error) {
    console.error("[getMyStories]", withFlag.error.code, withFlag.error.message);
    return { stories: [], reachable: false, anonymousReady };
  } else {
    data = (withFlag.data ?? []) as RawStory[];
  }

  const stories = data.map((row) => {
    const isAnonymous = anonymousReady && row.is_anonymous === true;
    const resolved = withResolvedLocation({
      ...row,
      author_id: isAnonymous ? null : row.author_id,
      author_username: isAnonymous ? null : authorUsername,
      is_anonymous: isAnonymous,
    } as Story);
    return resolved;
  });

  return { stories, reachable: true, anonymousReady };
}
