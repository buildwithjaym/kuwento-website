import Link from "next/link";
import { Compass, Map, Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-66px)] w-full max-w-xl flex-col items-center justify-center overflow-hidden px-4 py-12 text-center md:min-h-dvh">
      <div aria-hidden className="sunset-hills absolute inset-0 -z-10 opacity-60" />
      <div aria-hidden className="starfield absolute inset-0 -z-10 opacity-60" />

      <Logo size="lg" tagline href="/" />

      <p className="mt-8 font-display text-[64px] leading-none font-medium text-gold-gradient">
        404
      </p>
      <h1 className="mt-3 font-display text-[26px] leading-tight font-medium text-cream sm:text-3xl">
        This place has no story yet.
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ash">
        The page you&apos;re looking for may have been moved, removed, or never
        existed. There are plenty of other kwentos waiting for you.
      </p>

      <div className="mt-7 flex w-full max-w-xs flex-col gap-2.5">
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-5 py-3 text-sm font-bold text-ink shadow-[0_12px_32px_-10px_rgba(255,198,41,0.8)] transition-all hover:brightness-105"
        >
          <Map aria-hidden className="size-4" />
          Back to the map
        </Link>
        <Link
          href="/explore"
          className="inline-flex items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.03] px-5 py-3 text-sm font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
        >
          <Compass aria-hidden className="size-4" />
          Explore stories
        </Link>
        <Link
          href="/share"
          className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-2 text-xs font-semibold text-gold/90 transition-colors hover:text-gold"
        >
          <Sparkles aria-hidden className="size-3.5" />
          Share your kwento
        </Link>
      </div>
    </main>
  );
}
