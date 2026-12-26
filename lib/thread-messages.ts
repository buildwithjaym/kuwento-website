import type { ThreadMessage } from "@/lib/data/messages";

/**
 * Merge freshly fetched or broadcast thread messages into the loaded list,
 * deduplicating by id and keeping chronological order (oldest first).
 */
export function mergeThreadMessages(
  current: ThreadMessage[],
  incoming: ThreadMessage[],
): ThreadMessage[] {
  const byId = new Map<string, ThreadMessage>();
  for (const message of current) byId.set(message.id, message);
  for (const message of incoming) byId.set(message.id, message);
  return Array.from(byId.values()).sort(
    (a, b) =>
      a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
  );
}
