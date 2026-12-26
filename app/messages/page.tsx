import type { Metadata } from "next";
import Link from "next/link";
import {
  Bell,
  EyeOff,
  Inbox,
  LogIn,
  MessageCircle,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { MessagesInbox } from "@/components/messages/messages-inbox";
import { getSessionProfile } from "@/lib/auth";
import { getMyMessages } from "@/lib/data/messages";

export const instant = false;

export const metadata: Metadata = {
  title: "Messages",
  description:
    "Get notified when people reply on your LetItOut story threads. Anyone can read and reply on the story; only you get these notifications.",
};

export default async function MessagesPage() {
  const session = await getSessionProfile();

  if (!session?.profile) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
        <div className="flex items-center justify-between">
          <BackButton fallbackHref="/more" />
          <h1 className="text-[15px] font-semibold tracking-tight text-cream">
            Messages
          </h1>
          <span className="grid size-10 place-items-center text-gold" aria-hidden>
            <MessageCircle className="size-5" />
          </span>
        </div>

        <div className="animate-rise surface-card relative mt-5 overflow-hidden rounded-3xl p-5 sm:p-7">
          <span
            aria-hidden
            className="animate-glow pointer-events-none absolute -top-16 -right-14 size-48 rounded-full bg-gold/15 blur-3xl"
          />
          <div className="relative">
            <div className="grid size-14 place-items-center rounded-2xl border border-gold/35 bg-gold/10 text-gold shadow-[0_0_36px_-10px_rgba(255,198,41,0.7)]">
              <Bell aria-hidden className="size-6" strokeWidth={2.2} />
            </div>
            <h2 className="mt-5 font-display text-[27px] leading-[1.15] font-medium tracking-tight text-cream sm:text-4xl">
              Sign in to see who replied to your stories.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ash">
              When someone posts on one of your story threads, you&apos;ll get
              a notification here. The thread itself is public, so anyone can
              read it and reply.
            </p>

            <ul className="mt-5 space-y-3 text-[13px] leading-relaxed text-ash">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-gold">
                  <MessageCircle aria-hidden className="size-4" />
                </span>
                <span>
                  <strong className="block text-sm font-semibold text-cream">
                    Public threads, private notifications
                  </strong>
                  Replies are visible on the story for everyone. This inbox is
                  your private heads-up — only you.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-gold">
                  <EyeOff aria-hidden className="size-4" />
                </span>
                <span>
                  <strong className="block text-sm font-semibold text-cream">
                    Anonymous stories included
                  </strong>
                  Even anonymous stories can receive messages. Your identity
                  stays hidden on the story, and replies still reach you here.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-gold">
                  <ShieldCheck aria-hidden className="size-4" />
                </span>
                <span>
                  <strong className="block text-sm font-semibold text-cream">
                    Blocked words never get through
                  </strong>
                  Hurtful or abusive language is stopped before it is posted.
                </span>
              </li>
            </ul>

            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                href="/login?next=/messages"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 py-3.5 text-[15px] font-bold text-ink shadow-[0_14px_36px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b1b1e] active:scale-[0.99]"
              >
                <LogIn aria-hidden className="size-4" />
                Sign in
              </Link>
              <Link
                href="/login?next=/messages&mode=signup"
                className="flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
              >
                <UserPlus aria-hidden className="size-4" />
                Create an account
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const profile = session.profile;
  const { messages, reachable, ready } = await getMyMessages();
  const unreadCount = messages.filter((message) => !message.read_at).length;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/more" />
        <h1 className="text-[15px] font-semibold tracking-tight text-cream">
          Messages
        </h1>
        <span className="grid size-10 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold" aria-hidden>
          <MessageCircle className="size-5" />
        </span>
      </div>

      <header className="mt-4">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
          Your story activity
        </p>
        <h2 className="mt-1.5 font-display text-[30px] leading-[1.1] font-medium tracking-tight text-cream sm:text-4xl">
          Replies on your stories.
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-ash">
          Messages people post on the public threads for stories shared by{" "}
          <Link
            href={`/${profile.username}`}
            className="font-semibold text-gold/90 underline-offset-4 hover:text-gold hover:underline"
          >
            @{profile.username}
          </Link>
          . Anyone can read and reply on the story; only you get notified here.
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

      {reachable && ready ? (
        <MessagesInbox initialMessages={messages} />
      ) : reachable ? (
        <div className="surface-card animate-rise mt-5 rounded-3xl px-6 py-10 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
            <Inbox aria-hidden className="size-6" />
          </div>
          <p className="mt-4 font-display text-xl leading-snug text-cream">
            Story messages aren&apos;t switched on yet.
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-ash">
            Once the site owner enables story threads, replies on your stories
            will appear here. Your stories and drafts are unaffected.
          </p>
          <Link
            href="/my-kwentos"
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2.5 text-xs font-bold text-ink transition-all hover:brightness-105"
          >
            Back to my stories
          </Link>
        </div>
      ) : (
        <div className="surface-card animate-rise mt-5 rounded-3xl px-6 py-10 text-center">
          <p className="font-display text-xl leading-snug text-cream">
            We couldn&apos;t load your messages right now.
          </p>
          <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-ash">
            Please refresh in a moment. Nothing was lost.
          </p>
        </div>
      )}
    </div>
  );
}
