import Link from "next/link";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type LogoSize = "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<LogoSize, { text: string; swoosh: string; spark: string }> = {
  sm: { text: "text-[26px]", swoosh: "h-2 w-[86%] -mt-1.5", spark: "size-3 -right-3 -top-1.5" },
  md: { text: "text-[34px]", swoosh: "h-2.5 w-[88%] -mt-2", spark: "size-3.5 -right-4 -top-2" },
  lg: { text: "text-6xl", swoosh: "h-3.5 w-[90%] -mt-3", spark: "size-5 -right-6 -top-3" },
  xl: { text: "text-7xl sm:text-8xl", swoosh: "h-4 w-[92%] -mt-4", spark: "size-6 -right-7 -top-4" },
};

interface LogoProps {
  size?: LogoSize;
  tagline?: boolean;
  href?: string | null;
  className?: string;
  taglineClassName?: string;
}

export function Logo({
  size = "md",
  tagline = false,
  href = "/",
  className,
  taglineClassName,
}: LogoProps) {
  const s = SIZE_CLASSES[size];

  const content = (
    <span className={cn("inline-flex select-none flex-col items-center", className)}>
      <span className={cn("relative inline-block font-script leading-none tracking-tight", s.text)}>
        <span className="text-gold-gradient drop-shadow-[0_4px_24px_rgba(255,198,41,0.28)]">
          LetItOut
        </span>
        <Sparkles
          aria-hidden
          className={cn(
            "absolute animate-twinkle text-gold drop-shadow-[0_0_10px_rgba(255,198,41,0.8)]",
            s.spark,
          )}
          strokeWidth={2.4}
        />
      </span>
      <svg
        aria-hidden
        viewBox="0 0 200 14"
        preserveAspectRatio="none"
        className={cn("-mt-1 text-gold", s.swoosh)}
      >
        <path
          d="M4 9 C 52 1, 120 1, 196 7"
          fill="none"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          opacity="0.95"
        />
        <path
          d="M22 12 C 70 5, 128 5, 178 10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.45"
        />
      </svg>
      {tagline ? (
        <span
          className={cn(
            "mt-2 text-[11px] font-medium tracking-[0.18em] text-cream/75 uppercase sm:text-xs",
            taglineClassName,
          )}
        >
          Every place has a story.
        </span>
      ) : null}
    </span>
  );

  if (href === null) return content;
  return (
    <Link
      href={href}
      aria-label="LetItOut — home"
      className="inline-flex rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
    >
      {content}
    </Link>
  );
}
