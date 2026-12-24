"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { reportSchema, firstZodError } from "@/lib/validation";
import { hashSubmitter, extractClientIp } from "@/lib/security";
import { isUuid } from "@/lib/format";

export type SubmitReportResult = { ok: true } | { ok: false; error: string };

function mapError(message: string): string {
  if (message.includes("RATE_LIMITED")) {
    return "You've sent several reports in the last hour. Please try again later.";
  }
  if (message.includes("ALREADY_REPORTED")) {
    return "You've already reported this story. Our moderators will take a look.";
  }
  if (message.includes("STORY_NOT_AVAILABLE")) {
    return "This story is no longer available to report.";
  }
  return "We couldn't send your report right now. Please try again in a moment.";
}

export async function submitReportAction(raw: unknown): Promise<SubmitReportResult> {
  const parsed = reportSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }
  const { storyId, reason, details } = parsed.data;

  if (!isUuid(storyId)) {
    return { ok: false, error: "This story is no longer available to report." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Reporting is temporarily unavailable. Please try again soon.",
    };
  }

  const requestHeaders = await headers();
  const reporterHash = hashSubmitter({
    ip: extractClientIp(requestHeaders),
    userAgent: requestHeaders.get("user-agent"),
    scope: "report",
  });

  const { error } = await supabase.rpc("submit_report", {
    p_story_id: storyId,
    p_reason: reason,
    p_details: details?.trim() || null,
    p_reporter_hash: reporterHash,
  });

  if (error) {
    console.error("[submitReportAction]", error.code, error.message);
    return { ok: false, error: mapError(error.message) };
  }

  return { ok: true };
}
