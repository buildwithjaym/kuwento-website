"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fetchStoryThread, type ThreadResult } from "@/lib/data/messages";
import { isUuid } from "@/lib/format";
import { isMessagingUnavailable } from "@/lib/messaging";
import { hasProfanity, PROFANITY_ERROR } from "@/lib/profanity";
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

export type LoadThreadResult =
  | { ok: true; data: ThreadResult }
  | { ok: false; error: string };

const UNAVAILABLE_ERROR =
  "Messages are temporarily unavailable. Please try again soon.";
const AUTH_ERROR = "Sign in to post a message on this story.";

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
  if (message.includes("RATE_LIMITED")) {
    return {
      error:
        "You've posted several messages in the last hour. Please take a breather and try again later.",
      code: "ERROR",
    };
  }
  if (isMessagingUnavailable(error)) {
    return { error: UNAVAILABLE_ERROR, code: "UNAVAILABLE" };
  }
  return {
    error: "We couldn't post your message right now. Please try again in a moment.",
    code: "ERROR",
  };
}

/**
 * Load a page of a story's public thread. `before` fetches older messages
 * (used by "Show earlier messages"); omit it for the newest page.
 */
export async function loadThreadAction(input: {
  storyId: string;
  before?: string | null;
}): Promise<LoadThreadResult> {
  const storyId = typeof input?.storyId === "string" ? input.storyId : "";
  if (!isUuid(storyId)) {
    return { ok: false, error: "Story not found." };
  }

  const before =
    typeof input?.before === "string" && !Number.isNaN(Date.parse(input.before))
      ? input.before
      : undefined;

  const data = await fetchStoryThread(
    storyId,
    before ? { before } : undefined,
  );

  if (!data.reachable) {
    return { ok: false, error: "We couldn't load messages right now." };
  }

  return { ok: true, data };
}

/**
 * Post a message on a story's public thread. Any signed-in reader can post
 * on any published story (including their own), either with their username or
 * anonymously. The story owner receives an unread notification in /messages.
 */
export async function sendMessageAction(
  raw: unknown,
): Promise<SendMessageResult> {
  const parsed = messageSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error), code: "ERROR" };
  }

  if (hasProfanity(parsed.data.body)) {
    return { ok: false, error: PROFANITY_ERROR, code: "ERROR" };
  }

  if (!isUuid(parsed.data.storyId)) {
    return { ok: false, error: "Story not found.", code: "ERROR" };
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
    const { data, error } = await supabase.rpc("post_story_message", {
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
        error: "We couldn't post your message right now. Please try again.",
        code: "ERROR",
      };
    }

    revalidateTag("threads", { expire: 0 });
    revalidateTag(`thread-${parsed.data.storyId}`, { expire: 0 });
    revalidatePath("/messages");
    revalidatePath("/more");
    revalidatePath("/my-kwentos");

    return { ok: true, id: String(data) };
  } catch (error) {
    console.error("[sendMessageAction]", error);
    return {
      ok: false,
      error: "We couldn't post your message right now. Please try again.",
      code: "ERROR",
    };
  }
}

/** Mark every unread notification on the caller's stories as read. */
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
    revalidatePath("/more");
    revalidatePath("/my-kwentos");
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

/**
 * Mark only one story conversation's unread notifications as read. Opening a
 * chat uses this so the rest of the inbox keeps its unread badges.
 */
export async function markStoryMessagesReadAction(
  storyId: string,
): Promise<MessageActionResult> {
  if (typeof storyId !== "string" || !isUuid(storyId)) {
    return { ok: false, error: "Story not found.", code: "ERROR" };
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
    const { data, error } = await supabase.rpc("mark_story_messages_read", {
      p_story_id: storyId,
    });
    if (error) {
      console.error(
        "[markStoryMessagesReadAction]",
        error.code,
        error.message,
      );
      const unavailable = isMessagingUnavailable(error);
      return {
        ok: false,
        error: unavailable
          ? UNAVAILABLE_ERROR
          : "We couldn't update your messages right now.",
        code: unavailable ? "UNAVAILABLE" : "ERROR",
      };
    }

    revalidatePath("/messages");
    revalidatePath("/more");
    revalidatePath("/my-kwentos");
    return { ok: true, count: typeof data === "number" ? data : undefined };
  } catch (error) {
    console.error("[markStoryMessagesReadAction]", error);
    return {
      ok: false,
      error: "We couldn't update your messages right now.",
      code: "ERROR",
    };
  }
}

/**
 * Delete a public thread message. Allowed for its sender, or for the owner of
 * the story it was posted on (so they can moderate their own thread).
 */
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

    revalidateTag("threads", { expire: 0 });
    revalidatePath("/messages");
    revalidatePath("/more");
    revalidatePath("/my-kwentos");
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
