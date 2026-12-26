"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const SPLASH_KEY = "kwento:splash-seen";
const LETTERS = ["L", "e", "t", "I", "t", "O", "u", "t"] as const;

/**
 * Branded entry animation shown once per browser session (~2.1s),
 * revealing the story wordmark, swoosh, and developer credit before
 * smoothly fading into the interactive Philippines map.
 */
export function LaunchSplash() {
  const [phase, setPhase] = useState<"visible" | "fading" | "done">("done");

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(SPLASH_KEY) === "1") {
        return;
      }
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        window.sessionStorage.setItem(SPLASH_KEY, "1");
        return;
      }
    } catch {
      // Ignore storage restrictions
    }

    const rafId = window.requestAnimationFrame(() => {
      setPhase("visible");
    });

    const fadeTimer = window.setTimeout(() => {
      setPhase("fading");
    }, 1850);

    const doneTimer = window.setTimeout(() => {
      setPhase("done");
      try {
        window.sessionStorage.setItem(SPLASH_KEY, "1");
      } catch {
        // Ignore storage restrictions
      }
    }, 2300);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "done") return null;

  function dismissNow() {
    setPhase("fading");
    window.setTimeout(() => {
      setPhase("done");
      try {
        window.sessionStorage.setItem(SPLASH_KEY, "1");
      } catch {
        // Ignore storage restrictions
      }
    }, 300);
  }

  return (
    <div
      role="status"
      aria-label="Loading LetItOut"
      className={cn(
        "fixed inset-0 z-[120] flex flex-col items-center justify-between overflow-hidden bg-[#08080b] px-6 py-10 transition-opacity duration-500",
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100",
      )}
    >
      {/* Ambient radial glow & starfield */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_46%,rgba(255,198,41,0.18),transparent_72%)]"
      />
      <div aria-hidden className="starfield pointer-events-none absolute inset-0 opacity-60" />

      {/* Top spacer / skip */}
      <div className="relative flex w-full max-w-md justify-end">
        <button
          type="button"
          onClick={dismissNow}
          className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-ash/80 transition-colors hover:border-gold/40 hover:text-gold"
        >
          Skip
        </button>
      </div>

      {/* Center logo & wordmark animation */}
      <div className="relative flex flex-col items-center text-center">
        <div className="relative inline-flex items-center">
          <div className="flex items-baseline gap-0 font-script text-5xl tracking-tight sm:text-7xl">
            {LETTERS.map((letter, index) => (
              <span
                key={letter + index}
                style={{ animationDelay: `${index * 55}ms` }}
                className="animate-splash-letter text-gold-gradient inline-block drop-shadow-[0_6px_28px_rgba(255,198,41,0.35)]"
              >
                {letter}
              </span>
            ))}
          </div>
          <Sparkles
            aria-hidden
            className="animate-twinkle -mt-9 ml-1 size-5 text-gold drop-shadow-[0_0_12px_rgba(255,198,41,0.9)]"
            strokeWidth={2.4}
          />
        </div>

        {/* Animated golden swoosh */}
        <svg
          aria-hidden
          viewBox="0 0 200 14"
          preserveAspectRatio="none"
          className="-mt-2 h-3.5 w-[200px] text-gold sm:w-[270px]"
        >
          <path
            d="M4 9 C 52 1, 120 1, 196 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
            className="animate-splash-swoosh"
          />
        </svg>

        <p
          style={{ animationDelay: "520ms" }}
          className="animate-rise mt-3 text-[11px] font-medium tracking-[0.22em] text-cream/80 uppercase sm:text-xs"
        >
          Every place has a story.
        </p>

        {/* Smooth loading progress bar */}
        <div className="mt-7 h-1 w-44 overflow-hidden rounded-full bg-white/10">
          <div className="animate-splash-bar h-full rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFD75E]" />
        </div>
      </div>

      {/* Developer credit */}
      <div
        style={{ animationDelay: "400ms" }}
        className="animate-rise relative flex flex-col items-center gap-1 text-center"
      >
        <p className="text-[11px] tracking-wide text-ash">
          Developed by:{" "}
          <span className="font-semibold text-cream">Jaymar Maruji</span>
        </p>
        <a
          href="https://jaymmaruji.online"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-gold/25 bg-gold/[0.08] px-3 py-1 text-[11px] font-semibold text-gold transition-all hover:border-gold/55 hover:bg-gold/15"
        >
          jaymmaruji.online
          <ExternalLink aria-hidden className="size-3" />
        </a>
      </div>
    </div>
  );
}
