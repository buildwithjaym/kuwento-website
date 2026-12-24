"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/format";

export type ModerationResult = { ok: true } | { ok: false; error: string };

const STORY_ACTIONS = ["approved", "rejected", "removed"] as const;
const REPORT_STATUSES = ["reviewed", "resolved", "dismissed"] as const;

type StoryAction = (typeof STORY_ACTIONS)[number];
type ReportStatus = (typeof REPORT_STATUSES)[number];

function mapModerationError(message: string): string {
  if (message.includes("NOT_AUTHORIZED")) {
    return "Your account isn't allowed to moderate stories.";
  }
  if (message.includes("STORY_NOT_FOUND")) {
    return "That story no longer exists. Refreshing the queue…";
  }
  if (message.includes("REPORT_NOT_FOUND")) {
    return "That report no longer exists. Refreshing…";
  }
  if (message.includes("NOTES_TOO_LONG")) return "Keep moderation notes under 500 characters.";
  return "That action couldn't be completed. Please try again.";
}

/** Bust every public cache that could contain the moderated story. */
function invalidatePublicCaches(storyId?: string) {
  revalidateTag("stories", { expire: 0 });
  revalidateTag("profiles", { expire: 0 });
  if (storyId) revalidateTag(`story-${storyId}`, { expire: 0 });
  revalidatePath("/admin");
}

export async function moderateStoryAction(input: {
  storyId: string;
  action: StoryAction;
  notes?: string | null;
}): Promise<ModerationResult> {
  if (!input || typeof input.storyId !== "string" || !isUuid(input.storyId)) {
    return { ok: false, error: "That story could not be found." };
  }
  if (!STORY_ACTIONS.includes(input.action)) {
    return { ok: false, error: "Unknown moderation action." };
  }
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";
  if (notes.length > 500) {
    return { ok: false, error: "Keep moderation notes under 500 characters." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  const { error } = await supabase.rpc("moderate_story", {
    p_story_id: input.storyId,
    p_action: input.action,
    p_notes: notes || null,
  });

  if (error) {
    console.error("[moderateStoryAction]", error.code, error.message);
    return { ok: false, error: mapModerationError(error.message) };
  }

  invalidatePublicCaches(input.storyId);
  return { ok: true };
}

export async function resolveReportAction(input: {
  reportId: string;
  status: ReportStatus;
}): Promise<ModerationResult> {
  if (!input || typeof input.reportId !== "string" || !isUuid(input.reportId)) {
    return { ok: false, error: "That report could not be found." };
  }
  if (!REPORT_STATUSES.includes(input.status)) {
    return { ok: false, error: "Unknown report status." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  const { error } = await supabase.rpc("resolve_report", {
    p_report_id: input.reportId,
    p_status: input.status,
  });

  if (error) {
    console.error("[resolveReportAction]", error.code, error.message);
    return { ok: false, error: mapModerationError(error.message) };
  }

  revalidatePath("/admin");
  return { ok: true };
}
