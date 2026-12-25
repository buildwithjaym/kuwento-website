import Link from "next/link";
import { AtSign, Lock, LogIn, ShieldCheck, UserPlus, Zap } from "lucide-react";
import { BackButton } from "@/components/layout/back-button";

const PERKS = [
  {
    icon: Zap,
    title: "Preview before publishing",
    body: "Review your kwento, choose your name or go anonymous, then confirm.",
  },
  {
    icon: AtSign,
    title: "Your own storyteller page",
    body: "kwento.site/your_username collects the kwentos you share with your name.",
  },
  {
    icon: ShieldCheck,
    title: "Identity stays private",
    body: "Share with your username or post anonymously. Your email is never shown.",
  },
] as const;

/**
 * Shown on /share when nobody is signed in. Sharing requires an account so
 * every kwento is tied to an accountable profile and the map stays human and
 * spam-free; the storyteller can still choose to hide their username publicly.
 */
export function ShareAuthGate() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/" />
        <h1 className="text-[15px] font-semibold tracking-tight text-cream">
          Share Your Kwento
        </h1>
        <span className="grid size-10 place-items-center text-gold" aria-hidden>
          <UserPlus className="size-5" />
        </span>
      </div>

      <div className="animate-rise surface-card relative mt-5 overflow-hidden rounded-3xl p-5 sm:p-7">
        <span
          aria-hidden
          className="animate-glow pointer-events-none absolute -top-16 -right-14 size-48 rounded-full bg-gold/15 blur-3xl"
        />

        <div className="relative">
          <div className="grid size-14 place-items-center rounded-2xl border border-gold/35 bg-gold/10 text-gold shadow-[0_0_36px_-10px_rgba(255,198,41,0.7)]">
            <Lock aria-hidden className="size-6" strokeWidth={2.2} />
          </div>
          <h2 className="mt-5 font-display text-[27px] leading-[1.15] font-medium tracking-tight text-cream sm:text-4xl">
            Create an account to share your kwento.
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ash">
            Every story on KWENTO is tied to an account — never your real name
            or email. Share with your username or post anonymously; an account
            takes less than a minute and keeps the map human.
          </p>

          <ul className="mt-5 space-y-3">
            {PERKS.map((perk) => (
              <li key={perk.title} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-gold">
                  <perk.icon aria-hidden className="size-4" strokeWidth={2.2} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-cream">
                    {perk.title}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-ash">
                    {perk.body}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href="/login?next=/share&mode=signup"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-6 py-3.5 text-[15px] font-bold text-ink shadow-[0_14px_36px_-10px_rgba(255,198,41,0.8)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b1b1e] active:scale-[0.99]"
            >
              <UserPlus aria-hidden className="size-4" strokeWidth={2.4} />
              Create an account
            </Link>
            <Link
              href="/login?next=/share"
              className="flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-cream transition-all outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.99]"
            >
              <LogIn aria-hidden className="size-4" />
              I already have an account
            </Link>
          </div>

          <p className="mt-5 text-center text-xs text-ash">
            Just here to read?{" "}
            <Link
              href="/explore"
              className="font-semibold text-gold/90 underline-offset-4 transition-colors hover:text-gold hover:underline"
            >
              Explore stories
            </Link>{" "}
            — no account needed.
          </p>
        </div>
      </div>
    </div>
  );
}
