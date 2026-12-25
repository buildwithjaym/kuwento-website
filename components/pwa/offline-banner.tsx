"use client";

import Link from "next/link";
import { Bookmark, WifiOff } from "lucide-react";
import { useIsOnline } from "@/lib/pwa";

/**
 * A small, calm reminder when the device loses connectivity. Links straight
 * to the device-local saved stories so low-signal readers always have a way in.
 */
export function OfflineBanner() {
  const online = useIsOnline();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[max(10px,env(safe-area-inset-top))] z-[80] flex justify-center px-4"
    >
      <div className="animate-rise glass-dark pointer-events-auto flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-full border border-gold/25 py-1.5 pr-1.5 pl-3.5 text-xs shadow-[0_14px_40px_-14px_rgba(0,0,0,0.9)]">
        <WifiOff aria-hidden className="size-3.5 shrink-0 text-gold" />
        <span className="truncate font-semibold text-cream">
          You&apos;re offline
        </span>
        <Link
          href="/saved"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold px-3 py-1.5 font-bold text-ink transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111113] active:scale-95"
        >
          <Bookmark aria-hidden className="size-3.5" />
          Saved kwentos
        </Link>
      </div>
    </div>
  );
}
