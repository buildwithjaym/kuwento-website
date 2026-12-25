"use client";

import Link from "next/link";
import { Bookmark, RefreshCw, WifiOff } from "lucide-react";
import { useIsOnline } from "@/lib/pwa";
import { useSavedStories } from "@/lib/use-saved-stories";

export function OfflineView() {
  const online = useIsOnline();
  const saved = useSavedStories();
  const savedCount = saved.length;

  return (
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-lg flex-col items-center justify-center px-4 pt-[max(24px,env(safe-area-inset-top))] pb-32 text-center md:min-h-[75dvh] md:px-8 md:pb-16">
      <div className="animate-rise surface-card relative w-full overflow-hidden rounded-3xl p-6 sm:p-8">
        <span
          aria-hidden
          className="pointer-events-none absolute -top-20 left-1/2 size-52 -translate-x-1/2 rounded-full bg-gold/10 blur-3xl"
        />
        <div className="relative">
          <span className="mx-auto grid size-16 place-items-center rounded-full border border-gold/30 bg-gold/10 text-gold shadow-[0_0_40px_-12px_rgba(255,198,41,0.7)]">
            {online ? (
              <RefreshCw aria-hidden className="size-7" />
            ) : (
              <WifiOff aria-hidden className="size-7" />
            )}
          </span>

          <h1 className="mt-5 font-display text-[30px] leading-[1.12] font-medium tracking-tight text-cream sm:text-4xl">
            {online ? "You're back online." : "You're offline."}
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ash">
            {online
              ? "Your connection is back. Open the map for new kwentos, or keep reading the ones you saved on this device."
              : "No signal? Your saved kwentos are still here on this device, ready to read without a connection."}
          </p>

          {savedCount > 0 ? (
            <p className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-full border border-gold/25 bg-gold/[0.08] px-3.5 py-1.5 text-xs font-semibold text-gold">
              <Bookmark aria-hidden className="size-3.5 fill-gold" />
              {savedCount} saved {savedCount === 1 ? "kwento" : "kwentos"} on this
              device
            </p>
          ) : (
            <p className="mx-auto mt-4 max-w-xs text-xs leading-relaxed text-ash/75">
              You haven&apos;t saved any kwentos yet. When you&apos;re back
              online, tap Save on any story to keep it for offline reading.
            </p>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href="/saved"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 py-3.5 text-[15px] font-bold text-ink shadow-[0_14px_36px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141416] active:scale-[0.99]"
            >
              <Bookmark aria-hidden className="size-4" />
              {savedCount > 0 ? "Read saved kwentos" : "Open saved kwentos"}
            </Link>

            {online ? (
              <Link
                href="/"
                className="flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
              >
                Back to the map
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
              >
                <RefreshCw aria-hidden className="size-4" />
                Try again
              </button>
            )}
          </div>

          <p className="mt-5 text-[11px] leading-relaxed text-ash/70">
            Saved kwentos live only in this browser on this device. New stories
            need a connection.
          </p>
        </div>
      </div>
    </div>
  );
}
