import type {
  ReactionCounts,
  ThreadMessage,
} from "@/lib/data/messages";
import { truncate } from "@/lib/format";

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

/**
 * Remove a deleted message and clear reply previews that pointed at it (the
 * database foreign key uses `on delete set null`, so mirror that locally).
 */
export function applyThreadDelete(
  messages: ThreadMessage[],
  id: string,
): ThreadMessage[] {
  return messages
    .filter((message) => message.id !== id)
    .map((message) =>
      message.reply_to_id === id
        ? {
            ...message,
            reply_to_id: null,
            reply_to_body: null,
            reply_to_username: null,
            reply_to_is_anonymous: false,
          }
        : message,
    );
}

/** Update only aggregate counts, preserving the viewer's own reaction. */
export function applyThreadReactionCounts(
  messages: ThreadMessage[],
  messageId: string,
  counts: ReactionCounts,
): ThreadMessage[] {
  return messages.map((message) =>
    message.id === messageId ? { ...message, reactions: counts } : message,
  );
}

/** Apply a canonical reaction response from the server. */
export function applyThreadReactionState(
  messages: ThreadMessage[],
  messageId: string,
  counts: ReactionCounts,
  myReaction: ThreadMessage["my_reaction"],
): ThreadMessage[] {
  return messages.map((message) =>
    message.id === messageId
      ? { ...message, reactions: counts, my_reaction: myReaction }
      : message,
  );
}

/** What the composer shows while replying to a specific message. */
export interface ThreadReplyTarget {
  id: string;
  body: string;
  /** Null when the author is hidden (anonymous sender/story author). */
  username: string | null;
  isAnonymous: boolean;
}

export function replyTargetFromMessage(
  message: ThreadMessage,
): ThreadReplyTarget {
  const hidden = message.is_anonymous || !message.sender_username;
  return {
    id: message.id,
    body: message.body,
    username: hidden ? null : message.sender_username,
    isAnonymous: message.is_anonymous,
  };
}

export function replyTargetAuthorLabel(target: ThreadReplyTarget): string {
  return target.isAnonymous || !target.username
    ? "Anonymous"
    : `@${target.username}`;
}

/** Mirror the safe quoted preview that the public view will return. */
export function replyFieldsForTarget(
  target: ThreadReplyTarget,
): Pick<
  ThreadMessage,
  | "reply_to_id"
  | "reply_to_body"
  | "reply_to_username"
  | "reply_to_is_anonymous"
> {
  return {
    reply_to_id: target.id,
    reply_to_body: truncate(target.body, 160),
    reply_to_username: target.username,
    reply_to_is_anonymous: target.isAnonymous,
  };
}

/** Display label for a quoted parent from a public message row. */
export function replyQuoteAuthorLabel(message: ThreadMessage): string {
  return message.reply_to_is_anonymous || !message.reply_to_username
    ? "Anonymous"
    : `@${message.reply_to_username}`;
}
