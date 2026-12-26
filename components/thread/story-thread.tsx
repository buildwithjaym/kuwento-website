"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type UIEvent,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDown,
  EyeOff,
  Loader2,
  MessageCircle,
  Send,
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
  ReactionKey,
  ThreadMessage,
  ThreadResult,
} from "@/lib/data/messages";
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
import { useViewer } from "@/lib/use-viewer";
import { MESSAGE_MAX_LENGTH } from "@/lib/validation";
import { cn } from "@/lib/utils";

interface StoryThreadProps {
  storyId: string;
  /** First page from the server (story page); the dialog loads on mount. */
  initial?: ThreadResult | null;
  /** Wraps the thread in its own card and anchor target. */
  framed?: boolean;
  /** Tighter list height for the message dialog. */
  compact?: boolean;
  showHeader?: boolean;
  /** Where to return after signing in (defaults to the current path). */
  loginNext?: string;
  className?: string;
}

type ThreadStatus = "loading" | "ready" | "unavailable" | "error";

/**
 * Public message thread attached to a story. Anyone can read it; signed-in
 * readers can post with their username or anonymously. Shows the newest page,
 * lets readers load earlier messages, and polls for new arrivals so a busy
 * thread stays readable instead of growing all at once.
 */
export function StoryThread({
  storyId,
  initial = null,
  framed = true,
  compact = false,
  showHeader = true,
  loginNext,
  className,
}: StoryThreadProps) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const fieldId = useId();
  const viewer = useViewer();
  const { refresh: refreshUnread } = useUnreadMessages();

  const initialMessages = initial?.messages ?? [];
  const [messages, setMessages] = useState<ThreadMessage[]>(initialMessages);
  const [total, setTotal] = useState(initial?.total ?? initialMessages.length);
  const [hasMore, setHasMore] = useState(initial?.hasMore ?? false);
  const [interactionsReady, setInteractionsReady] = useState(
    initial?.interactionsReady ?? true,
  );
  const [status, setStatus] = useState<ThreadStatus>(
    initial
      ? initial.reachable
        ? initial.ready
          ? "ready"
          : "unavailable"
        : "error"
      : "loading",
  );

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
  const seenIdsRef = useRef<Set<string>>(
    new Set(initialMessages.map((message) => message.id)),
  );
  const initialLoadStartedRef = useRef(false);
  const totalRef = useRef(initial?.total ?? initialMessages.length);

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

  // The cached SSR page is anonymous, so it cannot know the signed-in
  // viewer's own reaction. Refresh once through the authed action to light up
  // "my reaction" and pick up any replies posted since the cache was made.
  useEffect(() => {
    if (!initial) return;
    let cancelled = false;

    (async () => {
      const result = await loadThreadAction({ storyId });
      if (cancelled || !result.ok || !result.data.ready) return;

      for (const message of result.data.messages) {
        seenIdsRef.current.add(message.id);
      }
      setMessages((current) =>
        mergeThreadMessages(current, result.data.messages),
      );
      setInteractionsReady(result.data.interactionsReady);
      setTotal((current) => Math.max(current, result.data.total));
      setHasMore((current) => current || result.data.hasMore);
    })();

    return () => {
      cancelled = true;
    };
  }, [initial, storyId]);

  /* First load when the host (the message dialog) has no server data. */
  useEffect(() => {
    if (initial || initialLoadStartedRef.current) return;
    initialLoadStartedRef.current = true;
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
  }, [initial, storyId]);

  /* Start reading at the latest message, not buried at the top. */
  useEffect(() => {
    if (status !== "ready") return;
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    nearBottomRef.current = true;
  }, [status]);

  /* Poll for new messages so busy public threads update while open. */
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

    const interval = window.setInterval(poll, 15000);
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
  }, [status, storyId]);

  /* Instant changes when Realtime broadcasts a new or deleted message. */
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
      void refreshUnread();
    });
  }, [status, storyId, refreshUnread]);

  const trimmed = body.trim();
  const loginHref = `/login?next=${encodeURIComponent(
    loginNext ?? pathname,
  )}`;
  const viewerUsername = viewer.username;
  const signedOut = viewer.ready && !viewerUsername;
  const signedIn = Boolean(viewerUsername);

  function requestSignIn() {
    toast("Sign in to react and reply", {
      description: "Join the story thread with your username or anonymously.",
      action: {
        label: "Sign in",
        onClick: () => router.push(loginHref),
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
      toast.info("That earlier message isn't loaded yet", {
        description: "Use Show earlier messages to bring it into view.",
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

    // Keep the message the reader was looking at in view after prepending.
    window.requestAnimationFrame(() => {
      const node = listRef.current;
      if (!node) return;
      node.scrollTop = previousTop + (node.scrollHeight - previousHeight);
    });
  }

  async function submitMessage() {
    if (posting) return;

    if (!trimmed) {
      setError("Write a short message first.");
      return;
    }
    if (trimmed.length > MESSAGE_MAX_LENGTH) {
      setError(`Keep your message under ${MESSAGE_MAX_LENGTH} characters.`);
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
      sender_username: wasAnonymous ? null : viewerUsername ?? null,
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
          ? "Posted anonymously on this thread"
          : "Message posted",
    );

    // Pull the server's canonical row so display names match the public view
    // (for example when the story author replies on their own anonymous story).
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

    window.requestAnimationFrame(() => {
      const el = listRef.current;
      if (!el) return;
      nearBottomRef.current = true;
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitMessage();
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
    const nextReaction =
      previousReaction === reaction ? null : reaction;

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
      toast.success("Message deleted");
      void refreshUnread();
      return;
    }
    toast.error(result.error);
  }

  function handleListScroll(event: UIEvent<HTMLDivElement>) {
    const el = event.currentTarget;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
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
      id={framed ? "thread" : undefined}
      aria-label="Story messages"
      className={cn(
        "scroll-mt-24",
        framed && "surface-card rounded-3xl p-4 sm:p-5",
        className,
      )}
    >
      {showHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
              <MessageCircle aria-hidden className="size-4" strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-sm font-bold text-cream">
                Messages
                <span className="rounded-full border border-gold/25 bg-gold/10 px-2 py-0.5 text-[11px] font-bold text-gold tabular-nums">
                  {total > 99 ? "99+" : total}
                </span>
              </h2>
              <p className="text-[11px] leading-snug text-ash">
                Public thread — anyone can read and reply.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {status === "loading" ? (
        <div
          className={cn(
            "mt-3 space-y-2.5 rounded-2xl border border-white/[0.07] bg-[#0f0f12] p-3",
            compact && "mt-2",
          )}
          aria-hidden
        >
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex gap-2.5">
              <div className="size-8 shrink-0 animate-pulse rounded-full bg-white/[0.06]" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="h-2.5 w-24 animate-pulse rounded-full bg-white/[0.06]" />
                <div className="h-3 w-full animate-pulse rounded-full bg-white/[0.04]" />
                <div className="h-3 w-2/3 animate-pulse rounded-full bg-white/[0.04]" />
              </div>
            </div>
          ))}
        </div>
      ) : status === "unavailable" ? (
        <div className="mt-3 rounded-2xl border border-white/[0.07] bg-[#17171a] px-4 py-3.5 text-[13px] leading-relaxed text-ash">
          Messages aren&apos;t switched on yet. Once the site owner enables
          them, the conversation on this story will appear here.
        </div>
      ) : status === "error" ? (
        <div className="mt-3 rounded-2xl border border-white/[0.07] bg-[#17171a] px-4 py-3.5 text-[13px] leading-relaxed text-ash">
          <p>We couldn&apos;t load messages right now.</p>
          <button
            type="button"
            onClick={() => void reloadThread()}
            className="mt-2.5 inline-flex items-center rounded-full border border-gold/35 bg-gold/10 px-4 py-1.5 text-xs font-bold text-gold transition-all outline-none hover:bg-gold/15 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="relative mt-3">
            <div
              ref={listRef}
              onScroll={handleListScroll}
              className={cn(
                "space-y-1 overflow-y-auto overscroll-contain rounded-2xl border border-white/[0.07] bg-[#0f0f12] p-2.5 pr-2",
                compact
                  ? "max-h-[36dvh] min-h-[96px] sm:max-h-[300px]"
                  : "max-h-[420px] min-h-[110px]",
              )}
            >
              {hasMore ? (
                <button
                  type="button"
                  onClick={() => void loadOlder()}
                  disabled={loadingOlder}
                  className="mb-1 flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2 text-[11px] font-semibold text-ash transition-colors outline-none hover:border-gold/30 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 disabled:cursor-wait disabled:opacity-60"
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
                  {loadingOlder ? "Loading earlier messages…" : "Show earlier messages"}
                </button>
              ) : null}

              {messages.length === 0 ? (
                <div className="px-3 py-7 text-center">
                  <div className="mx-auto grid size-10 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
                    <MessageCircle aria-hidden className="size-[18px]" />
                  </div>
                  <p className="mt-2.5 text-[13px] font-semibold text-cream">
                    No messages yet.
                  </p>
                  <p className="mx-auto mt-0.5 max-w-xs text-[11.5px] leading-relaxed text-ash">
                    Be the first to reply on this story — kind words only.
                  </p>
                </div>
              ) : (
                <ol className="space-y-0.5">
                  {messages.map((message) => {
                    const sender = message.is_anonymous
                      ? null
                      : message.sender_username;
                    const isOwn =
                      ownIds.includes(message.id) ||
                      Boolean(
                        sender && viewerUsername && sender === viewerUsername,
                      );
                    const initial = sender
                      ? sender.charAt(0).toUpperCase()
                      : null;
                    const replyToId = message.reply_to_id;

                    return (
                      <li
                        key={message.id}
                        data-message-id={message.id}
                        className="group flex animate-msg-in items-start gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.025]"
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border text-[11px] font-extrabold transition-transform duration-200 group-hover:scale-105",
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

                        <div
                          className={cn(
                            "min-w-0 flex-1 rounded-xl",
                            highlightId === message.id &&
                              "animate-message-flash",
                          )}
                        >
                          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pr-1">
                            {sender ? (
                              <Link
                                href={`/${sender}`}
                                className="truncate text-[12px] font-bold text-cream transition-colors hover:text-gold"
                              >
                                @{sender}
                              </Link>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[12px] font-bold text-cream/90">
                                Anonymous
                              </span>
                            )}
                            {isOwn ? (
                              <span className="rounded-full border border-gold/25 bg-gold/10 px-1.5 py-px text-[9px] font-bold tracking-wide text-gold uppercase">
                                You
                              </span>
                            ) : null}
                            <span className="text-[10.5px] text-ash/75">
                              <TimeAgo iso={message.created_at} />
                            </span>
                          </div>
                          <ReplyQuote
                            message={message}
                            onJump={
                              replyToId
                                ? () => revealMessage(replyToId)
                                : undefined
                            }
                            className="mt-1.5"
                          />
                          <p className="mt-0.5 text-[13px] leading-relaxed break-words whitespace-pre-wrap text-cream/90">
                            {message.body}
                          </p>
                          <MessageInteractions
                            message={message}
                            signedIn={signedIn}
                            interactionsReady={interactionsReady}
                            pending={reactingId === message.id}
                            onToggleReaction={(item, reaction) =>
                              void toggleReaction(item, reaction)
                            }
                            onReply={startReply}
                            onRequireSignIn={requestSignIn}
                            onDelete={
                              isOwn
                                ? () => void removeMessage(message.id)
                                : undefined
                            }
                            deleting={deletingId === message.id}
                            className="-ml-1 mt-1"
                          />
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {unseen > 0 ? (
              <button
                type="button"
                onClick={jumpToLatest}
                className="absolute bottom-2.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-gold px-3.5 py-1.5 text-[11px] font-bold text-ink shadow-[0_8px_22px_-6px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
              >
                <ArrowDown aria-hidden className="size-3.5" strokeWidth={2.6} />
                {unseen} new {unseen === 1 ? "message" : "messages"}
              </button>
            ) : null}
          </div>

          {/* Composer */}
          {!viewer.ready ? (
            <p className="mt-3 flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3 text-[12px] text-ash">
              <Loader2 aria-hidden className="size-3.5 animate-spin" />
              Checking your account…
            </p>
          ) : signedOut ? (
            <div className="mt-3 rounded-2xl border border-gold/25 bg-gold/[0.06] px-3.5 py-3">
              <p className="text-[12.5px] leading-relaxed text-cream/90">
                Sign in to reply on this story — with your username or
                anonymously. Anyone can read the thread.
              </p>
              <Link
                href={loginHref}
                className="mt-2.5 inline-flex items-center justify-center rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-4 py-2 text-xs font-bold text-ink shadow-[0_10px_24px_-12px_rgba(255,198,41,0.85)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
              >
                Sign in to post
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-3">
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
                Write a message
              </label>
              <textarea
                ref={textareaRef}
                id={fieldId}
                value={body}
                onChange={(event) => {
                  setBody(event.target.value);
                  if (error) setError("");
                }}
                maxLength={MESSAGE_MAX_LENGTH}
                rows={compact ? 2 : 3}
                placeholder={
                  replyTarget
                    ? "Write a reply…"
                    : "Write a message for this story..."
                }
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${fieldId}-error` : undefined}
                className="block min-h-[62px] w-full resize-y rounded-2xl border border-white/[0.08] bg-[#17171a] px-3.5 py-2.5 text-[14px] leading-relaxed text-cream placeholder:text-ash/45 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
              />

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div
                  role="group"
                  aria-label="Post as"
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
                    "text-[11px] tabular-nums",
                    MESSAGE_MAX_LENGTH - body.length < 40
                      ? "text-amber-200/90"
                      : "text-ash/70",
                  )}
                >
                  {body.length}/{MESSAGE_MAX_LENGTH}
                </span>
              </div>

              <p className="mt-1.5 text-[11px] leading-relaxed text-ash/80">
                {anonymous
                  ? "Your username stays hidden on this public message. We keep a private record only so moderators can act on abuse."
                  : "This message appears publicly on this story's thread. Keep it kind."}
              </p>

              {error ? (
                <div
                  id={`${fieldId}-error`}
                  role="alert"
                  className="mt-2.5 rounded-2xl border border-red-400/25 bg-red-400/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-red-200"
                >
                  <p>{error}</p>
                  {needsSignIn ? (
                    <Link
                      href={loginHref}
                      className="mt-2 inline-flex items-center rounded-full bg-gold px-4 py-1.5 text-xs font-bold text-ink transition-all hover:brightness-105"
                    >
                      Sign in to post
                    </Link>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="submit"
                  disabled={posting || trimmed.length === 0}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-5 text-[13px] font-bold text-ink shadow-[0_12px_28px_-12px_rgba(255,198,41,0.85)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121214] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {posting ? (
                    <>
                      <Loader2 aria-hidden className="size-4 animate-spin" />
                      Posting…
                    </>
                  ) : (
                    <>
                      <Send aria-hidden className="size-4" strokeWidth={2.4} />
                      {replyTarget
                        ? anonymous
                          ? "Reply anonymously"
                          : "Post reply"
                        : anonymous
                          ? "Post anonymously"
                          : "Post message"}
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
