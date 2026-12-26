"use client";

import type { ThreadMessage } from "@/lib/data/messages";
import { createClient } from "@/lib/supabase/client";

export type ThreadRealtimeEvent =
  | { type: "insert"; message: ThreadMessage }
  | { type: "delete"; id: string; storyId: string };

type ThreadListener = (event: ThreadRealtimeEvent) => void;
type BrowserClient = NonNullable<ReturnType<typeof createClient>>;

interface ThreadHub {
  client: BrowserClient;
  channel: ReturnType<BrowserClient["channel"]>;
  listeners: Set<ThreadListener>;
}

const hubs = new Map<string, ThreadHub>();

function parseThreadEvent(raw: unknown): ThreadRealtimeEvent | null {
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

  return {
    type: "insert",
    message: {
      id: record.id,
      story_id: record.story_id,
      body: record.body,
      is_anonymous: record.is_anonymous === true,
      sender_username:
        typeof record.sender_username === "string"
          ? record.sender_username
          : null,
      created_at: record.created_at,
    },
  };
}

/**
 * Subscribe to live inserts/deletes for one story's public thread. The database
 * broadcasts safe, already-public payloads on the public `thread:<storyId>`
 * topic (migration 0005). Each story keeps one shared Realtime channel while
 * at least one component is listening; if Realtime is unavailable the caller
 * still has polling as a fallback.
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
    const channel = supabase
      .channel(`thread:${storyId}`)
      .on("broadcast", { event: "thread_message" }, (envelope) => {
        const raw = (envelope as { payload?: unknown }).payload;
        let payload: unknown = raw;
        if (typeof raw === "string") {
          try {
            payload = JSON.parse(raw);
          } catch {
            return;
          }
        }
        const event = parseThreadEvent(payload);
        if (!event) return;
        if (event.type === "insert" && event.message.story_id !== storyId) {
          return;
        }
        if (event.type === "delete" && event.storyId !== storyId) return;

        for (const current of Array.from(listeners)) current(event);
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
