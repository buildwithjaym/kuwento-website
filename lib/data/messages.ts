import { createClient } from "@/lib/supabase/server";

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
}

export interface InboxResult {
  messages: InboxMessage[];
  /** False when Supabase is not configured or the query failed. */
  reachable: boolean;
  /** False until 0003_required_location_messages.sql has been applied. */
  ready: boolean;
}

const INBOX_COLUMNS =
  "id, story_id, body, is_anonymous, sender_username, story_title, story_excerpt, read_at, created_at";

/**
 * True when a Supabase/PostgREST error means the messaging migration
 * (0003_required_location_messages.sql) has not been applied yet.
 */
export function isMessagingUnavailable(error: {
  code?: string | null;
  message?: string | null;
}): boolean {
  const code = error.code ?? "";
  if (
    code === "42P01" ||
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
      (text.includes("story_messages") ||
        text.includes("my_messages") ||
        text.includes("send_story_message") ||
        text.includes("mark_my_messages_read") ||
        text.includes("delete_my_message")))
  );
}

/**
 * Private inbox for the signed-in storyteller. Reads the security-barrier
 * `my_messages` view, which already scopes rows to auth.uid() and hides the
 * sender's username when they chose to send anonymously.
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
