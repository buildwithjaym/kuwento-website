import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

/** Brand banner: golden sunset over layered hills with the script wordmark. */
export function BrandBanner({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "sunset-hills relative isolate overflow-hidden rounded-3xl border border-white/10",
        className,
      )}
    >
      <div aria-hidden className="starfield absolute inset-0 opacity-70" />
      <div
        aria-hidden
        className="absolute bottom-[-38%] left-1/2 h-[75%] w-[85%] -translate-x-1/2 rounded-full bg-gold/30 blur-3xl"
      />
      <svg
        aria-hidden
        viewBox="0 0 400 120"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-[50%] w-full"
      >
        <path
          d="M0 120 V78 L38 56 L66 74 L104 38 L142 70 L178 50 L214 82 L252 44 L290 72 L330 40 L365 66 L400 52 V120 Z"
          fill="#0a0a0c"
          opacity="0.9"
        />
        <path
          d="M0 120 V94 L46 76 L92 98 L140 70 L196 100 L244 76 L300 102 L350 80 L400 96 V120 Z"
          fill="#050506"
        />
      </svg>
      <div className="relative z-10 flex h-full flex-col items-center justify-center gap-1.5 px-6 py-9">
        <Logo size="lg" tagline href={null} />
        <p className="mt-2 text-[10px] font-semibold tracking-[0.24em] text-cream/65 uppercase">
          Discover · Share · Connect
        </p>
      </div>
    </div>
  );
}
