import { cacheLife, cacheTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getPublicClient } from "@/lib/supabase/public";
import { isUuid } from "@/lib/format";
import { isReactionKey } from "@/lib/message-reactions";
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

export type ReactionKey =
  | "like"
  | "love"
  | "haha"
  | "wow"
  | "sad"
  | "angry";

/** Aggregated reaction counts keyed by reaction type (zero/absent omitted). */
export type ReactionCounts = Partial<Record<ReactionKey, number>>;

/** One message in a story's public thread. */
export interface ThreadMessage {
  id: string;
  story_id: string;
  body: string;
  is_anonymous: boolean;
  sender_username: string | null;
  created_at: string;
  /** Parent message this reply quotes, when it is still public. */
  reply_to_id: string | null;
  reply_to_body: string | null;
  reply_to_username: string | null;
  reply_to_is_anonymous: boolean;
  reactions: ReactionCounts;
  /** The signed-in viewer's current reaction, when known. */
  my_reaction: ReactionKey | null;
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
  /**
   * False until migration 0006 has been applied. Reactions and reply controls
   * stay hidden so older installs keep working without errors.
   */
  interactionsReady: boolean;
}

export const THREAD_PAGE_SIZE = 20;

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function normalizeThreadMessage(raw: unknown): ThreadMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;

  if (
    typeof row.id !== "string" ||
    typeof row.story_id !== "string" ||
    typeof row.body !== "string" ||
    typeof row.created_at !== "string"
  ) {
    return null;
  }

  const replyToId = asString(row.reply_to_id);

  return {
    id: row.id,
    story_id: row.story_id,
    body: row.body,
    is_anonymous: row.is_anonymous === true,
    sender_username: asString(row.sender_username),
    created_at: row.created_at,
    reply_to_id: replyToId,
    reply_to_body:
      replyToId && typeof row.reply_to_body === "string"
        ? row.reply_to_body
        : null,
    reply_to_username:
      replyToId && typeof row.reply_to_username === "string"
        ? row.reply_to_username
        : null,
    reply_to_is_anonymous:
      Boolean(replyToId) && row.reply_to_is_anonymous === true,
    reactions: {},
    my_reaction: null,
  };
}

interface ReactionSummary {
  counts: ReactionCounts;
  myReaction: ReactionKey | null;
}

/**
 * Fetch aggregate reactions for one page of messages. The aggregate view is
 * readable by anon + authenticated; when the caller passes a cookie-authed
 * Supabase client, `reacted_by_me` identifies the current viewer's reaction.
 */
async function fetchReactionsForMessages(
  supabase: SupabaseClient,
  messageIds: string[],
): Promise<{
  ready: boolean;
  byMessage: Map<string, ReactionSummary>;
}> {
  const byMessage = new Map<string, ReactionSummary>();

  try {
    // Even an empty page probes the view so a pre-0006 install with no
    // messages yet still reports interactionsReady = false.
    const query =
      messageIds.length === 0
        ? supabase
            .from("public_story_message_reactions")
            .select("message_id")
            .limit(1)
        : supabase
            .from("public_story_message_reactions")
            .select("message_id, reaction, count, reacted_by_me")
            .in("message_id", messageIds);

    const { data, error } = await query;

    if (error) {
      if (!isMessagingUnavailable(error)) {
        console.error("[fetchReactionsForMessages]", error.code, error.message);
      }
      return { ready: false, byMessage };
    }

    for (const raw of data ?? []) {
      if (!raw || typeof raw !== "object") continue;
      const row = raw as Record<string, unknown>;
      if (typeof row.message_id !== "string") continue;
      if (!isReactionKey(row.reaction)) continue;
      const count =
        typeof row.count === "number" && Number.isFinite(row.count)
          ? Math.max(0, Math.floor(row.count))
          : 0;
      if (count <= 0) continue;

      let summary = byMessage.get(row.message_id);
      if (!summary) {
        summary = { counts: {}, myReaction: null };
        byMessage.set(row.message_id, summary);
      }
      summary.counts[row.reaction] = count;
      if (row.reacted_by_me === true) {
        summary.myReaction = row.reaction;
      }
    }

    return { ready: true, byMessage };
  } catch (error) {
    console.error("[fetchReactionsForMessages]", error);
    return { ready: false, byMessage };
  }
}

/**
 * Public messages attached to an approved story. Reads the
 * `public_story_messages` view, which only exposes public thread messages,
 * hides anonymous senders (and anonymous story authors) behind a null
 * username, and only exposes approved stories. Reactions and reply previews
 * are optional so older migrations keep working until 0006 is applied.
 */
export async function fetchStoryThread(
  storyId: string,
  options: {
    before?: string;
    limit?: number;
    /** Pass a cookie-authed client to populate `my_reaction`; omit for cache. */
    client?: SupabaseClient | null;
  } = {},
): Promise<ThreadResult> {
  const empty: ThreadResult = {
    messages: [],
    hasMore: false,
    total: 0,
    reachable: true,
    ready: true,
    interactionsReady: true,
  };

  if (!isUuid(storyId)) return empty;

  const supabase =
    "client" in options ? options.client : getPublicClient();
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
    // Select * so this keeps working against pre-0006 views (missing reply
    // columns) as well as the new ones; the view only exposes safe columns.
    let query = supabase
      .from("public_story_messages")
      .select("*", { count: "exact" })
      .eq("story_id", storyId);

    if (before) {
      query = query.lt("created_at", before);
    }

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .limit(limit + 1);

    if (error) {
      if (isMessagingUnavailable(error)) {
        return { ...empty, reachable: true, ready: false };
      }
      console.error("[fetchStoryThread]", error.code, error.message);
      return { ...empty, reachable: false, ready: false };
    }

    const rows = (data ?? []) as unknown[];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const messages = page
      .map(normalizeThreadMessage)
      .filter((message): message is ThreadMessage => message !== null)
      .reverse();

    const reactions = await fetchReactionsForMessages(
      supabase,
      messages.map((message) => message.id),
    );

    if (reactions.ready) {
      for (const message of messages) {
        const summary = reactions.byMessage.get(message.id);
        if (!summary) continue;
        message.reactions = summary.counts;
        message.my_reaction = summary.myReaction;
      }
    } else {
      // 0006 not applied yet (or the reaction view is unavailable): keep the
      // thread readable and hide reaction/reply controls in the UI.
    }

    return {
      messages,
      hasMore,
      total:
        typeof count === "number" && count >= messages.length
          ? count
          : messages.length,
      reachable: true,
      ready: true,
      interactionsReady: reactions.ready,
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
