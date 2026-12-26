"use server";

import { headers } from "next/headers";
import { revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { PROFANITY_STORY_ERROR } from "@/lib/profanity";
import { storySubmissionSchema, firstZodError } from "@/lib/validation";
import { hashSubmitter, extractClientIp } from "@/lib/security";
import {
  approximateCoords,
  findNearestPlace,
  findPlace,
  isWithinPhilippines,
  manualPlaceCity,
} from "@/lib/locations";
import { isBarangayInPlace, loadBarangayData } from "@/lib/barangays";

export type SubmitStoryResult =
  | { ok: true; id: string }
  | { ok: false; error: string; code?: "AUTH" | "ERROR" };

function mapError(message: string): { error: string; code: "AUTH" | "ERROR" } {
  if (message.includes("AUTH_REQUIRED") || message.includes("PROFILE_REQUIRED")) {
    return {
      error: "Create an account or sign in to share your story.",
      code: "AUTH",
    };
  }
  if (message.includes("RATE_LIMITED")) {
    return {
      error:
        "You've shared several stories in the last hour. Please take a breather and try again later.",
      code: "ERROR",
    };
  }
  if (message.includes("INVALID_MESSAGE")) {
    return {
      error: "Your story needs between 10 and 1,500 characters.",
      code: "ERROR",
    };
  }
  if (message.includes("CUSTOM_EMOTION_REQUIRED")) {
    return { error: "Name the feeling in a word or two.", code: "ERROR" };
  }
  if (message.includes("PROFANITY_BLOCKED")) {
    return { error: PROFANITY_STORY_ERROR, code: "ERROR" };
  }
  if (message.includes("LOCATION_REQUIRED")) {
    return {
      error: "Add a city, province, or approximate area before publishing.",
      code: "ERROR",
    };
  }
  if (message.includes("LOCATION_OUT_OF_BOUNDS")) {
    return {
      error: "LetItOut stories are only for places within the Philippines.",
      code: "ERROR",
    };
  }
  return {
    error: "We couldn't publish your story right now. Please try again in a moment.",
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

    const barangay = input.barangay?.trim() || null;
    if (barangay) {
      const barangays = await loadBarangayData();
      if (!isBarangayInPlace(barangays, barangay, place)) {
        return {
          ok: false,
          error: "Choose a valid barangay inside that city or municipality.",
          code: "ERROR",
        };
      }
    }

    city = manualPlaceCity(place.city, barangay);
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
        error: "LetItOut stories are only for places within the Philippines.",
        code: "ERROR",
      };
    }
    // Round to ~1.1 km precision before it ever touches the database.
    const approx = approximateCoords(input.latitude, input.longitude);
    const matched =
      input.city && input.province
        ? findPlace(input.city, input.province)
        : null;
    const isMatchedNearCoords =
      matched !== null &&
      Math.abs(matched.lat - approx.latitude) <= 0.5 &&
      Math.abs(matched.lng - approx.longitude) <= 0.5;
    const resolved = isMatchedNearCoords
      ? matched
      : findNearestPlace(approx.latitude, approx.longitude);
    city = resolved?.city ?? (input.city?.trim() || null);
    province = resolved?.province ?? (input.province?.trim() || null);
    latitude = approx.latitude;
    longitude = approx.longitude;
  }

  // Location is required for every submission. Both schema branches above
  // should already guarantee this, but never let a story through without one.
  if (
    !city ||
    !province ||
    latitude == null ||
    longitude == null
  ) {
    return {
      ok: false,
      error: "Add a city, province, or approximate area before publishing.",
      code: "ERROR",
    };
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

  // Sharing requires an account so every story has a storyteller page and
  // abuse can be limited. The database re-checks this via auth.uid().
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      error: "Create an account or sign in to share your story.",
      code: "AUTH",
    };
  }

  const requestHeaders = await headers();
  const submitterHash = hashSubmitter({
    ip: extractClientIp(requestHeaders),
    userAgent: requestHeaders.get("user-agent"),
    scope: "story",
  });

  const rpcArgs: Record<string, unknown> = {
    p_message: input.message,
    p_emotion: input.emotion,
    p_title: input.title?.trim() || null,
    p_custom_emotion: customEmotion,
    p_city: city,
    p_province: province,
    p_latitude: latitude,
    p_longitude: longitude,
    p_submitter_hash: submitterHash,
  };

  // Only send p_is_anonymous when needed so ordinary shares keep working
  // against the original 9-argument RPC until the anonymous migration is run.
  if (input.isAnonymous) {
    rpcArgs.p_is_anonymous = true;
  }

  let { data, error } = await supabase.rpc("submit_story", rpcArgs);

  // If both the 9-arg and 10-arg overloads exist in Postgres (PGRST203),
  // explicitly pass p_is_anonymous so PostgREST resolves the 10-arg version.
  if (error?.code === "PGRST203" && !("p_is_anonymous" in rpcArgs)) {
    ({ data, error } = await supabase.rpc("submit_story", {
      ...rpcArgs,
      p_is_anonymous: Boolean(input.isAnonymous),
    }));
  }

  if (error) {
    console.error("[submitStoryAction]", error.code, error.message);

    // Anonymous posting requires 0002_anonymous_stories.sql. If that migration
    // hasn't been applied yet, give a clear message instead of a generic error.
    if (
      input.isAnonymous &&
      (error.code === "PGRST202" ||
        error.message.includes("p_is_anonymous") ||
        error.message.includes("is_anonymous"))
    ) {
      return {
        ok: false,
        error:
          "Anonymous posting is temporarily unavailable. Try sharing with your username instead.",
        code: "ERROR",
      };
    }

    return { ok: false, ...mapError(error.message) };
  }

  // Stories are auto-approved on submission, so invalidate the cached public
  // data immediately: map, Explore, Random, story page, and profile pages.
  revalidateTag("stories", { expire: 0 });
  revalidateTag("profiles", { expire: 0 });

  return { ok: true, id: String(data) };
}
