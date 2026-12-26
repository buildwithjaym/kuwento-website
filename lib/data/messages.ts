import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getPublicClient } from "@/lib/supabase/public";
import { isUuid } from "@/lib/format";
import { INBOX_COLUMNS, isMessagingUnavailable } from "@/lib/messaging";

export { isMessagingUnavailable };

export interface InboxMessage {
  id: string;
  story_id: string;
  body: string;
  is_anonymous: boolean;
  sender_username: string | null;
  story_title: string | null;
  story_excerpt: string | null;
  read_at: string | null;
  created_at: string;
  /**
   * False only for notes sent before public threads existed (0003). Those
   * legacy notes stay private to the recipient and never appear in threads.
   */
  is_public: boolean;
}

export interface InboxResult {
  messages: InboxMessage[];
  /** False when Supabase is not configured or the query failed. */
  reachable: boolean;
  /** False until the messaging migrations have been applied. */
  ready: boolean;
}

/** One message in a story's public thread. */
export interface ThreadMessage {
  id: string;
  story_id: string;
  body: string;
  is_anonymous: boolean;
  sender_username: string | null;
  created_at: string;
}

export interface ThreadResult {
  /** Messages in chronological order (oldest first). */
  messages: ThreadMessage[];
  /** True when older messages exist before the first item returned. */
  hasMore: boolean;
  total: number;
  /** False when Supabase is not configured or the query failed. */
  reachable: boolean;
  /** False until 0003/0004 migrations have been applied. */
  ready: boolean;
}

const THREAD_COLUMNS =
  "id, story_id, body, is_anonymous, sender_username, created_at";

export const THREAD_PAGE_SIZE = 20;

/**
 * Public messages attached to an approved story. Reads the
 * `public_story_messages` view, which only exposes public thread messages,
 * hides anonymous senders (and anonymous story authors) behind a null
 * username, and only exposes approved stories.
 */
export async function fetchStoryThread(
  storyId: string,
  options: { before?: string; limit?: number } = {},
): Promise<ThreadResult> {
  const empty: ThreadResult = {
    messages: [],
    hasMore: false,
    total: 0,
    reachable: true,
    ready: true,
  };

  if (!isUuid(storyId)) return empty;

  const supabase = getPublicClient();
  if (!supabase) {
    return { ...empty, reachable: false, ready: false };
  }

  const limit = Math.min(
    Math.max(1, Math.floor(options.limit ?? THREAD_PAGE_SIZE)),
    50,
  );
  const before =
    options.before && !Number.isNaN(Date.parse(options.before))
      ? options.before
      : null;

  try {
    let query = supabase
      .from("public_story_messages")
      .select(THREAD_COLUMNS, { count: "exact" })
      .eq("story_id", storyId);

    if (before) {
      query = query.lt("created_at", before);
    }

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .limit(limit + 1);

    if (error) {
      if (isMessagingUnavailable(error)) {
        return { ...empty, ready: false };
      }
      console.error("[fetchStoryThread]", error.code, error.message);
      return { ...empty, reachable: false, ready: false };
    }

    const rows = (data ?? []) as ThreadMessage[];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const messages = [...page].reverse();

    return {
      messages,
      hasMore,
      total:
        typeof count === "number" && count >= messages.length
          ? count
          : messages.length,
      reachable: true,
      ready: true,
    };
  } catch (error) {
    console.error("[fetchStoryThread]", error);
    return { ...empty, reachable: false, ready: false };
  }
}

/**
 * Cached first page for server-rendered story pages. Revalidated with the
 * `threads` / `thread-<storyId>` tags after a message is posted or deleted.
 */
export async function getStoryThread(storyId: string): Promise<ThreadResult> {
  "use cache";
  cacheTag("threads", `thread-${storyId}`);
  cacheLife("minutes");

  return fetchStoryThread(storyId);
}

/**
 * Notifications inbox for the signed-in storyteller: messages other people
 * posted on their stories (including anonymous stories). Reads the
 * security-barrier `my_messages` view, which scopes rows to auth.uid() and
 * hides anonymous senders. Legacy pre-thread private notes are included with
 * `is_public: false`; they stay private to the recipient.
 */
export async function getMyMessages(): Promise<InboxResult> {
  const supabase = await createClient();
  if (!supabase) {
    return { messages: [], reachable: false, ready: false };
  }

  try {
    const { data, error } = await supabase
      .from("my_messages")
      .select(INBOX_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      if (isMessagingUnavailable(error)) {
        return { messages: [], reachable: true, ready: false };
      }
      console.error("[getMyMessages]", error.code, error.message);
      return { messages: [], reachable: false, ready: false };
    }

    return {
      messages: (data ?? []) as InboxMessage[],
      reachable: true,
      ready: true,
    };
  } catch (error) {
    console.error("[getMyMessages]", error);
    return { messages: [], reachable: false, ready: false };
  }
}
