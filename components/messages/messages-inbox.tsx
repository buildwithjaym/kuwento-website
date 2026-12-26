"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import {
  CheckCheck,
  EyeOff,
  Inbox,
  Loader2,
  Lock,
  MessageCircle,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  markMessagesReadAction,
  markStoryMessagesReadAction,
} from "@/app/actions/messages";
import { MessagesChat } from "@/components/messages/messages-chat";
import { useUnreadMessages } from "@/components/messages/messages-unread-provider";
import { TimeAgo } from "@/components/story/time-ago";
import type { InboxMessage } from "@/lib/data/messages";
import { truncate } from "@/lib/format";
import { cn } from "@/lib/utils";

interface MessagesInboxProps {
  initialMessages: InboxMessage[];
  viewerUsername: string;
  initialStoryId?: string | null;
}

interface Conversation {
  storyId: string;
  messages: InboxMessage[];
  latest: InboxMessage;
  unreadCount: number;
  legacyNotes: InboxMessage[];
  storyLabel: string;
}

type InboxFilter = "all" | "unread";

/**
 * Story-owner reply inbox, built like a chat app. Notifications from other
 * people are grouped into one conversation per story; opening a conversation
 * loads the full public thread, lets the owner reply (username or anonymous),
 * removes replies, and marks only that conversation as read. Unread counts and
 * previews come live from MessagesUnreadProvider; the chat itself gets instant
 * updates over Realtime with polling as a fallback.
 */
export function MessagesInbox({
  initialMessages,
  viewerUsername,
  initialStoryId = null,
}: MessagesInboxProps) {
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [query, setQuery] = useState("");
  const [activeStoryId, setActiveStoryId] = useState<string | null>(
    initialStoryId,
  );
  const [readOverrides, setReadOverrides] = useState<Record<string, string>>(
    {},
  );
  const [deletedIds, setDeletedIds] = useState<Set<string>>(
    () => new Set<string>(),
  );
  const [isPending, startTransition] = useTransition();
  const markingRef = useRef<Set<string>>(new Set());
  const { inboxMessages, refresh: refreshUnread } = useUnreadMessages();

  // The provider poll is the live source of truth. Local optimistic
  // reads/deletes sit on top until the next provider refresh catches up.
  const baseMessages = inboxMessages ?? initialMessages;
  const messages = useMemo(
    () =>
      baseMessages
        .filter((message) => !deletedIds.has(message.id))
        .map((message) => {
          const readAt = readOverrides[message.id];
          return !message.read_at && readAt
            ? { ...message, read_at: readAt }
            : message;
        })
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [baseMessages, deletedIds, readOverrides],
  );

  const unreadCount = useMemo(
    () => messages.filter((message) => !message.read_at).length,
    [messages],
  );

  const conversations = useMemo<Conversation[]>(
    () =>
      Array.from(
        messages.reduce((groups, message) => {
          const group = groups.get(message.story_id);
          if (group) group.push(message);
          else groups.set(message.story_id, [message]);
          return groups;
        }, new Map<string, InboxMessage[]>()),
      )
        .map(([storyId, items]) => {
          const sorted = [...items].sort((a, b) =>
            b.created_at.localeCompare(a.created_at),
          );
          const latest = sorted[0];
          if (!latest) return null;

          const storyLabel =
            latest.story_title?.trim() ||
            (latest.story_excerpt
              ? truncate(latest.story_excerpt, 64)
              : "Your story");

          return {
            storyId,
            messages: sorted,
            latest,
            unreadCount: sorted.filter((message) => !message.read_at).length,
            legacyNotes: sorted.filter((message) => !message.is_public),
            storyLabel,
          } satisfies Conversation;
        })
        .filter((conversation): conversation is Conversation =>
          Boolean(conversation),
        )
        .sort((a, b) => b.latest.created_at.localeCompare(a.latest.created_at)),
    [messages],
  );

  const visibleConversations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations.filter((conversation) => {
      if (filter === "unread" && conversation.unreadCount === 0) return false;
      if (!q) return true;
      return conversation.messages.some((message) =>
        `${message.body} ${message.sender_username ?? "anonymous"} ${
          message.story_title ?? ""
        } ${message.story_excerpt ?? ""}`
          .toLowerCase()
          .includes(q),
      );
    });
  }, [conversations, filter, query]);

  const activeConversation =
    conversations.find((conversation) => conversation.storyId === activeStoryId) ??
    null;

  const markConversationRead = useCallback(
    async (storyId: string, messageIds: string[]) => {
      if (markingRef.current.has(storyId)) return;
      markingRef.current.add(storyId);
      try {
        const result = await markStoryMessagesReadAction(storyId);
        if (result.ok) {
          if ((result.count ?? 0) > 0 && messageIds.length > 0) {
            const now = new Date().toISOString();
            setReadOverrides((current) => {
              const next = { ...current };
              for (const id of messageIds) {
                if (!next[id]) next[id] = now;
              }
              return next;
            });
          }
          await refreshUnread();
        }
      } finally {
        markingRef.current.delete(storyId);
      }
    },
    [refreshUnread],
  );

  // Opening a conversation marks just that story's notifications as read after
  // a short beat, so its unread highlight is still visible for a moment.
  useEffect(() => {
    if (!activeStoryId) return;
    const conversation = conversations.find(
      (item) => item.storyId === activeStoryId,
    );
    if (!conversation || conversation.unreadCount === 0) return;

    const unreadIds = conversation.messages
      .filter((message) => !message.read_at)
      .map((message) => message.id);

    const timer = window.setTimeout(() => {
      void markConversationRead(activeStoryId, unreadIds);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [activeStoryId, conversations, markConversationRead]);

  function markAllRead() {
    if (unreadCount === 0 || isPending) return;
    const unreadIds = messages
      .filter((message) => !message.read_at)
      .map((message) => message.id);

    startTransition(async () => {
      const result = await markMessagesReadAction();
      if (result.ok) {
        const now = new Date().toISOString();
        setReadOverrides((current) => {
          const next = { ...current };
          for (const id of unreadIds) {
            if (!next[id]) next[id] = now;
          }
          return next;
        });
        toast.success("All caught up");
        await refreshUnread();
      } else {
        toast.error(result.error);
      }
    });
  }

  function openConversation(storyId: string) {
    setActiveStoryId(storyId);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/messages?story=${storyId}`);
    }
  }

  function closeConversation() {
    setActiveStoryId(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/messages");
    }
  }

  function handleMessageDeleted(id: string) {
    setDeletedIds((current) => new Set(current).add(id));
  }

  return (
    <div>
      {/* Hero stays visible on desktop; on mobile it steps aside for the chat. */}
      <header className={cn("mt-4", activeStoryId && "hidden md:block")}>
        <p className="text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
          Your story activity
        </p>
        <h2 className="mt-1.5 font-display text-[28px] leading-[1.1] font-medium tracking-tight text-cream sm:text-4xl">
          Replies on your stories.
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ash">
          Tap a conversation to reply like a chat. Replies stay public on the
          story thread; only you get notified here.{" "}
          <Link
            href={`/${viewerUsername}`}
            className="font-semibold text-gold/90 underline-offset-4 hover:text-gold hover:underline"
          >
            @{viewerUsername}
          </Link>
          {unreadCount > 0 ? (
            <>
              {" "}
              <span className="font-semibold text-cream">
                {unreadCount} unread.
              </span>
            </>
          ) : null}
        </p>
      </header>

      <div
        className={cn(
          "mt-5 grid gap-4 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]",
          activeStoryId && "mt-3 md:mt-5",
        )}
      >
        {/* Conversation list */}
        <section
          aria-label="Conversations"
          className={cn(
            "surface-card flex min-h-0 flex-col overflow-hidden rounded-3xl md:max-h-[min(72dvh,650px)]",
            activeStoryId && "hidden md:flex",
          )}
        >
          <div className="shrink-0 border-b border-white/[0.06] p-3 sm:p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full border border-white/10 bg-white/[0.03] p-0.5 text-[11px] font-semibold">
                {(
                  [
                    { value: "all" as const, label: `All (${conversations.length})` },
                    { value: "unread" as const, label: `Unread (${unreadCount})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setFilter(item.value)}
                    aria-pressed={filter === item.value}
                    className={cn(
                      "rounded-full px-3 py-1.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                      filter === item.value
                        ? "bg-gold text-ink shadow-[0_6px_16px_-8px_rgba(255,198,41,0.85)]"
                        : "text-ash hover:text-cream",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={markAllRead}
                disabled={unreadCount === 0 || isPending}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/[0.08] px-3 py-1.5 text-[11px] font-semibold text-gold transition-all outline-none hover:border-gold/60 hover:bg-gold/[0.14] focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/[0.02] disabled:text-ash/50"
              >
                {isPending ? (
                  <Loader2 aria-hidden className="size-3.5 animate-spin" />
                ) : (
                  <CheckCheck aria-hidden className="size-3.5" />
                )}
                Mark all read
              </button>
            </div>

            <div className="relative mt-2.5">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ash/70"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search replies or @username"
                aria-label="Search conversations"
                className="h-10 w-full rounded-full border border-white/[0.08] bg-[#121214] pr-9 pl-9 text-[13px] text-cream placeholder:text-ash/45 outline-none transition-colors focus:border-gold/50 focus:ring-2 focus:ring-gold/20"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 grid size-6 -translate-y-1/2 place-items-center rounded-full text-ash transition-colors hover:bg-white/[0.06] hover:text-cream"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {visibleConversations.length > 0 ? (
              <ul className="divide-y divide-white/[0.05]">
                {visibleConversations.map((conversation) => {
                  const active = activeStoryId === conversation.storyId;
                  const unread = conversation.unreadCount > 0;
                  const sender = conversation.latest.is_anonymous
                    ? null
                    : conversation.latest.sender_username;
                  const legacyOnly = conversation.messages.every(
                    (message) => !message.is_public,
                  );

                  return (
                    <li key={conversation.storyId}>
                      <button
                        type="button"
                        onClick={() => openConversation(conversation.storyId)}
                        aria-current={active ? "true" : undefined}
                        className={cn(
                          "group relative flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors outline-none hover:bg-white/[0.035] focus-visible:bg-white/[0.045]",
                          active && "bg-gold/[0.08]",
                          !active && unread && "bg-gold/[0.025]",
                        )}
                      >
                        {active ? (
                          <span
                            aria-hidden
                            className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-gold shadow-[0_0_10px_rgba(255,198,41,0.8)]"
                          />
                        ) : null}

                        <span
                          className={cn(
                            "relative grid size-11 shrink-0 place-items-center rounded-full border font-display text-[15px] font-bold",
                            sender
                              ? "border-gold/30 bg-gradient-to-br from-gold/20 to-gold/[0.06] text-gold"
                              : "border-white/10 bg-white/[0.04] text-ash",
                          )}
                        >
                          {legacyOnly ? (
                            <Lock aria-hidden className="size-[18px]" />
                          ) : sender ? (
                            sender.charAt(0).toUpperCase()
                          ) : (
                            <EyeOff aria-hidden className="size-[18px]" />
                          )}
                          {unread ? (
                            <span className="absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gold px-1 text-[10px] leading-none font-extrabold text-ink shadow-[0_4px_12px_-2px_rgba(255,198,41,0.9)] ring-2 ring-[#141416]">
                              {conversation.unreadCount > 9
                                ? "9+"
                                : conversation.unreadCount}
                            </span>
                          ) : null}
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span
                              className={cn(
                                "truncate text-[13.5px] leading-snug",
                                unread
                                  ? "font-bold text-cream"
                                  : "font-semibold text-cream/85",
                              )}
                            >
                              {sender
                                ? `@${sender}`
                                : legacyOnly
                                  ? "Private note"
                                  : "Anonymous"}
                            </span>
                            <span className="shrink-0 text-[10.5px] text-ash/75">
                              <TimeAgo iso={conversation.latest.created_at} />
                            </span>
                          </span>
                          <span className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-gold/85">
                            <MessageCircle
                              aria-hidden
                              className="size-3 shrink-0"
                            />
                            <span className="truncate">
                              {conversation.storyLabel}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "mt-0.5 block truncate text-[12px] leading-relaxed",
                              unread ? "text-cream/85" : "text-ash",
                            )}
                          >
                            {conversation.latest.body}
                          </span>
                        </span>

                        {unread ? (
                          <span
                            aria-hidden
                            className="ml-1 size-2 shrink-0 rounded-full bg-gold shadow-[0_0_10px_2px_rgba(255,198,41,0.6)]"
                          />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : conversations.length === 0 ? (
              <div className="px-5 py-9 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
                  <Inbox aria-hidden className="size-6" />
                </div>
                <p className="mt-3 font-display text-xl leading-snug text-cream">
                  No messages yet.
                </p>
                <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-ash">
                  When someone replies on one of your story threads,
                  you&apos;ll see it here — even on anonymous stories. Tap it
                  to chat back.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Link
                    href="/my-kwentos"
                    className="inline-flex items-center rounded-full bg-gold px-4 py-2 text-xs font-bold text-ink transition-all hover:brightness-105"
                  >
                    See your stories
                  </Link>
                  <Link
                    href="/explore"
                    className="inline-flex items-center rounded-full border border-white/12 bg-white/[0.03] px-4 py-2 text-xs font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
                  >
                    Explore stories
                  </Link>
                </div>
              </div>
            ) : (
              <div className="px-5 py-9 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
                  {filter === "unread" && !query ? (
                    <CheckCheck aria-hidden className="size-6" />
                  ) : (
                    <Search aria-hidden className="size-5" />
                  )}
                </div>
                <p className="mt-3 font-display text-xl leading-snug text-cream">
                  {filter === "unread" && !query
                    ? "No unread messages."
                    : "No conversations match."}
                </p>
                <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-ash">
                  {filter === "unread" && !query
                    ? "You're all caught up. Switch to All to see earlier replies on your stories."
                    : "Try another name, word, or story title."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                  className="mt-4 inline-flex items-center rounded-full border border-gold/35 bg-gold/10 px-5 py-2 text-xs font-bold text-gold transition-all outline-none hover:bg-gold/15 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
                >
                  Show all messages
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Chat pane */}
        <div className={cn("min-w-0", !activeStoryId && "hidden md:block")}>
          {activeStoryId ? (
            <MessagesChat
              key={activeStoryId}
              storyId={activeStoryId}
              storyTitle={activeConversation?.latest.story_title ?? null}
              storyExcerpt={activeConversation?.latest.story_excerpt ?? null}
              legacyNotes={activeConversation?.legacyNotes ?? []}
              viewerUsername={viewerUsername}
              onBack={closeConversation}
              onMessageDeleted={handleMessageDeleted}
            />
          ) : (
            <div className="surface-card hidden h-[min(72dvh,650px)] min-h-[520px] flex-col items-center justify-center rounded-3xl px-6 text-center md:flex">
              <div className="grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
                <MessageCircle aria-hidden className="size-7" />
              </div>
              <p className="mt-4 font-display text-xl leading-snug text-cream">
                Select a conversation.
              </p>
              <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-ash">
                Pick a reply on the left to open its story thread, chat back in
                real time, or remove a message.
              </p>
            </div>
          )}
        </div>
      </div>

      <p className="mt-6 flex items-start justify-center gap-1.5 px-2 text-center text-[11px] leading-relaxed text-ash/70">
        <Lock aria-hidden className="mt-0.5 size-3 shrink-0 text-gold/70" />
        Replies live in public threads on your stories. This inbox is only your
        private notification list — opening a chat marks just that conversation
        read, and blocked or hurtful words are never posted.
      </p>
    </div>
  );
}
