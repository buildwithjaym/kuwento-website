"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, CircleEllipsis, Heart, NotebookPen } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { NAV_ITEMS, isNavActive } from "@/components/layout/nav-items";
import { cn } from "@/lib/utils";

/** Desktop sidebar: same four primary actions, same visual hierarchy. */
export function Sidebar() {
  const pathname = usePathname() ?? "/";

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/[0.06] bg-[#0c0c0f]/95 px-5 py-7 backdrop-blur-xl md:flex">
      <div className="flex justify-center px-2">
        <Logo size="md" tagline href="/" />
      </div>

      <nav aria-label="Primary" className="mt-10 flex flex-1 flex-col gap-1.5">
        {NAV_ITEMS.map((item) => {
          const active = isNavActive(pathname, item);
          const Icon = item.icon;

          if (item.share) {
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group mt-4 flex items-center justify-center gap-2.5 rounded-full bg-gradient-to-br from-[#FFDD6B] via-[#FFC629] to-[#E5A817] px-5 py-3.5 text-[15px] font-bold text-ink transition-all duration-200 outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c0f] active:scale-[0.98]",
                  "shadow-[0_10px_30px_-8px_rgba(255,198,41,0.65)]",
                  active && "gold-glow",
                )}
              >
                <span className="grid size-7 place-items-center rounded-full bg-ink/90 text-gold">
                  <Icon aria-hidden className="size-5" strokeWidth={2.8} />
                </span>
                {item.label} Your Kwento
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] font-medium transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-gold/60",
                active
                  ? "bg-gold/10 text-gold"
                  : "text-[#9898a0] hover:bg-white/[0.04] hover:text-cream",
              )}
            >
              <Icon
                aria-hidden
                className={cn("size-5", active && "drop-shadow-[0_0_8px_rgba(255,198,41,0.55)]")}
                strokeWidth={active ? 2.5 : 2}
              />
              {item.label}
              {active ? (
                <span className="ml-auto size-1.5 rounded-full bg-gold shadow-[0_0_8px_rgba(255,198,41,0.9)]" />
              ) : null}
            </Link>
          );
        })}

        <div className="mt-auto space-y-2">
          <Link
            href="/my-kwentos"
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold/60",
              pathname.startsWith("/my-kwentos")
                ? "bg-gold/10 text-gold"
                : "text-[#8b8b93] hover:bg-white/[0.04] hover:text-cream",
            )}
          >
            <NotebookPen aria-hidden className="size-[18px]" />
            My Kwentos
            {pathname.startsWith("/my-kwentos") ? (
              <span className="ml-auto size-1.5 rounded-full bg-gold shadow-[0_0_8px_rgba(255,198,41,0.9)]" />
            ) : null}
          </Link>
          <Link
            href="/saved"
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold/60",
              pathname.startsWith("/saved")
                ? "bg-gold/10 text-gold"
                : "text-[#8b8b93] hover:bg-white/[0.04] hover:text-cream",
            )}
          >
            <Bookmark aria-hidden className="size-[18px]" />
            Saved kwentos
            {pathname.startsWith("/saved") ? (
              <span className="ml-auto size-1.5 rounded-full bg-gold shadow-[0_0_8px_rgba(255,198,41,0.9)]" />
            ) : null}
          </Link>
          <Link
            href="/more"
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold/60",
              pathname.startsWith("/more")
                ? "bg-white/[0.05] text-cream"
                : "text-[#8b8b93] hover:bg-white/[0.04] hover:text-cream",
            )}
          >
            <CircleEllipsis aria-hidden className="size-[18px]" />
            More
          </Link>
          <p className="flex items-center gap-1.5 px-3.5 pt-2 text-[11px] text-[#6f6f77]">
            Made with <Heart aria-hidden className="size-3 fill-gold text-gold" /> in
            the Philippines
          </p>
        </div>
      </nav>
    </aside>
  );
}
