"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import type { InboxMessage } from "@/lib/data/messages";
import { truncate } from "@/lib/format";
import { INBOX_COLUMNS, isMessagingUnavailable } from "@/lib/messaging";
import { createClient } from "@/lib/supabase/client";

interface UnreadMessagesValue {
  /** Number of unread replies across the signed-in owner's stories. */
  unreadCount: number;
  /** Latest `my_messages` snapshot (null until loaded or signed out). */
  inboxMessages: InboxMessage[] | null;
  /** Re-fetch immediately, e.g. after marking replies read or deleting one. */
  refresh: () => Promise<void>;
}

const UnreadMessagesContext = createContext<UnreadMessagesValue>({
  unreadCount: 0,
  inboxMessages: null,
  refresh: async () => {},
});

/** Unread notification state + live toast alerts for story owners. */
export function useUnreadMessages(): UnreadMessagesValue {
  return useContext(UnreadMessagesContext);
}

const POLL_INTERVAL_MS = 15_000;

/**
 * Watches the signed-in owner's notification view (`my_messages`) while they
 * use the app. New replies on any of their stories — including anonymous
 * stories — raise a toast and update unread badges. The first fetch is a
 * silent baseline so opening the app never floods the screen with old toasts.
 */
export function MessagesUnreadProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const pathnameRef = useRef(pathname);
  const routerRef = useRef(router);
  const refreshRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  const [unreadCount, setUnreadCount] = useState(0);
  const [inboxMessages, setInboxMessages] = useState<InboxMessage[] | null>(
    null,
  );

  const refresh = useCallback(() => refreshRef.current(), []);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const client = supabase;

    let cancelled = false;
    let inFlight = false;
    let currentUserId: string | null = null;
    let knownIds: Set<string> | null = null;
    let lastInboxSignature: string | null = null;

    function reset() {
      currentUserId = null;
      knownIds = null;
      lastInboxSignature = null;
      if (cancelled) return;
      setUnreadCount(0);
      setInboxMessages(null);
    }

    function notifyNew(fresh: InboxMessage[]) {
      const first = fresh[0];
      if (!first) return;
      // On /messages the live inbox list is the notification.
      if (pathnameRef.current.startsWith("/messages")) return;

      const storyLabel =
        first.story_title?.trim() ||
        (first.story_excerpt
          ? truncate(first.story_excerpt, 64)
          : "your story");
      const who =
        first.is_anonymous || !first.sender_username
          ? "Someone"
          : `@${first.sender_username}`;
      const count = fresh.length;
      const title =
        count === 1
          ? `New message from ${who}`
          : `${count} new messages on your stories`;
      const description =
        count === 1
          ? `On “${storyLabel}”`
          : `Latest from ${who} on “${storyLabel}”`;

      toast(title, {
        description,
        duration: 9000,
        action: {
          label: "Reply",
          onClick: () =>
            routerRef.current.push(`/messages?story=${first.story_id}`),
        },
      });
    }

    async function poll(force = false) {
      if (cancelled || inFlight) return;
      if (!force && document.visibilityState !== "visible") return;

      inFlight = true;
      try {
        const {
          data: { user },
        } = await client.auth.getUser();
        if (cancelled) return;

        if (!user) {
          reset();
          return;
        }

        if (currentUserId !== user.id) {
          currentUserId = user.id;
          knownIds = null;
          lastInboxSignature = null;
        }

        const { data, error } = await client
          .from("my_messages")
          .select(INBOX_COLUMNS)
          .order("created_at", { ascending: false })
          .limit(100);

        if (cancelled) return;

        if (error) {
          if (!isMessagingUnavailable(error)) {
            console.error(
              "[MessagesUnreadProvider]",
              error.code,
              error.message,
            );
          }
          return;
        }

        const rows = (data ?? []) as InboxMessage[];
        const signature = rows
          .map((row) => `${row.id}:${row.read_at ?? ""}`)
          .join("|");
        const nextUnread = rows.filter((row) => !row.read_at).length;
        const isBaseline = knownIds === null;

        if (isBaseline) {
          knownIds = new Set(rows.map((row) => row.id));
          lastInboxSignature = signature;
          setUnreadCount(nextUnread);
          setInboxMessages(rows);
          return;
        }

        const previousIds = knownIds ?? new Set<string>();
        const fresh = rows.filter(
          (row) => !row.read_at && !previousIds.has(row.id),
        );
        knownIds = new Set(rows.map((row) => row.id));
        setUnreadCount(nextUnread);

        if (signature !== lastInboxSignature) {
          lastInboxSignature = signature;
          setInboxMessages(rows);
        }

        if (fresh.length > 0) {
          notifyNew(fresh);
          routerRef.current.refresh();
        }
      } catch (error) {
        if (!cancelled) {
          console.error("[MessagesUnreadProvider]", error);
        }
      } finally {
        inFlight = false;
      }
    }

    refreshRef.current = () => poll(true);
    void poll(true);

    const interval = window.setInterval(() => {
      void poll(false);
    }, POLL_INTERVAL_MS);

    const onWake = () => {
      if (document.visibilityState === "visible") void poll(false);
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);

    const { data: subscription } = client.auth.onAuthStateChange((event) => {
      if (
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "USER_UPDATED"
      ) {
        // Defer so we never await another Supabase call inside this callback.
        window.setTimeout(() => {
          if (event === "SIGNED_OUT") reset();
          void poll(true);
        }, 0);
      }
    });

    return () => {
      cancelled = true;
      refreshRef.current = async () => {};
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
      subscription.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo(
    () => ({ unreadCount, inboxMessages, refresh }),
    [unreadCount, inboxMessages, refresh],
  );

  return (
    <UnreadMessagesContext.Provider value={value}>
      {children}
    </UnreadMessagesContext.Provider>
  );
}
