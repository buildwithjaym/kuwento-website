"use client";

import type { ReactionCounts, ThreadMessage } from "@/lib/data/messages";
import { normalizeReactionCounts } from "@/lib/message-reactions";
import { createClient } from "@/lib/supabase/client";

export type ThreadRealtimeEvent =
  | { type: "insert"; message: ThreadMessage }
  | { type: "delete"; id: string; storyId: string }
  | {
      type: "reactions";
      messageId: string;
      storyId: string;
      counts: ReactionCounts;
    };

type ThreadListener = (event: ThreadRealtimeEvent) => void;
type BrowserClient = NonNullable<ReturnType<typeof createClient>>;

interface ThreadHub {
  client: BrowserClient;
  channel: ReturnType<BrowserClient["channel"]>;
  listeners: Set<ThreadListener>;
}

const hubs = new Map<string, ThreadHub>();

function unwrapPayload(envelope: unknown): unknown {
  const raw = (envelope as { payload?: unknown } | null)?.payload;
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function parseThreadInsertEvent(raw: unknown): ThreadRealtimeEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;

  if (typeof record.id !== "string" || typeof record.story_id !== "string") {
    return null;
  }

  if (record.deleted === true) {
    return { type: "delete", id: record.id, storyId: record.story_id };
  }

  if (
    typeof record.body !== "string" ||
    typeof record.created_at !== "string"
  ) {
    return null;
  }

  const replyToId = optionalString(record.reply_to_id);

  return {
    type: "insert",
    message: {
      id: record.id,
      story_id: record.story_id,
      body: record.body,
      is_anonymous: record.is_anonymous === true,
      sender_username: optionalString(record.sender_username),
      created_at: record.created_at,
      reply_to_id: replyToId,
      reply_to_body: replyToId ? optionalString(record.reply_to_body) : null,
      reply_to_username: replyToId
        ? optionalString(record.reply_to_username)
        : null,
      reply_to_is_anonymous:
        Boolean(replyToId) && record.reply_to_is_anonymous === true,
      reactions: {},
      my_reaction: null,
    },
  };
}

function parseThreadReactionEvent(
  raw: unknown,
): Extract<ThreadRealtimeEvent, { type: "reactions" }> | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;

  if (
    typeof record.message_id !== "string" ||
    typeof record.story_id !== "string" ||
    !record.counts ||
    typeof record.counts !== "object"
  ) {
    return null;
  }

  return {
    type: "reactions",
    messageId: record.message_id,
    storyId: record.story_id,
    counts: normalizeReactionCounts(record.counts),
  };
}

/**
 * Subscribe to live changes for one story's public thread. The database
 * broadcasts safe, already-public payloads on `thread:<storyId>`:
 *   - `thread_message`: inserts (including quoted reply previews) + deletes
 *   - `thread_reaction`: aggregate reaction counts after a reaction changes
 * Each story keeps one shared Realtime channel while at least one component
 * is listening. If Realtime is unavailable, callers still have polling.
 */
export function subscribeToThread(
  storyId: string,
  listener: ThreadListener,
): () => void {
  const supabase = createClient();
  if (!supabase || !storyId) return () => {};

  let hub = hubs.get(storyId);

  if (!hub) {
    const listeners = new Set<ThreadListener>();

    const dispatch = (event: ThreadRealtimeEvent) => {
      for (const current of Array.from(listeners)) {
        try {
          current(event);
        } catch (error) {
          console.error("[thread-realtime] listener failed", error);
        }
      }
    };

    const channel = supabase
      .channel(`thread:${storyId}`)
      .on("broadcast", { event: "thread_message" }, (envelope) => {
        const event = parseThreadInsertEvent(unwrapPayload(envelope));
        if (!event) return;
        if (event.type === "insert" && event.message.story_id !== storyId) {
          return;
        }
        if (event.type === "delete" && event.storyId !== storyId) return;
        dispatch(event);
      })
      .on("broadcast", { event: "thread_reaction" }, (envelope) => {
        const event = parseThreadReactionEvent(unwrapPayload(envelope));
        if (!event || event.storyId !== storyId) return;
        dispatch(event);
      });

    hub = { client: supabase, channel, listeners };
    hubs.set(storyId, hub);
    channel.subscribe();
  }

  hub.listeners.add(listener);

  return () => {
    const existing = hubs.get(storyId);
    if (!existing) return;
    existing.listeners.delete(listener);
    if (existing.listeners.size === 0) {
      hubs.delete(storyId);
      void existing.client.removeChannel(existing.channel);
    }
  };
}
