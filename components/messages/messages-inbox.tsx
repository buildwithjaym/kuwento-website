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
import { TimeAgo } from "@/components/story/time-ago";
import type { InboxMessage } from "@/lib/data/messages";
import { truncate } from "@/lib/format";
import { cn } from "@/lib/utils";

interface MessagesInboxProps {
  initialMessages: InboxMessage[];
  viewerUsername: string;
}

type InboxFilter = "all" | "unread";

/**
 * The signed-in storyteller's private inbox. Messages are one-to-one notes
 * sent from a story on the map or a story page; nobody else can read them.
 * Anonymous senders appear without a username.
 */
export function MessagesInbox({
  initialMessages,
  viewerUsername,
}: MessagesInboxProps) {
  const [messages, setMessages] = useState(initialMessages);
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [isPending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const autoMarkedRef = useRef(false);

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
          setMessages((current) =>
            current.map((message) =>
              message.read_at ? message : { ...message, read_at: now },
            ),
          );
        }
      });
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [unreadCount]);

  function markAllRead() {
    if (unreadCount === 0 || isPending) return;
    autoMarkedRef.current = true;
    startTransition(async () => {
      const result = await markMessagesReadAction();
      if (result.ok) {
        const now = new Date().toISOString();
        setMessages((current) =>
          current.map((message) =>
            message.read_at ? message : { ...message, read_at: now },
          ),
        );
        toast.success("All caught up");
      } else {
        toast.error(result.error);
      }
    });
  }

  function removeMessage(id: string) {
    if (isPending || deletingId) return;
    setDeletingId(id);
    startTransition(async () => {
      const result = await deleteMessageAction(id);
      setDeletingId(null);
      if (result.ok) {
        setMessages((current) =>
          current.filter((message) => message.id !== id),
        );
        toast.success("Message deleted");
        return;
      }
      if (result.error.toLowerCase().includes("already deleted")) {
        setMessages((current) =>
          current.filter((message) => message.id !== id),
        );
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
          Only @{viewerUsername} can read these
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
      <section className="mt-5" aria-label="Private messages">
        {visibleMessages.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {visibleMessages.map((message, index) => {
              const anonymous = Boolean(
                message.is_anonymous || !message.sender_username,
              );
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
                            sent you a private message
                          </span>
                          <span className="ml-auto shrink-0 text-[11px] text-ash/80">
                            <TimeAgo
                              iso={message.created_at}
                              withTime
                            />
                          </span>
                        </div>

                        <p className="mt-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-cream/95">
                          {message.body}
                        </p>

                        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
                          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11px] text-ash">
                            <MessageCircle
                              aria-hidden
                              className="size-3.5 shrink-0 text-gold/80"
                            />
                            <span className="truncate">
                              About your story:{" "}
                              <span className="font-semibold text-cream/85">
                                {storyLabel}
                              </span>
                            </span>
                          </span>

                          <Link
                            href={`/story/${message.story_id}`}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold text-gold underline-offset-4 transition-colors outline-none hover:text-gold hover:underline focus-visible:ring-2 focus-visible:ring-gold/70"
                          >
                            View story
                            <ArrowUpRight aria-hidden className="size-3.5" />
                          </Link>

                          <button
                            type="button"
                            onClick={() => removeMessage(message.id)}
                            disabled={isPending}
                            aria-label={`Delete message from ${sender ? `@${sender}` : "an anonymous sender"}`}
                            title="Delete message"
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
              You&apos;re all caught up. Switch to All to read your earlier
              messages again.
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
              When someone reads one of your stories on the map and sends you a
              private note, it will wait here — only for you.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/my-kwentos"
                className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2.5 text-xs font-bold text-ink transition-all hover:brightness-105"
              >
                See your stories
              </Link>
              <Link
                href="/share"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-5 py-2.5 text-xs font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
              >
                Share a story
              </Link>
            </div>
          </div>
        )}
      </section>

      <p className="mt-6 flex items-start justify-center gap-1.5 px-2 text-center text-[11px] leading-relaxed text-ash/70">
        <Lock aria-hidden className="mt-0.5 size-3 shrink-0 text-gold/70" />
        Messages are private and one-to-one. There are no public comments, and
        blocked or hurtful words are never delivered.
      </p>
    </div>
  );
}
