import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export interface SessionProfile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  is_admin: boolean;
  created_at: string;
}

/**
 * Returns the signed-in auth user + profile (or null). Reading cookies happens
 * at request time, so call this from pages with `instant = false` or inside a
 * Suspense boundary.
 */
export const getSessionProfile = cache(
  async (): Promise<{ userId: string; email: string | null; profile: SessionProfile | null } | null> => {
    const supabase = await createClient();
    if (!supabase) return null;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, username, display_name, bio, is_admin, created_at")
      .eq("id", user.id)
      .maybeSingle();

    return {
      userId: user.id,
      email: user.email ?? null,
      profile: (profile as SessionProfile | null) ?? null,
    };
  },
);
