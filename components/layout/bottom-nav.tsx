"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isNavActive } from "@/components/layout/nav-items";
import { cn } from "@/lib/utils";

/**
 * Mobile bottom navigation: exactly four items.
 * Home · Explore · Random · Share (gold circle, far right).
 */
export function BottomNav() {
  const pathname = usePathname() ?? "/";

  return (
    <nav
      aria-label="Primary"
      className="glass-dark fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.07] pb-safe md:hidden"
    >
      <div className="mx-auto grid h-[66px] max-w-lg grid-cols-4 items-stretch px-2">
        {NAV_ITEMS.map((item) => {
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
                className={cn("size-[22px] transition-transform", active && "scale-105")}
                strokeWidth={active ? 2.5 : 2}
              />
              <span className="text-[10px] font-medium tracking-wide">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
