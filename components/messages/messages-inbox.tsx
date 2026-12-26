"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCheck,
  EyeOff,
  Inbox,
  Loader2,
  Lock,
  Mail,
  MailOpen,
  MessageCircle,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteMessageAction,
  markMessagesReadAction,
} from "@/app/actions/messages";
import { useUnreadMessages } from "@/components/messages/messages-unread-provider";
import { TimeAgo } from "@/components/story/time-ago";
import type { InboxMessage } from "@/lib/data/messages";
import { truncate } from "@/lib/format";
import { cn } from "@/lib/utils";

interface MessagesInboxProps {
  initialMessages: InboxMessage[];
}

type InboxFilter = "all" | "unread";

/**
 * The signed-in storyteller's reply notifications. Messages on stories live
 * in public threads anyone can read and reply to; this inbox is a private
 * heads-up for the story owner only. Anonymous senders — and replies on
 * anonymous stories — never reveal identities here.
 */
export function MessagesInbox({ initialMessages }: MessagesInboxProps) {
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [isPending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [readOverrides, setReadOverrides] = useState<Record<string, string>>(
    {},
  );
  const [deletedIds, setDeletedIds] = useState<Set<string>>(
    () => new Set<string>(),
  );
  const autoMarkedRef = useRef(false);
  const { inboxMessages, refresh: refreshUnread } = useUnreadMessages();

  // The provider poll is the live source of truth (new replies, deletes and
  // reads made in another tab). Local optimistic reads/deletes sit on top.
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
        }),
    [baseMessages, deletedIds, readOverrides],
  );

  const unreadCount = useMemo(
    () => messages.filter((message) => !message.read_at).length,
    [messages],
  );
  const visibleMessages = useMemo(
    () =>
      filter === "unread"
        ? messages.filter((message) => !message.read_at)
        : messages,
    [messages, filter],
  );

  // Opening the inbox quietly marks everything as read after a beat, so the
  // unread highlight is still visible for a moment before settling.
  useEffect(() => {
    if (autoMarkedRef.current || unreadCount === 0) return;
    autoMarkedRef.current = true;
    const timer = window.setTimeout(() => {
      startTransition(async () => {
        const result = await markMessagesReadAction();
        if (result.ok) {
          const now = new Date().toISOString();
          setReadOverrides((current) => {
            const next = { ...current };
            for (const message of messages) {
              if (!message.read_at) next[message.id] = now;
            }
            return next;
          });
          await refreshUnread();
        }
      });
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [unreadCount, messages, refreshUnread]);

  function markAllRead() {
    if (unreadCount === 0 || isPending) return;
    autoMarkedRef.current = true;
    startTransition(async () => {
      const result = await markMessagesReadAction();
      if (result.ok) {
        const now = new Date().toISOString();
        setReadOverrides((current) => {
          const next = { ...current };
          for (const message of messages) {
            if (!message.read_at) next[message.id] = now;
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

  function removeMessage(message: InboxMessage) {
    if (isPending || deletingId) return;
    const id = message.id;
    setDeletingId(id);
    startTransition(async () => {
      const result = await deleteMessageAction(id);
      setDeletingId(null);
      if (result.ok) {
        setDeletedIds((current) => new Set(current).add(id));
        toast.success(
          message.is_public
            ? "Message deleted from the thread"
            : "Private note deleted",
        );
        await refreshUnread();
        return;
      }
      if (result.error.toLowerCase().includes("already deleted")) {
        setDeletedIds((current) => new Set(current).add(id));
        await refreshUnread();
        return;
      }
      toast.error(result.error);
    });
  }

  return (
    <div>
      {/* Summary + controls */}
      <div className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3 sm:gap-3">
        <div className="inline-flex rounded-full border border-white/10 bg-white/[0.03] p-0.5 text-[11px] font-semibold">
          {(
            [
              { value: "all" as const, label: `All (${messages.length})` },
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

        <p className="inline-flex items-center gap-1.5 text-[11px] text-ash">
          <Lock aria-hidden className="size-3.5 text-gold/80" />
          Only you get these notifications
        </p>

        <button
          type="button"
          onClick={markAllRead}
          disabled={unreadCount === 0 || isPending}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/[0.08] px-3.5 py-2 text-[11px] font-semibold text-gold transition-all outline-none hover:border-gold/60 hover:bg-gold/[0.14] focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/[0.02] disabled:text-ash/50"
        >
          {isPending && deletingId === null ? (
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
          ) : (
            <CheckCheck aria-hidden className="size-3.5" />
          )}
          Mark all as read
        </button>
      </div>

      {/* List */}
      <section className="mt-5" aria-label="Notifications about your stories">
        {visibleMessages.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {visibleMessages.map((message, index) => {
              const anonymous = Boolean(
                message.is_anonymous || !message.sender_username,
              );
              const legacy = message.is_public === false;
              const unread = !message.read_at;
              const sender = anonymous ? null : message.sender_username;
              const storyLabel =
                message.story_title?.trim() ||
                (message.story_excerpt
                  ? truncate(message.story_excerpt, 70)
                  : "Your story");

              return (
                <li
                  key={message.id}
                  className="animate-rise"
                  style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
                >
                  <article
                    className={cn(
                      "surface-card relative rounded-2xl p-4 transition-colors sm:p-5",
                      unread && "border-gold/35 bg-gold/[0.05]",
                    )}
                  >
                    {unread ? (
                      <span
                        aria-hidden
                        className="absolute top-4 right-4 size-2 rounded-full bg-gold shadow-[0_0_12px_2px_rgba(255,198,41,0.7)]"
                      />
                    ) : null}

                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-full border",
                          anonymous
                            ? "border-white/10 bg-white/[0.04] text-ash"
                            : "border-gold/30 bg-gold/10 text-gold",
                        )}
                      >
                        {anonymous ? (
                          <EyeOff className="size-[18px]" />
                        ) : (
                          <Mail className="size-[18px]" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1 pr-5">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          {sender ? (
                            <Link
                              href={`/${sender}`}
                              className="truncate text-sm font-bold text-cream transition-colors hover:text-gold"
                            >
                              @{sender}
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-cream">
                              Anonymous
                              <EyeOff
                                aria-hidden
                                className="size-3.5 text-gold/70"
                              />
                            </span>
                          )}
                          <span className="text-[11px] text-ash">
                            {legacy
                              ? "sent you a private note"
                              : "posted on your story"}
                          </span>
                          <span className="ml-auto shrink-0 text-[11px] text-ash/80">
                            <TimeAgo
                              iso={message.created_at}
                              withTime
                            />
                          </span>
                        </div>

                        <p className="mt-2.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-cream/95">
                          {message.body}
                        </p>

                        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
                          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11px] text-ash">
                            <MessageCircle
                              aria-hidden
                              className="size-3.5 shrink-0 text-gold/80"
                            />
                            <span className="truncate">
                              {legacy
                                ? "Private note from before public threads"
                                : "On your story: "}
                              {!legacy ? (
                                <span className="font-semibold text-cream/85">
                                  {storyLabel}
                                </span>
                              ) : null}
                            </span>
                          </span>

                          <Link
                            href={
                              legacy
                                ? `/story/${message.story_id}`
                                : `/story/${message.story_id}#thread`
                            }
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold text-gold underline-offset-4 transition-colors outline-none hover:text-gold hover:underline focus-visible:ring-2 focus-visible:ring-gold/70"
                          >
                            {legacy ? "View story" : "Open thread"}
                            <ArrowUpRight aria-hidden className="size-3.5" />
                          </Link>

                          <button
                            type="button"
                            onClick={() => removeMessage(message)}
                            disabled={isPending}
                            aria-label={`Delete ${legacy ? "private note" : "message from thread"} from ${sender ? `@${sender}` : "an anonymous sender"}`}
                            title={
                              legacy
                                ? "Delete private note"
                                : "Delete from public thread"
                            }
                            className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.02] px-3 py-1.5 text-[11px] font-semibold text-ash transition-all outline-none hover:border-red-400/40 hover:bg-red-400/10 hover:text-red-200 focus-visible:ring-2 focus-visible:ring-red-400/60 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {deletingId === message.id ? (
                              <Loader2
                                aria-hidden
                                className="size-3.5 animate-spin"
                              />
                            ) : (
                              <Trash2 aria-hidden className="size-3.5" />
                            )}
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        ) : messages.length > 0 && filter === "unread" ? (
          <div className="surface-card animate-rise mt-2 rounded-3xl px-6 py-10 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
              <MailOpen aria-hidden className="size-6" />
            </div>
            <p className="mt-4 font-display text-xl leading-snug text-cream">
              No unread messages.
            </p>
            <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-ash">
              You&apos;re all caught up. Switch to All to see earlier replies
              on your stories again.
            </p>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-gold/10 px-5 py-2.5 text-xs font-bold text-gold transition-all outline-none hover:bg-gold/15 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
            >
              Show all messages
            </button>
          </div>
        ) : (
          <div className="surface-card animate-rise mt-2 rounded-3xl px-6 py-10 text-center">
            <div className="mx-auto grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
              <Inbox aria-hidden className="size-7" />
            </div>
            <p className="mt-4 font-display text-xl leading-snug text-cream">
              No messages yet.
            </p>
            <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-ash">
              When someone replies on one of your story threads, you&apos;ll
              get a notification here — even on anonymous stories. The
              conversation itself stays public on the story.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/my-kwentos"
                className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2.5 text-xs font-bold text-ink transition-all hover:brightness-105"
              >
                See your stories
              </Link>
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-5 py-2.5 text-xs font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
              >
                Explore stories
              </Link>
            </div>
          </div>
        )}
      </section>

      <p className="mt-6 flex items-start justify-center gap-1.5 px-2 text-center text-[11px] leading-relaxed text-ash/70">
        <Lock aria-hidden className="mt-0.5 size-3 shrink-0 text-gold/70" />
        Replies live in public threads on your stories. This inbox is only your
        private notification list — blocked or hurtful words are never posted.
      </p>
    </div>
  );
}
