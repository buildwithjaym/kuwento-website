"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isMessagingUnavailable } from "@/lib/data/messages";
import { isUuid } from "@/lib/format";
import { PROFANITY_ERROR } from "@/lib/profanity";
import {
  MESSAGE_MAX_LENGTH,
  firstZodError,
  messageSchema,
} from "@/lib/validation";

export type MessageErrorCode = "AUTH" | "UNAVAILABLE" | "ERROR";

export type SendMessageResult =
  | { ok: true; id: string }
  | { ok: false; error: string; code: MessageErrorCode };

export type MessageActionResult =
  | { ok: true; count?: number }
  | { ok: false; error: string; code: MessageErrorCode };

const UNAVAILABLE_ERROR =
  "Private messages are temporarily unavailable. Please try again soon.";
const AUTH_ERROR = "Sign in to send a private message.";

function mapSendError(error: {
  code?: string | null;
  message?: string | null;
}): { error: string; code: MessageErrorCode } {
  const message = error.message ?? "";

  if (message.includes("AUTH_REQUIRED") || message.includes("PROFILE_REQUIRED")) {
    return { error: AUTH_ERROR, code: "AUTH" };
  }
  if (message.includes("PROFANITY_BLOCKED")) {
    return { error: PROFANITY_ERROR, code: "ERROR" };
  }
  if (message.includes("INVALID_MESSAGE")) {
    return {
      error: `Write a message between 1 and ${MESSAGE_MAX_LENGTH} characters.`,
      code: "ERROR",
    };
  }
  if (message.includes("STORY_NOT_FOUND")) {
    return { error: "This story is no longer available.", code: "ERROR" };
  }
  if (message.includes("RECIPIENT_UNAVAILABLE")) {
    return {
      error:
        "This story was shared anonymously, so there's no one to message.",
      code: "ERROR",
    };
  }
  if (message.includes("CANNOT_MESSAGE_SELF")) {
    return {
      error: "This is your own story — you can't message yourself.",
      code: "ERROR",
    };
  }
  if (message.includes("RATE_LIMITED")) {
    return {
      error:
        "You've sent several messages in the last hour. Please take a breather and try again later.",
      code: "ERROR",
    };
  }
  if (isMessagingUnavailable(error)) {
    return { error: UNAVAILABLE_ERROR, code: "UNAVAILABLE" };
  }
  return {
    error: "We couldn't send your message right now. Please try again in a moment.",
    code: "ERROR",
  };
}

/** Send a private message to the author of a public, non-anonymous story. */
export async function sendMessageAction(
  raw: unknown,
): Promise<SendMessageResult> {
  const parsed = messageSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error), code: "ERROR" };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: UNAVAILABLE_ERROR, code: "UNAVAILABLE" };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: AUTH_ERROR, code: "AUTH" };
  }

  try {
    const { data, error } = await supabase.rpc("send_story_message", {
      p_story_id: parsed.data.storyId,
      p_body: parsed.data.body,
      p_is_anonymous: parsed.data.isAnonymous,
    });

    if (error) {
      console.error("[sendMessageAction]", error.code, error.message);
      return { ok: false, ...mapSendError(error) };
    }

    if (!data) {
      return {
        ok: false,
        error: "We couldn't send your message right now. Please try again.",
        code: "ERROR",
      };
    }

    return { ok: true, id: String(data) };
  } catch (error) {
    console.error("[sendMessageAction]", error);
    return {
      ok: false,
      error: "We couldn't send your message right now. Please try again.",
      code: "ERROR",
    };
  }
}

/** Mark every unread message in the signed-in recipient's inbox as read. */
export async function markMessagesReadAction(): Promise<MessageActionResult> {
  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: UNAVAILABLE_ERROR, code: "UNAVAILABLE" };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Please sign in first.", code: "AUTH" };
  }

  try {
    const { data, error } = await supabase.rpc("mark_my_messages_read");
    if (error) {
      console.error("[markMessagesReadAction]", error.code, error.message);
      return {
        ok: false,
        error: isMessagingUnavailable(error)
          ? UNAVAILABLE_ERROR
          : "We couldn't update your messages right now.",
        code: isMessagingUnavailable(error) ? "UNAVAILABLE" : "ERROR",
      };
    }

    revalidatePath("/messages");
    return { ok: true, count: typeof data === "number" ? data : undefined };
  } catch (error) {
    console.error("[markMessagesReadAction]", error);
    return {
      ok: false,
      error: "We couldn't update your messages right now.",
      code: "ERROR",
    };
  }
}

/** Delete a single message from the signed-in recipient's inbox. */
export async function deleteMessageAction(
  id: string,
): Promise<MessageActionResult> {
  if (typeof id !== "string" || !isUuid(id)) {
    return { ok: false, error: "Message not found.", code: "ERROR" };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: UNAVAILABLE_ERROR, code: "UNAVAILABLE" };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Please sign in first.", code: "AUTH" };
  }

  try {
    const { data, error } = await supabase.rpc("delete_my_message", {
      p_id: id,
    });
    if (error) {
      console.error("[deleteMessageAction]", error.code, error.message);
      return {
        ok: false,
        error: isMessagingUnavailable(error)
          ? UNAVAILABLE_ERROR
          : "We couldn't delete that message right now.",
        code: isMessagingUnavailable(error) ? "UNAVAILABLE" : "ERROR",
      };
    }

    if (!data) {
      return {
        ok: false,
        error: "That message was already deleted.",
        code: "ERROR",
      };
    }

    revalidatePath("/messages");
    return { ok: true };
  } catch (error) {
    console.error("[deleteMessageAction]", error);
    return {
      ok: false,
      error: "We couldn't delete that message right now.",
      code: "ERROR",
    };
  }
}
