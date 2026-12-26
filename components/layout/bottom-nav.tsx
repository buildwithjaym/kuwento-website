"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  ChevronRight,
  Heart,
  Info,
  LogIn,
  MessageCircle,
  NotebookPen,
  Settings,
  Settings2,
  UserPlus,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import {
  NAV_ITEMS,
  isNavActive,
  type NavItem,
} from "@/components/layout/nav-items";
import { useUnreadMessages } from "@/components/messages/messages-unread-provider";
import { TimeAgo } from "@/components/story/time-ago";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { truncate } from "@/lib/format";
import { useViewer } from "@/lib/use-viewer";
import { cn } from "@/lib/utils";

/** Primary mobile order puts Share in the raised center slot. */
const MOBILE_ITEMS = ["/", "/explore", "/share", "/random"]
  .map((href) => NAV_ITEMS.find((item) => item.href === href))
  .filter((item): item is NavItem => Boolean(item));

const DRAWER_LINKS = [
  {
    href: "/my-kwentos",
    label: "My stories",
    subtitle: "Published stories and anonymous ones only you can see",
    icon: NotebookPen,
  },
  {
    href: "/saved",
    label: "Saved stories",
    subtitle: "Read offline on this device",
    icon: Bookmark,
  },
  {
    href: "/more/settings",
    label: "Settings",
    subtitle: "Profile, username, and account",
    icon: Settings2,
  },
  {
    href: "/more",
    label: "More & help",
    subtitle: "About, how it works, privacy, guidelines",
    icon: Info,
  },
] as const;

function isDrawerLinkActive(pathname: string, href: string): boolean {
  if (href === "/more") {
    return (
      pathname === "/more" ||
      (pathname.startsWith("/more/") && !pathname.startsWith("/more/settings"))
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Mobile bottom navigation: Home · Explore · Share (raised center) · Random ·
 * Menu. The settings-gear Menu opens a side drawer with Messages (live unread
 * badge + recent replies), My stories, Saved, Settings and More.
 */
export function BottomNav() {
  const pathname = usePathname() ?? "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const { unreadCount, inboxMessages } = useUnreadMessages();
  const viewer = useViewer();

  const username = viewer.ready ? viewer.username : null;
  const loginHref = `/login?next=${encodeURIComponent(pathname)}`;
  const signupHref = `${loginHref}&mode=signup`;
  const unreadPreviews = (inboxMessages ?? [])
    .filter((message) => !message.read_at)
    .slice(0, 2);
  const latest = inboxMessages?.[0] ?? null;

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-[min(88vw,360px)] max-w-[360px] gap-0 border-l border-white/[0.08] bg-[#101012] p-0 text-cream sm:max-w-[360px]"
        >
          <SheetTitle className="sr-only">Menu and messages</SheetTitle>
          <SheetDescription className="sr-only">
            Open your messages, stories, saved stories, and settings.
          </SheetDescription>

          <div className="flex h-full flex-col overflow-y-auto overscroll-contain px-4 pt-[max(18px,env(safe-area-inset-top))] pb-[max(22px,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-2">
              <Link
                href="/"
                onClick={closeMenu}
                aria-label="LetItOut — home"
                className="inline-flex rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                <Logo size="sm" tagline href={null} />
              </Link>
              <SheetClose
                aria-label="Close menu"
                className="grid size-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.03] text-ash transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
              >
                <X aria-hidden className="size-4" strokeWidth={2.4} />
              </SheetClose>
            </div>

            {/* Account card */}
            {!viewer.ready ? (
              <div
                aria-hidden
                className="mt-4 h-[74px] animate-pulse rounded-2xl border border-white/[0.05] bg-white/[0.025]"
              />
            ) : username ? (
              <Link
                href={`/${username}`}
                onClick={closeMenu}
                className="surface-card mt-4 flex items-center gap-3 rounded-2xl p-3.5 transition-colors hover:border-gold/35"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#FFDD6B] to-[#E5A817] font-display text-lg font-bold text-ink">
                  {username.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-cream">
                    @{username}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-ash">
                    Your public storyteller page
                  </span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-4 shrink-0 text-ash/70"
                />
              </Link>
            ) : (
              <div className="surface-card mt-4 rounded-2xl p-3.5">
                <p className="text-sm font-bold text-cream">
                  Welcome to LetItOut
                </p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-ash">
                  Sign in to share stories and get reply notifications.
                </p>
                <div className="mt-3 flex gap-2">
                  <Link
                    href={loginHref}
                    onClick={closeMenu}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gold px-3 py-2 text-[11.5px] font-bold text-ink transition-all hover:brightness-105"
                  >
                    <LogIn aria-hidden className="size-3.5" />
                    Sign in
                  </Link>
                  <Link
                    href={signupHref}
                    onClick={closeMenu}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-3 py-2 text-[11.5px] font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
                  >
                    <UserPlus aria-hidden className="size-3.5" />
                    Create account
                  </Link>
                </div>
              </div>
            )}

            {/* Messages shortcut */}
            <div className="relative mt-4 overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-br from-gold/[0.16] via-gold/[0.06] to-transparent">
              <span
                aria-hidden
                className="pointer-events-none absolute -top-10 -right-8 size-28 rounded-full bg-gold/15 blur-2xl"
              />
              <Link
                href="/messages"
                onClick={closeMenu}
                className="relative flex items-start gap-3 p-4 transition-colors outline-none hover:bg-white/[0.02] focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-inset"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#FFDD6B] via-[#FFC629] to-[#E5A817] text-ink shadow-[0_8px_24px_-8px_rgba(255,198,41,0.9)]">
                  <MessageCircle
                    aria-hidden
                    className="size-5"
                    strokeWidth={2.4}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-bold text-cream">
                      Messages
                    </span>
                    {unreadCount > 0 ? (
                      <span className="inline-flex h-5 items-center rounded-full bg-gold px-2 text-[10px] leading-none font-extrabold text-ink shadow-[0_4px_12px_-2px_rgba(255,198,41,0.9)]">
                        {unreadCount > 99 ? "99+" : unreadCount} new
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] leading-relaxed text-cream/70">
                    {latest
                      ? `${latest.is_anonymous || !latest.sender_username ? "Someone" : `@${latest.sender_username}`}: ${truncate(latest.body, 64)}`
                      : "Replies on your stories live here. Open to chat back."}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="mt-1 size-4 shrink-0 text-gold"
                />
              </Link>

              {unreadPreviews.length > 0 ? (
                <div className="relative space-y-0.5 border-t border-gold/15 px-2 pb-2 pt-1.5">
                  {unreadPreviews.map((message) => {
                    const who =
                      message.is_anonymous || !message.sender_username
                        ? "Anonymous"
                        : `@${message.sender_username}`;
                    return (
                      <Link
                        key={message.id}
                        href={`/messages?story=${message.story_id}`}
                        onClick={closeMenu}
                        className="flex items-center gap-2 rounded-2xl px-2 py-2 transition-colors outline-none hover:bg-white/[0.05] focus-visible:ring-2 focus-visible:ring-gold/70"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-cream">
                            <span className="truncate">{who}</span>
                            <span className="shrink-0 text-[10px] font-normal text-ash/70">
                              <TimeAgo iso={message.created_at} />
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-ash">
                            {truncate(message.body, 52)}
                          </span>
                        </span>
                        <ChevronRight
                          aria-hidden
                          className="size-3.5 shrink-0 text-gold/70"
                        />
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* Drawer navigation */}
            <p className="mt-5 px-1.5 text-[10px] font-bold tracking-[0.16em] text-ash/60 uppercase">
              Your space
            </p>
            <div className="mt-1.5 overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02]">
              {DRAWER_LINKS.map((item, index) => {
                const Icon = item.icon;
                const active = isDrawerLinkActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMenu}
                    className={cn(
                      "flex items-center gap-3 px-3 py-3 transition-colors outline-none hover:bg-white/[0.04] focus-visible:bg-white/[0.05]",
                      index > 0 && "border-t border-white/[0.05]",
                      active && "bg-gold/[0.07]",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full border",
                        active
                          ? "border-gold/35 bg-gold/15 text-gold"
                          : "border-white/10 bg-white/[0.03] text-ash",
                      )}
                    >
                      <Icon aria-hidden className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-[13.5px] font-semibold",
                          active ? "text-gold" : "text-cream",
                        )}
                      >
                        {item.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-ash">
                        {item.subtitle}
                      </span>
                    </span>
                    <ChevronRight
                      aria-hidden
                      className="size-4 shrink-0 text-ash/50"
                    />
                  </Link>
                );
              })}
            </div>

            <p className="mt-auto flex items-center justify-center gap-1.5 pt-6 text-[10.5px] text-ash/60">
              Made with
              <Heart aria-hidden className="size-3 fill-gold text-gold" />
              in the Philippines · LetItOut
            </p>
          </div>
        </SheetContent>
      </Sheet>

      <nav
        aria-label="Primary"
        className="glass-dark fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.07] pb-safe md:hidden"
      >
        <div className="mx-auto grid h-[66px] max-w-lg grid-cols-5 items-stretch px-1 sm:px-2">
          {MOBILE_ITEMS.map((item) => {
            const active = isNavActive(pathname, item);
            const Icon = item.icon;

            if (item.share) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="group relative flex flex-col items-center justify-end pb-2 outline-none"
                >
                  <span
                    className={cn(
                      "absolute -top-[22px] grid size-[54px] place-items-center rounded-full text-ink transition-all duration-200 group-active:scale-95",
                      "bg-gradient-to-br from-[#FFDD6B] via-[#FFC629] to-[#E5A817]",
                      "shadow-[0_10px_28px_-6px_rgba(255,198,41,0.65),0_0_0_5px_rgba(255,198,41,0.13)]",
                      active && "gold-glow scale-105",
                    )}
                  >
                    <Icon aria-hidden className="size-7" strokeWidth={2.6} />
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-semibold tracking-wide transition-colors",
                      active ? "text-gold" : "text-gold/80",
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl outline-none transition-colors focus-visible:bg-white/5",
                  active ? "text-gold" : "text-[#8b8b93] hover:text-cream",
                )}
              >
                <Icon
                  aria-hidden
                  className={cn(
                    "size-[22px] transition-transform",
                    active && "scale-105",
                  )}
                  strokeWidth={active ? 2.5 : 2}
                />
                <span className="text-[10px] font-medium tracking-wide">
                  {item.label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-label={
              unreadCount > 0
                ? `Open menu and settings — ${unreadCount} unread ${
                    unreadCount === 1 ? "message" : "messages"
                  }`
                : "Open menu and settings"
            }
            className="flex flex-col items-center justify-center gap-1 rounded-xl text-[#8b8b93] outline-none transition-colors hover:text-cream focus-visible:bg-white/5"
          >
            <span className="relative">
              <Settings
                aria-hidden
                className={cn(
                  "size-[22px] transition-transform duration-200",
                  menuOpen && "rotate-45",
                )}
                strokeWidth={2}
              />
              {unreadCount > 0 ? (
                <span className="absolute -top-1.5 -right-2 grid h-[16px] min-w-[16px] place-items-center rounded-full bg-gold px-0.5 text-[9px] leading-none font-extrabold text-ink ring-2 ring-[#0b0b0d]">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </span>
            <span className="text-[10px] font-medium tracking-wide">
              Menu
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
