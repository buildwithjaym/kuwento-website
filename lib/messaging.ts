/**
 * Shared helpers for story messages (public threads + owner notifications).
 * Kept free of server-only imports so the browser notification provider can
 * use the same schema-missing detection as server actions.
 */

export const INBOX_COLUMNS =
  "id, story_id, body, is_anonymous, sender_username, story_title, story_excerpt, read_at, created_at, is_public";

const MESSAGING_OBJECTS = [
  "story_messages",
  "my_messages",
  "public_story_messages",
  "send_story_message",
  "post_story_message",
  "mark_my_messages_read",
  "mark_story_messages_read",
  "delete_my_message",
  "story_message_reactions",
  "public_story_message_reactions",
  "react_to_story_message",
] as const;

/**
 * True when a Supabase/PostgREST error means the messaging migrations
 * (0003 / 0004) have not been applied yet.
 */
export function isMessagingUnavailable(error: {
  code?: string | null;
  message?: string | null;
}): boolean {
  const code = error.code ?? "";
  if (
    code === "42P01" ||
    code === "42703" ||
    code === "42883" ||
    code === "PGRST202" ||
    code === "PGRST205"
  ) {
    return true;
  }
  const text = `${error.message ?? ""}`.toLowerCase();
  return (
    text.includes("schema cache") ||
    ((text.includes("does not exist") || text.includes("could not find")) &&
      MESSAGING_OBJECTS.some((name) => text.includes(name)))
  );
}
