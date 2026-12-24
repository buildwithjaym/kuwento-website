"use client";

import { createBrowserClient } from "@supabase/ssr";
import {
  getSupabasePublishableKey,
  getSupabaseUrl,
  isSupabaseConfigured,
} from "@/lib/supabase/env";

/** Browser Supabase client (singleton). Returns null when unconfigured. */
export function createClient() {
  if (!isSupabaseConfigured()) return null;
  return createBrowserClient(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
  );
}
