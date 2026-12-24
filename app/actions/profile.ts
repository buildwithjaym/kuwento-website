"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { firstZodError, profileUpdateSchema } from "@/lib/validation";

export type UpdateProfileResult =
  | { ok: true; username: string }
  | { ok: false; error: string };

export async function updateProfileAction(
  raw: unknown,
): Promise<UpdateProfileResult> {
  const parsed = profileUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }
  const { username, displayName, bio } = parsed.data;

  const supabase = await createClient();
  if (!supabase) {
    return { ok: false, error: "Settings are temporarily unavailable." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in first." };

  // Friendly availability check (the unique index is the real guard).
  const { data: existing } = await supabase
    .from("public_profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (existing && existing.id !== user.id) {
    return { ok: false, error: "That username is already taken. Try another one." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      username,
      display_name: displayName?.trim() || null,
      bio: bio?.trim() || null,
    })
    .eq("id", user.id);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "That username is already taken. Try another one." };
    }
    console.error("[updateProfileAction]", error.code, error.message);
    return { ok: false, error: "We couldn't save your profile. Please try again." };
  }

  // Cached public views include usernames and story counts — refresh them.
  revalidateTag("profiles", { expire: 0 });
  revalidateTag("stories", { expire: 0 });
  revalidatePath("/more/settings");

  return { ok: true, username };
}
