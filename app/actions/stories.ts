"use server";

import { headers } from "next/headers";
import { revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { storySubmissionSchema, firstZodError } from "@/lib/validation";
import { hashSubmitter, extractClientIp } from "@/lib/security";
import {
  approximateCoords,
  findNearestPlace,
  findPlace,
  isWithinPhilippines,
} from "@/lib/locations";

export type SubmitStoryResult =
  | { ok: true; id: string }
  | { ok: false; error: string; code?: "AUTH" | "ERROR" };

function mapError(message: string): { error: string; code: "AUTH" | "ERROR" } {
  if (message.includes("AUTH_REQUIRED") || message.includes("PROFILE_REQUIRED")) {
    return {
      error: "Create an account or sign in to share your kwento.",
      code: "AUTH",
    };
  }
  if (message.includes("RATE_LIMITED")) {
    return {
      error:
        "You've shared several kwentos in the last hour. Please take a breather and try again later.",
      code: "ERROR",
    };
  }
  if (message.includes("INVALID_MESSAGE")) {
    return {
      error: "Your kwento needs between 10 and 1,500 characters.",
      code: "ERROR",
    };
  }
  if (message.includes("CUSTOM_EMOTION_REQUIRED")) {
    return { error: "Name the feeling in a word or two.", code: "ERROR" };
  }
  if (message.includes("LOCATION_OUT_OF_BOUNDS")) {
    return {
      error: "KWENTO stories are only for places within the Philippines.",
      code: "ERROR",
    };
  }
  return {
    error: "We couldn't publish your kwento right now. Please try again in a moment.",
    code: "ERROR",
  };
}

export async function submitStoryAction(raw: unknown): Promise<SubmitStoryResult> {
  const parsed = storySubmissionSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error), code: "ERROR" };
  }
  const input = parsed.data;

  // Never trust client-supplied coordinates or labels: resolve them server-side.
  let city: string | null = null;
  let province: string | null = null;
  let latitude: number | null = null;
  let longitude: number | null = null;

  if (input.locationMode === "manual") {
    const place = findPlace(input.city ?? "", input.province ?? "");
    if (!place) {
      return { ok: false, error: "Choose a valid city or province.", code: "ERROR" };
    }
    city = place.city;
    province = place.province;
    latitude = place.lat;
    longitude = place.lng;
  } else if (input.locationMode === "approximate") {
    if (input.latitude == null || input.longitude == null) {
      return {
        ok: false,
        error: "Share your approximate location first, or choose a place.",
        code: "ERROR",
      };
    }
    if (!isWithinPhilippines(input.latitude, input.longitude)) {
      return {
        ok: false,
        error: "KWENTO stories are only for places within the Philippines.",
        code: "ERROR",
      };
    }
    // Round to ~1.1 km precision before it ever touches the database.
    const approx = approximateCoords(input.latitude, input.longitude);
    const nearest = findNearestPlace(approx.latitude, approx.longitude);
    city = nearest?.city ?? null;
    province = nearest?.province ?? null;
    latitude = approx.latitude;
    longitude = approx.longitude;
  }

  const customEmotion =
    input.emotion === "other" ? (input.customEmotion?.trim() || null) : null;

  const supabase = await createClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Sharing is temporarily unavailable. Please try again soon.",
      code: "ERROR",
    };
  }

  // Sharing requires an account so every kwento has a storyteller page and
  // abuse can be limited. The database re-checks this via auth.uid().
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      error: "Create an account or sign in to share your kwento.",
      code: "AUTH",
    };
  }

  const requestHeaders = await headers();
  const submitterHash = hashSubmitter({
    ip: extractClientIp(requestHeaders),
    userAgent: requestHeaders.get("user-agent"),
    scope: "story",
  });

  const { data, error } = await supabase.rpc("submit_story", {
    p_message: input.message,
    p_emotion: input.emotion,
    p_title: input.title?.trim() || null,
    p_custom_emotion: customEmotion,
    p_city: city,
    p_province: province,
    p_latitude: latitude,
    p_longitude: longitude,
    p_submitter_hash: submitterHash,
  });

  if (error) {
    console.error("[submitStoryAction]", error.code, error.message);
    return { ok: false, ...mapError(error.message) };
  }

  // Stories are auto-approved on submission, so invalidate the cached public
  // data immediately: map, Explore, Random, story page, and profile pages.
  revalidateTag("stories", { expire: 0 });
  revalidateTag("profiles", { expire: 0 });

  return { ok: true, id: String(data) };
}
