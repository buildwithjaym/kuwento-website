"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type UIEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  EyeOff,
  Loader2,
  Lock,
  MessageCircle,
  Send,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteMessageAction,
  loadThreadAction,
  reactToMessageAction,
  sendMessageAction,
} from "@/app/actions/messages";
import { MessageInteractions } from "@/components/messages/message-interactions";
import { ReplyQuote, ReplyTargetBanner } from "@/components/messages/message-reply";
import { useUnreadMessages } from "@/components/messages/messages-unread-provider";
import { TimeAgo } from "@/components/story/time-ago";
import type {
  InboxMessage,
  ReactionKey,
  ThreadMessage,
} from "@/lib/data/messages";
import { truncate } from "@/lib/format";
import { applyReactionToggle } from "@/lib/message-reactions";
import { hasProfanity, PROFANITY_ERROR } from "@/lib/profanity";
import {
  applyThreadDelete,
  applyThreadReactionCounts,
  applyThreadReactionState,
  mergeThreadMessages,
  replyFieldsForTarget,
  replyTargetFromMessage,
  type ThreadReplyTarget,
} from "@/lib/thread-messages";
import { subscribeToThread } from "@/lib/thread-realtime";
import { MESSAGE_MAX_LENGTH } from "@/lib/validation";
import { cn } from "@/lib/utils";

interface MessagesChatProps {
  storyId: string;
  storyTitle: string | null;
  storyExcerpt: string | null;
  /** Legacy private notes (before public threads) stay visible only here. */
  legacyNotes: InboxMessage[];
  viewerUsername: string | null;
  onBack: () => void;
  onMessageDeleted: (id: string) => void;
}

type ChatStatus = "loading" | "ready" | "unavailable" | "error";

/**
 * Messenger-style owner chat for one story. It renders the full public story
 * thread (bubbles, live updates, composer) so the storyteller can reply to
 * people right from Messages, mark that conversation read, and remove replies
 * from their thread. New messages arrive instantly over Realtime broadcast
 * (migration 0005) with polling as a fallback.
 */
export function MessagesChat({
  storyId,
  storyTitle,
  storyExcerpt,
  legacyNotes,
  viewerUsername,
  onBack,
  onMessageDeleted,
}: MessagesChatProps) {
  const fieldId = useId();
  const router = useRouter();
  const { refresh: refreshUnread } = useUnreadMessages();

  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<ChatStatus>("loading");
  const [interactionsReady, setInteractionsReady] = useState(true);

  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ThreadReplyTarget | null>(
    null,
  );

  const [loadingOlder, setLoadingOlder] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reactingId, setReactingId] = useState<string | null>(null);
  const [unseen, setUnseen] = useState(0);
  const [ownIds, setOwnIds] = useState<string[]>([]);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const nearBottomRef = useRef(true);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const totalRef = useRef(0);

  useEffect(() => {
    totalRef.current = total;
  }, [total]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  /* First load: newest page of the public thread. */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const result = await loadThreadAction({ storyId });
      if (cancelled) return;

      if (!result.ok) {
        setStatus("error");
        return;
      }

      seenIdsRef.current = new Set(
        result.data.messages.map((message) => message.id),
      );
      setMessages(result.data.messages);
      setTotal(result.data.total);
      setHasMore(result.data.hasMore);
      setInteractionsReady(result.data.interactionsReady);
      setStatus(
        result.data.ready
          ? "ready"
          : result.data.reachable
            ? "unavailable"
            : "error",
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [storyId]);

  /* Start reading at the latest message. */
  useEffect(() => {
    if (status !== "ready") return;
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    nearBottomRef.current = true;
  }, [status]);

  /* Instant inserts/deletes over Realtime; polling below is the fallback. */
  useEffect(() => {
    if (status !== "ready") return;

    return subscribeToThread(storyId, (event) => {
      if (event.type === "delete") {
        if (!seenIdsRef.current.has(event.id)) return;
        seenIdsRef.current.delete(event.id);
        setMessages((current) => applyThreadDelete(current, event.id));
        setOwnIds((ids) => ids.filter((id) => id !== event.id));
        setReplyTarget((current) =>
          current?.id === event.id ? null : current,
        );
        setTotal((count) => Math.max(0, count - 1));
        return;
      }

      if (event.type === "reactions") {
        setMessages((current) =>
          applyThreadReactionCounts(current, event.messageId, event.counts),
        );
        return;
      }

      if (seenIdsRef.current.has(event.message.id)) return;
      seenIdsRef.current.add(event.message.id);
      setMessages((current) => mergeThreadMessages(current, [event.message]));
      setTotal((count) => count + 1);

      if (nearBottomRef.current) {
        window.requestAnimationFrame(() => {
          const el = listRef.current;
          if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
        });
      } else {
        setUnseen((count) => count + 1);
      }

      // Refresh the inbox snapshot so unread counts and previews stay current;
      // the open conversation is then marked read by the inbox.
      void refreshUnread();
    });
  }, [status, storyId, refreshUnread]);

  /* Safety-net polling in case Realtime is unavailable or disconnected. */
  useEffect(() => {
    if (status !== "ready") return;
    let cancelled = false;

    async function poll() {
      if (document.visibilityState !== "visible") return;
      const result = await loadThreadAction({ storyId });
      if (cancelled || !result.ok || !result.data.ready) return;

      const fresh = result.data.messages.filter(
        (message) => !seenIdsRef.current.has(message.id),
      );
      for (const message of fresh) seenIdsRef.current.add(message.id);

      if (totalRef.current === 0) setHasMore(result.data.hasMore);
      setInteractionsReady(result.data.interactionsReady);
      setMessages((current) =>
        mergeThreadMessages(current, result.data.messages),
      );
      setTotal(result.data.total);

      if (fresh.length > 0) {
        void refreshUnread();
        if (nearBottomRef.current) {
          window.requestAnimationFrame(() => {
            const el = listRef.current;
            if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
          });
        } else {
          setUnseen((count) => count + fresh.length);
        }
      }
    }

    const interval = window.setInterval(poll, 25_000);
    const onWake = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, [status, storyId, refreshUnread]);

  const trimmed = body.trim();
  const storyLabel =
    storyTitle?.trim() ||
    (storyExcerpt ? truncate(storyExcerpt, 90) : "Your story thread");
  const loginHref = `/login?next=${encodeURIComponent(
    `/messages?story=${storyId}`,
  )}`;
  const signedIn = Boolean(viewerUsername);

  function requestSignIn() {
    toast("Sign in to react and reply", {
      action: {
        label: "Sign in",
        onClick: () => {
          router.push(loginHref);
        },
      },
    });
  }

  function startReply(message: ThreadMessage) {
    if (!signedIn) {
      requestSignIn();
      return;
    }
    setReplyTarget(replyTargetFromMessage(message));
    setError("");
    setNeedsSignIn(false);
    window.requestAnimationFrame(() => {
      const field = textareaRef.current;
      if (!field) return;
      field.focus({ preventScroll: false });
      field.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }

  function revealMessage(id: string) {
    const container = listRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(
      `[data-message-id="${CSS.escape(id)}"]`,
    );
    if (!target) {
      toast.info("That earlier reply isn't loaded yet", {
        description: "Use Show earlier replies to bring it into view.",
      });
      return;
    }
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightId(id);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightId(null);
      highlightTimerRef.current = null;
    }, 1200);
  }

  async function reloadThread() {
    setStatus("loading");
    const result = await loadThreadAction({ storyId });
    if (!result.ok) {
      setStatus("error");
      return;
    }
    seenIdsRef.current = new Set(
      result.data.messages.map((message) => message.id),
    );
    setMessages(result.data.messages);
    setTotal(result.data.total);
    setHasMore(result.data.hasMore);
    setInteractionsReady(result.data.interactionsReady);
    setStatus(
      result.data.ready
        ? "ready"
        : result.data.reachable
          ? "unavailable"
          : "error",
    );
  }

  async function loadOlder() {
    if (loadingOlder || !hasMore || status !== "ready") return;
    const oldest = messages[0]?.created_at;
    if (!oldest) return;

    setLoadingOlder(true);
    const el = listRef.current;
    const previousHeight = el?.scrollHeight ?? 0;
    const previousTop = el?.scrollTop ?? 0;

    const result = await loadThreadAction({ storyId, before: oldest });
    setLoadingOlder(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    if (!result.data.ready) return;

    for (const message of result.data.messages) {
      seenIdsRef.current.add(message.id);
    }
    setMessages((current) =>
      mergeThreadMessages(current, result.data.messages),
    );
    setTotal(result.data.total);
    setHasMore(result.data.hasMore);
    setInteractionsReady(result.data.interactionsReady);

    window.requestAnimationFrame(() => {
      const node = listRef.current;
      if (!node) return;
      node.scrollTop = previousTop + (node.scrollHeight - previousHeight);
    });
  }

  async function submitMessage() {
    if (posting) return;

    if (!trimmed) {
      setError("Write a short reply first.");
      return;
    }
    if (trimmed.length > MESSAGE_MAX_LENGTH) {
      setError(`Keep your reply under ${MESSAGE_MAX_LENGTH} characters.`);
      return;
    }
    if (hasProfanity(trimmed)) {
      setError(PROFANITY_ERROR);
      return;
    }

    setError("");
    setNeedsSignIn(false);
    setPosting(true);

    const wasAnonymous = anonymous;
    const target = replyTarget;
    const result = await sendMessageAction({
      storyId,
      body: trimmed,
      isAnonymous: wasAnonymous,
      replyToId: target?.id ?? null,
    });

    if (!result.ok) {
      setPosting(false);
      setError(result.error);
      setNeedsSignIn(result.code === "AUTH");
      if (result.error.toLowerCase().includes("no longer available to reply")) {
        setReplyTarget(null);
      }
      return;
    }

    const localMessage: ThreadMessage = {
      id: result.id,
      story_id: storyId,
      body: trimmed,
      is_anonymous: wasAnonymous,
      sender_username: wasAnonymous ? null : viewerUsername,
      created_at: new Date().toISOString(),
      ...(target
        ? replyFieldsForTarget(target)
        : {
            reply_to_id: null,
            reply_to_body: null,
            reply_to_username: null,
            reply_to_is_anonymous: false,
          }),
      reactions: {},
      my_reaction: null,
    };

    const alreadySeen = seenIdsRef.current.has(result.id);
    seenIdsRef.current.add(result.id);
    setMessages((current) => mergeThreadMessages(current, [localMessage]));
    if (!alreadySeen) setTotal((count) => count + 1);
    setOwnIds((ids) => [...ids, result.id]);
    setBody("");
    setAnonymous(false);
    setReplyTarget(null);
    setPosting(false);
    setUnseen(0);
    toast.success(
      target
        ? wasAnonymous
          ? "Replied anonymously"
          : "Reply posted"
        : wasAnonymous
          ? "Replied anonymously"
          : "Reply posted on the thread",
    );

    window.requestAnimationFrame(() => {
      const el = listRef.current;
      if (!el) return;
      nearBottomRef.current = true;
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    });

    // Pull the canonical row from the public view so display names match,
    // even if the Realtime broadcast is delayed.
    void (async () => {
      const synced = await loadThreadAction({ storyId });
      if (!synced.ok || !synced.data.ready) return;
      for (const message of synced.data.messages) {
        seenIdsRef.current.add(message.id);
      }
      setMessages((current) =>
        mergeThreadMessages(current, synced.data.messages),
      );
      setTotal(synced.data.total);
      setInteractionsReady(synced.data.interactionsReady);
    })();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitMessage();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !posting) {
      event.preventDefault();
      void submitMessage();
    }
  }

  async function toggleReaction(message: ThreadMessage, reaction: ReactionKey) {
    if (reactingId) return;
    if (!signedIn) {
      requestSignIn();
      return;
    }
    if (!interactionsReady) return;

    const previousCounts = message.reactions;
    const previousReaction = message.my_reaction;
    const nextReaction = previousReaction === reaction ? null : reaction;

    setReactingId(message.id);
    setMessages((current) =>
      current.map((item) =>
        item.id === message.id
          ? {
              ...item,
              reactions: applyReactionToggle(
                previousCounts,
                previousReaction,
                nextReaction,
              ),
              my_reaction: nextReaction,
            }
          : item,
      ),
    );

    const result = await reactToMessageAction({
      messageId: message.id,
      storyId,
      reaction: nextReaction,
    });
    setReactingId(null);

    if (!result.ok) {
      setMessages((current) =>
        current.map((item) =>
          item.id === message.id
            ? {
                ...item,
                reactions: previousCounts,
                my_reaction: previousReaction,
              }
            : item,
        ),
      );
      toast.error(result.error);
      return;
    }

    setMessages((current) =>
      applyThreadReactionState(
        current,
        message.id,
        result.data.counts,
        result.data.myReaction,
      ),
    );
  }

  async function removeMessage(id: string) {
    if (deletingId) return;
    setDeletingId(id);
    const result = await deleteMessageAction(id);
    setDeletingId(null);

    if (result.ok || result.error.toLowerCase().includes("already deleted")) {
      // A Realtime delete broadcast may have already removed it; only count
      // the decrement once.
      const removed = seenIdsRef.current.delete(id);
      setMessages((current) => applyThreadDelete(current, id));
      setOwnIds((ids) => ids.filter((ownId) => ownId !== id));
      setReplyTarget((current) => (current?.id === id ? null : current));
      if (removed) setTotal((count) => Math.max(0, count - 1));
      onMessageDeleted(id);
      toast.success("Reply deleted from this thread");
      void refreshUnread();
      return;
    }
    toast.error(result.error);
  }

  async function removeLegacyNote(id: string) {
    if (deletingId) return;
    setDeletingId(id);
    const result = await deleteMessageAction(id);
    setDeletingId(null);

    if (result.ok || result.error.toLowerCase().includes("already deleted")) {
      onMessageDeleted(id);
      toast.success("Private note deleted");
      void refreshUnread();
      return;
    }
    toast.error(result.error);
  }

  function handleListScroll(event: UIEvent<HTMLDivElement>) {
    const el = event.currentTarget;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 56;
    nearBottomRef.current = atBottom;
    if (atBottom && unseen > 0) setUnseen(0);
  }

  function jumpToLatest() {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    nearBottomRef.current = true;
    setUnseen(0);
  }

  return (
    <section
      aria-label={`Conversation: ${storyLabel}`}
      className="surface-card flex h-[calc(100dvh-150px-env(safe-area-inset-bottom,0px))] min-h-[420px] flex-col overflow-hidden rounded-3xl md:h-[min(72dvh,650px)] md:min-h-[520px]"
    >
      {/* Chat header */}
      <header className="flex shrink-0 items-center gap-2.5 border-b border-white/[0.06] bg-white/[0.015] px-3 py-3 sm:px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to conversations"
          className="-ml-1 grid size-9 shrink-0 place-items-center rounded-full text-cream/90 transition-colors outline-none hover:bg-white/[0.06] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95 md:hidden"
        >
          <ArrowLeft aria-hidden className="size-5" strokeWidth={2.3} />
        </button>

        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
          <MessageCircle aria-hidden className="size-[18px]" strokeWidth={2.2} />
        </span>

        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[14px] leading-snug font-bold text-cream">
            {storyLabel}
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-ash">
            <span className="relative flex size-1.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
            </span>
            Public thread · replies update live
          </p>
        </div>

        <Link
          href={`/story/${storyId}`}
          aria-label="Open story page"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-cream/90 transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
        >
          <span className="hidden sm:inline">View story</span>
          <ArrowUpRight aria-hidden className="size-3.5" />
        </Link>
      </header>

      {status === "loading" ? (
        <div
          className="flex-1 space-y-4 overflow-hidden bg-[#0f0f12] p-4"
          aria-hidden
        >
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className={cn(
                "flex items-end gap-2",
                row % 2 === 0 ? "justify-start" : "justify-end",
              )}
            >
              {row % 2 === 0 ? (
                <div className="size-7 shrink-0 animate-pulse rounded-full bg-white/[0.06]" />
              ) : null}
              <div
                className={cn(
                  "animate-pulse rounded-2xl bg-white/[0.05]",
                  row % 2 === 0 ? "h-16 w-3/5" : "h-12 w-1/2",
                )}
              />
            </div>
          ))}
        </div>
      ) : status === "unavailable" ? (
        <div className="flex flex-1 flex-col items-center justify-center bg-[#0f0f12] px-6 py-8 text-center">
          <span className="grid size-12 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
            <MessageCircle aria-hidden className="size-5" />
          </span>
          <p className="mt-3 text-sm font-semibold text-cream">
            Messages aren&apos;t switched on yet.
          </p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-ash">
            Once the site owner enables story threads, this conversation will
            appear here.
          </p>
        </div>
      ) : status === "error" ? (
        <div className="flex flex-1 flex-col items-center justify-center bg-[#0f0f12] px-6 py-8 text-center">
          <p className="text-sm font-semibold text-cream">
            We couldn&apos;t load this conversation right now.
          </p>
          <button
            type="button"
            onClick={() => void reloadThread()}
            className="mt-3 inline-flex items-center rounded-full border border-gold/35 bg-gold/10 px-4 py-1.5 text-xs font-bold text-gold transition-all outline-none hover:bg-gold/15 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {/* Message stream */}
          <div className="relative min-h-0 flex-1 bg-[#0f0f12]">
            <div
              ref={listRef}
              onScroll={handleListScroll}
              className="h-full space-y-2.5 overflow-y-auto overscroll-contain p-3 sm:p-4"
            >
              {hasMore ? (
                <button
                  type="button"
                  onClick={() => void loadOlder()}
                  disabled={loadingOlder}
                  className="mx-auto flex items-center justify-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-1.5 text-[11px] font-semibold text-ash transition-colors outline-none hover:border-gold/30 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 disabled:cursor-wait disabled:opacity-60"
                >
                  {loadingOlder ? (
                    <Loader2 aria-hidden className="size-3.5 animate-spin" />
                  ) : (
                    <ArrowDown
                      aria-hidden
                      className="size-3.5 rotate-180"
                      strokeWidth={2.4}
                    />
                  )}
                  {loadingOlder ? "Loading earlier replies…" : "Show earlier replies"}
                </button>
              ) : null}

              {legacyNotes.length > 0 ? (
                <div className="space-y-2">
                  {legacyNotes.map((note) => (
                    <article
                      key={note.id}
                      className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] px-3.5 py-3"
                    >
                      <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.12em] text-amber-200/85 uppercase">
                        <Lock aria-hidden className="size-3" />
                        Private note · before public threads
                      </p>
                      <p className="mt-1.5 text-[13px] leading-relaxed break-words whitespace-pre-wrap text-cream/90">
                        {note.body}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[10.5px] text-ash">
                        <span>
                          {note.sender_username
                            ? `@${note.sender_username}`
                            : "Anonymous"}{" "}
                          · <TimeAgo iso={note.created_at} withTime />
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeLegacyNote(note.id)}
                          disabled={deletingId !== null}
                          aria-label="Delete private note"
                          className="inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold text-ash transition-colors outline-none hover:bg-red-400/10 hover:text-red-200 focus-visible:ring-2 focus-visible:ring-red-400/60 disabled:opacity-50"
                        >
                          {deletingId === note.id ? (
                            <Loader2 aria-hidden className="size-3 animate-spin" />
                          ) : (
                            <Trash2 aria-hidden className="size-3" />
                          )}
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : null}

              {messages.length === 0 && legacyNotes.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                  <span className="grid size-12 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
                    <MessageCircle aria-hidden className="size-5" />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-cream">
                    No replies yet.
                  </p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-ash">
                    Start the conversation below. Your reply appears publicly on
                    this story&apos;s thread — with your username or
                    anonymously.
                  </p>
                </div>
              ) : null}

              {messages.length === 0 && legacyNotes.length > 0 ? (
                <p className="px-2 pt-1 text-center text-[11px] text-ash/70">
                  No public replies yet — start the thread below.
                </p>
              ) : null}

              {messages.map((message) => {
                const sender = message.is_anonymous
                  ? null
                  : message.sender_username;
                const isOwn =
                  ownIds.includes(message.id) ||
                  Boolean(
                    sender && viewerUsername && sender === viewerUsername,
                  );
                const displayName = isOwn
                  ? message.is_anonymous
                    ? "You · Anonymous"
                    : "You"
                  : sender
                    ? `@${sender}`
                    : "Anonymous";
                const initial = sender
                  ? sender.charAt(0).toUpperCase()
                  : null;
                const deleting = deletingId === message.id;
                const replyToId = message.reply_to_id;

                return (
                  <div
                    key={message.id}
                    data-message-id={message.id}
                    className={cn(
                      "group flex items-end gap-2",
                      isOwn ? "justify-end" : "justify-start",
                    )}
                  >
                    {!isOwn ? (
                      <span
                        aria-hidden
                        className={cn(
                          "mb-5 grid size-7 shrink-0 place-items-center rounded-full border text-[10px] font-extrabold",
                          sender
                            ? "border-gold/30 bg-gold/10 text-gold"
                            : "border-white/10 bg-white/[0.04] text-ash",
                        )}
                      >
                        {sender ? (
                          initial
                        ) : (
                          <EyeOff className="size-3.5" />
                        )}
                      </span>
                    ) : null}

                    <div
                      className={cn(
                        "flex min-w-0 max-w-[84%] flex-col sm:max-w-[76%]",
                        isOwn ? "items-end" : "items-start",
                      )}
                    >
                      <div
                        className={cn(
                          "rounded-2xl border px-3.5 py-2.5 shadow-[0_8px_20px_-16px_rgba(0,0,0,0.9)]",
                          isOwn
                            ? "rounded-br-md border-gold/30 bg-gradient-to-br from-gold/[0.24] via-gold/[0.14] to-gold/[0.07] text-cream"
                            : "rounded-bl-md border-white/[0.07] bg-[#1c1c20] text-cream/95",
                          highlightId === message.id && "animate-message-flash",
                        )}
                      >
                        <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[11px]">
                          <span
                            className={cn(
                              "font-bold",
                              isOwn ? "text-gold" : "text-cream/85",
                            )}
                          >
                            {displayName}
                          </span>
                          <span className="text-[10px] font-normal text-ash/70">
                            <TimeAgo iso={message.created_at} withTime />
                          </span>
                        </p>
                        <ReplyQuote
                          message={message}
                          onJump={
                            replyToId
                              ? () => revealMessage(replyToId)
                              : undefined
                          }
                          className="mt-1.5"
                        />
                        <p className="mt-1 text-[13.5px] leading-relaxed break-words whitespace-pre-wrap">
                          {message.body}
                        </p>
                      </div>

                      <MessageInteractions
                        message={message}
                        signedIn={signedIn}
                        interactionsReady={interactionsReady}
                        pending={reactingId === message.id}
                        align={isOwn ? "end" : "start"}
                        onToggleReaction={(item, reaction) =>
                          void toggleReaction(item, reaction)
                        }
                        onReply={startReply}
                        onRequireSignIn={requestSignIn}
                        onDelete={() => void removeMessage(message.id)}
                        deleting={deleting}
                        className={cn("mt-1 px-1", isOwn && "items-end")}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {unseen > 0 ? (
              <button
                type="button"
                onClick={jumpToLatest}
                className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-gold px-3.5 py-1.5 text-[11px] font-bold text-ink shadow-[0_8px_22px_-6px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
              >
                <ArrowDown
                  aria-hidden
                  className="size-3.5"
                  strokeWidth={2.6}
                />
                {unseen} new {unseen === 1 ? "reply" : "replies"}
              </button>
            ) : null}
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="shrink-0 border-t border-white/[0.06] bg-[#121214] p-3 sm:p-3.5"
          >
            {replyTarget ? (
              <ReplyTargetBanner
                target={replyTarget}
                onCancel={() => {
                  setReplyTarget(null);
                  textareaRef.current?.focus();
                }}
              />
            ) : null}
            <label htmlFor={fieldId} className="sr-only">
              Write a reply
            </label>
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                id={fieldId}
                value={body}
                onChange={(event) => {
                  setBody(event.target.value);
                  if (error) setError("");
                }}
                onKeyDown={handleKeyDown}
                maxLength={MESSAGE_MAX_LENGTH}
                rows={1}
                placeholder={
                  replyTarget
                    ? "Write a reply…"
                    : "Write a reply… (Shift + Enter for a new line)"
                }
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${fieldId}-error` : undefined}
                className="min-h-[44px] max-h-28 flex-1 resize-none rounded-2xl border border-white/[0.08] bg-[#17171a] px-3.5 py-2.5 text-[14px] leading-relaxed text-cream placeholder:text-ash/45 outline-none transition-colors [field-sizing:content] focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
              />
              <button
                type="submit"
                disabled={posting || trimmed.length === 0}
                aria-label="Send reply"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] text-ink shadow-[0_10px_26px_-10px_rgba(255,198,41,0.9)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121214] active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {posting ? (
                  <Loader2 aria-hidden className="size-[18px] animate-spin" />
                ) : (
                  <Send
                    aria-hidden
                    className="size-[18px]"
                    strokeWidth={2.4}
                  />
                )}
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Reply as"
                className="inline-flex rounded-full border border-white/10 bg-white/[0.03] p-0.5 text-[11px] font-semibold"
              >
                <button
                  type="button"
                  onClick={() => setAnonymous(false)}
                  aria-pressed={!anonymous}
                  disabled={posting}
                  className={cn(
                    "inline-flex max-w-[150px] items-center gap-1.5 rounded-full px-2.5 py-1.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70 disabled:opacity-60",
                    !anonymous
                      ? "bg-gold text-ink"
                      : "text-ash hover:text-cream",
                  )}
                >
                  <UserRound aria-hidden className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {viewerUsername ? `@${viewerUsername}` : "Public"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setAnonymous(true)}
                  aria-pressed={anonymous}
                  disabled={posting}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70 disabled:opacity-60",
                    anonymous
                      ? "bg-gold text-ink"
                      : "text-ash hover:text-cream",
                  )}
                >
                  <EyeOff aria-hidden className="size-3.5" />
                  Anonymous
                </button>
              </div>

              <span
                className={cn(
                  "text-[10.5px] tabular-nums",
                  MESSAGE_MAX_LENGTH - body.length < 40
                    ? "text-amber-200/90"
                    : "text-ash/60",
                )}
              >
                {body.length}/{MESSAGE_MAX_LENGTH}
              </span>
            </div>

            <p className="mt-1.5 text-[10.5px] leading-relaxed text-ash/70">
              {anonymous
                ? "Your username stays hidden on this public reply. We keep a private record only so moderators can act on abuse."
                : "Your reply appears publicly on this story's thread. Keep it kind."}
            </p>

            {error ? (
              <div
                id={`${fieldId}-error`}
                role="alert"
                className="mt-2 rounded-2xl border border-red-400/25 bg-red-400/10 px-3.5 py-2.5 text-[12px] leading-relaxed text-red-200"
              >
                <p>{error}</p>
                {needsSignIn ? (
                  <Link
                    href={loginHref}
                    className="mt-2 inline-flex items-center rounded-full bg-gold px-4 py-1.5 text-xs font-bold text-ink transition-all hover:brightness-105"
                  >
                    Sign in to reply
                  </Link>
                ) : null}
              </div>
            ) : null}
          </form>
        </>
      )}
    </section>
  );
}
