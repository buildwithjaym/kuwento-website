"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export interface ViewerState {
  /** True once the initial session lookup has finished. */
  ready: boolean;
  /** The signed-in viewer's public username, or null when signed out. */
  username: string | null;
}

const SIGNED_OUT: ViewerState = { ready: true, username: null };

/**
 * Lightweight client-side session reader for interactive touches like the
 * public thread composer. Pages that already know the session on the server
 * don't need this; the map and story pages stay cacheable and resolve the
 * viewer here instead.
 */
export function useViewer(): ViewerState {
  const [viewer, setViewer] = useState<ViewerState>({
    ready: false,
    username: null,
  });

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      let cancelled = false;
      queueMicrotask(() => {
        if (!cancelled) setViewer(SIGNED_OUT);
      });
      return () => {
        cancelled = true;
      };
    }

    let active = true;

    async function load() {
      try {
        const {
          data: { user },
        } = await supabase!.auth.getUser();

        if (!user) {
          if (active) setViewer(SIGNED_OUT);
          return;
        }

        const { data } = await supabase!
          .from("profiles")
          .select("username")
          .eq("id", user.id)
          .maybeSingle();

        const username =
          typeof (data as { username?: unknown } | null)?.username === "string"
            ? (data as { username: string }).username
            : null;

        if (active) setViewer({ ready: true, username });
      } catch {
        if (active) setViewer(SIGNED_OUT);
      }
    }

    load();

    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "USER_UPDATED"
      ) {
        load();
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  return viewer;
}
