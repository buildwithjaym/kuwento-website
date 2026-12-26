import type { Metadata } from "next";
import Link from "next/link";
import {
  Bookmark,
  ChevronRight,
  Flag,
  Heart,
  HeartHandshake,
  Info,
  LogIn,
  MessageCircle,
  NotebookPen,
  Route,
  Settings2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandBanner } from "@/components/brand/brand-banner";
import { InstallAppCard } from "@/components/pwa/install-app-card";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { getSessionProfile } from "@/lib/auth";
import { SITE_HOST } from "@/lib/brand";
import { getMyMessages } from "@/lib/data/messages";
import { initials, profileName } from "@/lib/format";

export const instant = false;

export const metadata: Metadata = {
  title: "More",
  description:
    "About LetItOut, how it works, privacy, guidelines, messages, settings, and more.",
};

const MENU_ITEMS = [
  {
    href: "/more/about",
    title: "About LetItOut",
    subtitle: "A little story from somewhere.",
    icon: Info,
  },
  {
    href: "/more/how-it-works",
    title: "How LetItOut Works",
    subtitle: "Discover, share, connect — step by step.",
    icon: Route,
  },
  {
    href: "/my-kwentos",
    title: "My Stories",
    subtitle: "Your stories, including anonymous ones only you can see.",
    icon: NotebookPen,
  },
  {
    href: "/messages",
    title: "Messages",
    subtitle: "Private notes people sent you about your stories.",
    icon: MessageCircle,
  },
  {
    href: "/saved",
    title: "Saved Stories",
    subtitle: "Read offline — stored privately on this device.",
    icon: Bookmark,
  },
  {
    href: "/more/privacy",
    title: "Privacy Policy",
    subtitle: "How we protect your identity.",
    icon: ShieldCheck,
  },
  {
    href: "/more/guidelines",
    title: "Community Guidelines",
    subtitle: "Keeping LetItOut kind and safe.",
    icon: HeartHandshake,
  },
  {
    href: "/report",
    title: "Report a Story",
    subtitle: "Help keep LetItOut safe.",
    icon: Flag,
  },
  {
    href: "/more/settings",
    title: "Settings",
    subtitle: "Account, username, notifications and more.",
    icon: Settings2,
  },
];

export default async function MorePage() {
  const session = await getSessionProfile();
  const inbox = session?.profile ? await getMyMessages() : null;
  const unreadCount =
    inbox?.reachable && inbox.ready
      ? inbox.messages.filter((message) => !message.read_at).length
      : 0;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-[max(20px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-[32px] leading-none font-medium tracking-tight text-cream md:text-4xl">
            More
          </h1>
          <p className="mt-2 text-[13px] text-ash">A little more about LetItOut.</p>
        </div>
        <Link
          href="/more/settings"
          aria-label="Open settings"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-cream/90 transition-all outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
        >
          <Settings2 aria-hidden className="size-5" />
        </Link>
      </header>

      <BrandBanner className="mt-5 h-48 sm:h-56" />

      {/* Account card */}
      <section className="mt-5">
        {session?.profile ? (
          <div className="surface-card rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <Link
                href={`/${session.profile.username}`}
                className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#FFDD6B] to-[#E5A817] font-display text-lg font-bold text-ink"
              >
                {initials(profileName(session.profile))}
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/${session.profile.username}`}
                  className="block truncate font-semibold text-cream transition-colors hover:text-gold"
                >
                  {profileName(session.profile)}
                </Link>
                <p className="truncate text-xs text-ash">
                  {SITE_HOST}/{session.profile.username}
                </p>
              </div>
              <SignOutButton compact className="size-9 !px-0" />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href="/my-kwentos"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gold/10 px-4 py-2 text-xs font-bold text-gold ring-1 ring-gold/30 transition-colors hover:bg-gold/15"
              >
                <NotebookPen aria-hidden className="size-3.5" />
                My Stories
              </Link>
              <Link
                href="/messages"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-4 py-2 text-xs font-semibold text-cream/90 transition-colors hover:border-gold/40 hover:text-gold"
              >
                <MessageCircle aria-hidden className="size-3.5" />
                Messages
                {unreadCount > 0 ? (
                  <span className="grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-extrabold text-ink">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                ) : null}
              </Link>
              <Link
                href={`/${session.profile.username}`}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-4 py-2 text-xs font-semibold text-cream/90 transition-colors hover:border-gold/40 hover:text-gold"
              >
                View my public page
              </Link>
              {session.profile.is_admin ? (
                <Link
                  href="/admin"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gold/10 px-4 py-2 text-xs font-bold text-gold ring-1 ring-gold/30 transition-colors hover:bg-gold/15"
                >
                  <ShieldCheck aria-hidden className="size-3.5" />
                  Moderation dashboard
                </Link>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="surface-card rounded-2xl p-4">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
                <Sparkles aria-hidden className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-semibold text-cream">
                  Have a username?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ash">
                  Sign in with email and password to claim{" "}
                  <span className="text-gold/90">{SITE_HOST}/your_username</span> and
                  collect the stories you share.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href="/login?next=/more"
                    className="inline-flex items-center gap-1.5 rounded-full bg-gold px-4 py-2 text-xs font-bold text-ink transition-all hover:brightness-105"
                  >
                    <LogIn aria-hidden className="size-3.5" />
                    Sign in
                  </Link>
                  <Link
                    href="/more/settings"
                    className="inline-flex items-center rounded-full border border-white/12 px-4 py-2 text-xs font-semibold text-cream/85 transition-colors hover:border-gold/40 hover:text-gold"
                  >
                    Account settings
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Menu */}
      <nav aria-label="More" className="surface-card mt-5 overflow-hidden rounded-2xl">
        {MENU_ITEMS.map((item, index) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center gap-3.5 px-4 py-3.5 transition-colors outline-none hover:bg-white/[0.035] focus-visible:bg-white/[0.05] ${
                index > 0 ? "border-t border-white/[0.06]" : ""
              }`}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold transition-transform group-hover:scale-105">
                <Icon aria-hidden className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-cream">
                  {item.title}
                </span>
                <span className="mt-0.5 block truncate text-xs text-ash">
                  {item.subtitle}
                </span>
              </span>
              {item.href === "/messages" && unreadCount > 0 ? (
                <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-gold px-1.5 text-[11px] font-extrabold text-ink shadow-[0_4px_14px_-4px_rgba(255,198,41,0.9)]">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-ash/70 transition-transform group-hover:translate-x-0.5 group-hover:text-gold"
              />
            </Link>
          );
        })}
      </nav>

      <InstallAppCard className="mt-5" />

      {!session?.profile?.is_admin ? (
        <p className="mt-5 text-center text-[11px] text-ash/70">
          Are you a LetItOut moderator?{" "}
          <Link
            href="/login?next=/admin"
            className="font-semibold text-gold/85 underline-offset-4 hover:text-gold hover:underline"
          >
            Moderator sign in
          </Link>
        </p>
      ) : null}

      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] text-ash/70">
        Made with <Heart aria-hidden className="size-3 fill-gold text-gold" /> in the
        Philippines · LetItOut
      </p>
    </div>
  );
}
