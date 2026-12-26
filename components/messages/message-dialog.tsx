"use client";

import {
  useId,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AtSign,
  Check,
  EyeOff,
  Loader2,
  Lock,
  MessageCircle,
  Send,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { sendMessageAction } from "@/app/actions/messages";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { truncate } from "@/lib/format";
import type { Story } from "@/lib/types";
import { MESSAGE_MAX_LENGTH } from "@/lib/validation";
import { cn } from "@/lib/utils";

interface MessageDialogProps {
  story: Story | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Signed-in viewer's username, when known, for "As @you" labels. */
  viewerUsername?: string | null;
  /** False while the viewer lookup is still in flight. Defaults to true. */
  viewerReady?: boolean;
}

/**
 * Private message composer opened from a story pin/preview, the story modal,
 * or a story page. The recipient is always the story's public author; the
 * sender can choose to stay anonymous. Nothing here is ever shown publicly.
 */
export function MessageDialog({
  story,
  open,
  onOpenChange,
  viewerUsername,
  viewerReady = true,
}: MessageDialogProps) {
  const pathname = usePathname() ?? "/";
  const fieldId = useId();
  const [body, setBody] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [error, setError] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [sent, setSent] = useState(false);
  const [sentAnonymously, setSentAnonymously] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Fresh composer every time the dialog closes, so reopening always starts
  // clean without a state-syncing effect.
  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setBody("");
      setIsAnonymous(false);
      setError("");
      setNeedsSignIn(false);
      setSent(false);
      setSentAnonymously(false);
    }
    onOpenChange(nextOpen);
  }

  if (!story) return null;

  const author = story.author_username?.trim() || null;
  const isOwnStory = Boolean(
    author && viewerUsername && author === viewerUsername,
  );
  const canSend = Boolean(author) && !isOwnStory;
  const trimmed = body.trim();
  const loginHref = `/login?next=${encodeURIComponent(pathname)}`;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || !story || !canSend) return;

    if (!trimmed) {
      setError("Write a short message first.");
      return;
    }
    if (trimmed.length > MESSAGE_MAX_LENGTH) {
      setError(`Keep your message under ${MESSAGE_MAX_LENGTH} characters.`);
      return;
    }

    setError("");
    setNeedsSignIn(false);

    startTransition(async () => {
      const result = await sendMessageAction({
        storyId: story.id,
        body: trimmed,
        isAnonymous,
      });

      if (result.ok) {
        setSentAnonymously(isAnonymous);
        setSent(true);
        setBody("");
        toast.success("Message sent privately", {
          description: `Only @${author} can read it.`,
        });
        return;
      }

      setError(result.error);
      if (result.code === "AUTH") setNeedsSignIn(true);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-md gap-0 overflow-y-auto overscroll-contain rounded-3xl border border-white/10 bg-[#121214] p-5 text-cream ring-0 outline-none sm:max-w-lg sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] text-gold/90 uppercase">
              <Lock aria-hidden className="size-3" />
              Private message
            </p>
            <DialogTitle className="mt-1.5 font-display text-[24px] leading-tight font-medium tracking-tight text-cream sm:text-[27px]">
              {sent
                ? "Message sent."
                : author
                  ? `Send a message to @${author}`
                  : "Send a message"}
            </DialogTitle>
            <DialogDescription className="mt-1.5 text-[13px] leading-relaxed text-ash">
              {sent
                ? `Only @${author} can read what you wrote. It will never appear publicly.`
                : author
                  ? `Only @${author} will see this. It stays private — never a public comment.`
                  : "This story was shared anonymously, so there is no one to message."}
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close message dialog"
            className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-ash transition-colors outline-none hover:bg-white/[0.06] hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
          >
            <X aria-hidden className="size-4" strokeWidth={2.4} />
          </DialogClose>
        </div>

        {/* Story context */}
        <div className="mt-4 rounded-2xl border border-white/[0.07] bg-[#17171a] px-3.5 py-3">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-ash/80 uppercase">
            About their story
          </p>
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-cream/90">
            {story.title?.trim() ? (
              <span className="font-semibold text-cream">
                {story.title.trim()}
                <span className="text-ash"> · </span>
              </span>
            ) : null}
            {truncate(story.message, 120)}
          </p>
        </div>

        {sent ? (
          /* ------------------------------ Sent ------------------------------ */
          <div className="mt-5">
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-gold/25 bg-gold/[0.06] px-4 py-3.5"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-gold/40 bg-gold/10 text-gold">
                <Check aria-hidden className="size-4" strokeWidth={2.6} />
              </span>
              <div className="min-w-0 text-[13px] leading-relaxed text-cream/90">
                <p className="font-semibold text-cream">
                  Your message is on its way to @{author}.
                </p>
                <p className="mt-0.5 text-ash">
                  They&apos;ll see it the next time they open their private
                  Messages inbox.
                </p>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-gold/90">
                  {sentAnonymously ? (
                    <>
                      <EyeOff aria-hidden className="size-3.5" />
                      Sent anonymously — @{author} won&apos;t see your username.
                    </>
                  ) : (
                    <>
                      <AtSign aria-hidden className="size-3.5" />
                      {viewerUsername
                        ? `Sent as @${viewerUsername}.`
                        : "Sent with your username."}
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setSentAnonymously(false);
                }}
                className="inline-flex h-12 flex-1 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] px-5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/45 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
              >
                Send another
              </button>
              <DialogClose className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-5 text-sm font-bold text-ink shadow-[0_12px_30px_-12px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]">
                Done
              </DialogClose>
            </div>
          </div>
        ) : !author ? (
          /* ------------------------ No public author ------------------------ */
          <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#17171a] px-4 py-3.5 text-[13px] leading-relaxed text-ash">
            Anonymous stories hide who wrote them, which keeps their author
            safe. You can still read it, save it, or share its link with
            someone who needs it.
          </div>
        ) : viewerReady && !viewerUsername ? (
          /* --------------------------- Signed out --------------------------- */
          <div className="mt-5 rounded-2xl border border-gold/25 bg-gold/[0.06] px-4 py-4">
            <p className="flex items-start gap-2 text-[13px] leading-relaxed text-cream/90">
              <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-gold" />
              <span>
                Sign in to send @{author} a private message. Only they will be
                able to read it — nothing is posted publicly.
              </span>
            </p>
            <Link
              href={loginHref}
              className="mt-3 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-5 py-2.5 text-xs font-bold text-ink shadow-[0_12px_30px_-12px_rgba(255,198,41,0.85)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
            >
              Sign in to message
            </Link>
            <p className="mt-2.5 text-[11px] leading-relaxed text-ash">
              New to LetItOut? You can create an account on the sign-in page.
            </p>
          </div>
        ) : isOwnStory ? (
          /* ---------------------------- Own story --------------------------- */
          <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#17171a] px-4 py-3.5 text-[13px] leading-relaxed text-ash">
            This is your own story. You&apos;ll find any messages people send
            you in your private{" "}
            <Link
              href="/messages"
              className="font-semibold text-gold underline-offset-4 hover:underline"
            >
              Messages inbox
            </Link>
            .
          </div>
        ) : (
          /* ------------------------------ Form ------------------------------ */
          <form onSubmit={handleSubmit} noValidate className="mt-5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={fieldId}
                className="text-xs font-semibold text-cream/85"
              >
                Your message
              </label>
              <span
                className={cn(
                  "text-[11px] tabular-nums",
                  MESSAGE_MAX_LENGTH - body.length < 40
                    ? "text-amber-200/90"
                    : "text-ash/75",
                )}
              >
                {body.length}/{MESSAGE_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id={fieldId}
              value={body}
              onChange={(event) => {
                setBody(event.target.value);
                if (error) setError("");
              }}
              maxLength={MESSAGE_MAX_LENGTH}
              rows={4}
              placeholder={`Say something kind or curious to @${author}...`}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${fieldId}-error` : `${fieldId}-hint`}
              autoFocus
              className="mt-1.5 min-h-[116px] w-full resize-y rounded-2xl border border-white/[0.08] bg-[#17171a] p-3.5 text-[15px] leading-relaxed text-cream placeholder:text-ash/50 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
            />

            {/* Send as */}
            <p className="mt-4 text-[11px] font-semibold tracking-[0.14em] text-ash/85 uppercase">
              Send as
            </p>
            <div
              className="mt-2 grid grid-cols-2 gap-2"
              role="group"
              aria-label="Choose how to send your message"
            >
              <button
                type="button"
                onClick={() => setIsAnonymous(false)}
                disabled={isPending}
                aria-pressed={!isAnonymous}
                className={cn(
                  "flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60",
                  !isAnonymous
                    ? "border-gold bg-gold/[0.1] text-cream shadow-[0_8px_24px_-14px_rgba(255,198,41,0.75)]"
                    : "border-white/[0.07] bg-[#18181b] text-cream/75 hover:border-gold/35",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-xl border",
                    !isAnonymous
                      ? "border-gold/40 bg-gold/15 text-gold"
                      : "border-white/10 bg-white/[0.04] text-ash",
                  )}
                >
                  <UserRound aria-hidden className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold">
                    {viewerUsername ? `@${viewerUsername}` : "Your username"}
                  </span>
                  <span className="block truncate text-[10px] text-ash">
                    Show who you are
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsAnonymous(true)}
                disabled={isPending}
                aria-pressed={isAnonymous}
                className={cn(
                  "flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60",
                  isAnonymous
                    ? "border-gold bg-gold/[0.1] text-cream shadow-[0_8px_24px_-14px_rgba(255,198,41,0.75)]"
                    : "border-white/[0.07] bg-[#18181b] text-cream/75 hover:border-gold/35",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-xl border",
                    isAnonymous
                      ? "border-gold/40 bg-gold/15 text-gold"
                      : "border-white/10 bg-white/[0.04] text-ash",
                  )}
                >
                  <EyeOff aria-hidden className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold">
                    Anonymous
                  </span>
                  <span className="block truncate text-[10px] text-ash">
                    Hide your username
                  </span>
                </span>
              </button>
            </div>
            <p id={`${fieldId}-hint`} className="mt-2 text-[11px] leading-relaxed text-ash">
              {isAnonymous
                ? `@${author} will see “Anonymous” instead of your username. We keep a private record only so moderators can act on abuse.`
                : `@${author} will see your username and can read this in their private inbox. No one else can.`}
            </p>

            {error ? (
              <div
                id={`${fieldId}-error`}
                role="alert"
                className="mt-3 rounded-2xl border border-red-400/25 bg-red-400/10 px-3.5 py-3 text-[13px] leading-relaxed text-red-200"
              >
                <p>{error}</p>
                {needsSignIn ? (
                  <Link
                    href={loginHref}
                    className="mt-2 inline-flex items-center rounded-full bg-gold px-4 py-1.5 text-xs font-bold text-ink transition-all hover:brightness-105"
                  >
                    Sign in to send
                  </Link>
                ) : null}
              </div>
            ) : null}

            <div className="mt-5 flex items-center gap-2.5">
              <DialogClose
                type="button"
                disabled={isPending}
                className="inline-flex h-12 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] px-5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98] disabled:opacity-60"
              >
                Cancel
              </DialogClose>
              <button
                type="submit"
                disabled={isPending || trimmed.length === 0}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-5 text-sm font-bold text-ink shadow-[0_12px_30px_-12px_rgba(255,198,41,0.85)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121214] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? (
                  <>
                    <Loader2 aria-hidden className="size-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  <>
                    <Send aria-hidden className="size-4" strokeWidth={2.4} />
                    {isAnonymous ? "Send anonymously" : "Send privately"}
                  </>
                )}
              </button>
            </div>

            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-ash/80">
              <MessageCircle
                aria-hidden
                className="mt-0.5 size-3.5 shrink-0 text-gold/80"
              />
              Messages are one-to-one and private. There are no public comments,
              and blocked or hurtful words are not sent.
            </p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
