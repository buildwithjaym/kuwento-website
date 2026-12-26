"use client";

import { useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import {
  CheckCircle2,
  Download,
  Loader2,
  Share,
  Smartphone,
  SquarePlus,
} from "lucide-react";
import { promptInstall, useInstallState } from "@/lib/pwa";
import { cn } from "@/lib/utils";

interface InstallAppCardProps {
  className?: string;
  /** A slimmer strip for contextual spots like Saved stories. */
  compact?: boolean;
}

/**
 * Install LetItOut as an app. Uses the native prompt where available (Chromium),
 * and shows clear Add-to-Home-Screen steps on iOS where no prompt event exists.
 */
export function InstallAppCard({ className, compact = false }: InstallAppCardProps) {
  const install = useInstallState();
  const [busy, setBusy] = useState(false);

  async function handleInstall() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await promptInstall();
      if (result === "accepted") {
        toast.success("LetItOut is being added to your device", {
          description: "Look for the story icon on your home screen.",
        });
      } else if (result === "unavailable") {
        toast("Install from your browser menu", {
          description:
            "Choose Install app or Add to Home Screen in your browser's menu.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  if (compact) {
    if (
      install.isInstalled ||
      (!install.canInstall && !install.isIos)
    ) {
      return null;
    }

    return (
      <div
        className={cn(
          "flex items-center gap-3 rounded-2xl border border-gold/20 bg-gold/[0.055] px-3.5 py-3",
          className,
        )}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-gold/25 bg-gold/10 text-gold">
          <Smartphone aria-hidden className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-cream">
            {install.isIos
              ? "Add LetItOut to your Home Screen"
              : "Install LetItOut for one-tap reading"}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-ash">
            {install.isIos
              ? "Tap Share, then Add to Home Screen."
              : "Opens like an app and keeps saved stories handy offline."}
          </p>
        </div>
        {install.canInstall ? (
          <button
            type="button"
            onClick={handleInstall}
            disabled={busy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gold px-3 py-2 text-[11px] font-bold text-ink transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95 disabled:opacity-70"
          >
            {busy ? (
              <Loader2 aria-hidden className="size-3 animate-spin" />
            ) : (
              <Download aria-hidden className="size-3" />
            )}
            Install
          </button>
        ) : null}
      </div>
    );
  }

  if (install.isInstalled) {
    return (
      <section
        aria-labelledby="install-app-heading"
        className={cn("surface-card rounded-2xl p-4", className)}
      >
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-gold/30 bg-gold/10 text-gold">
            <CheckCircle2 aria-hidden className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="install-app-heading"
              className="text-[15px] font-semibold text-cream"
            >
              LetItOut is installed
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ash">
              Open LetItOut from your home screen any time. Saved stories on this
              device stay readable even without signal.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const headingId = "install-app-heading";

  return (
    <section
      aria-labelledby={headingId}
      className={cn("surface-card rounded-2xl p-4", className)}
    >
      <div className="flex items-start gap-3">
        <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-gold/25 bg-[#0b0b0d] shadow-[0_0_24px_-10px_rgba(255,198,41,0.7)]">
          <Image
            src="/icons/icon-192.png"
            alt=""
            width={32}
            height={32}
            className="size-8"
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-gold/85 uppercase">
            Read offline
          </p>
          <h2
            id={headingId}
            className="mt-0.5 text-[15px] font-semibold text-cream"
          >
            {install.isIos
              ? "Add LetItOut to your Home Screen"
              : "Install the story app"}
          </h2>

          {install.canInstall ? (
            <>
              <p className="mt-1 text-xs leading-relaxed text-ash">
                Add LetItOut to your device for one-tap reading. It looks and feels
                like an app - and the stories you save stay ready offline.
              </p>
              <button
                type="button"
                onClick={handleInstall}
                disabled={busy}
                className="mt-3 inline-flex items-center justify-center gap-2 rounded-full bg-gold px-4 py-2.5 text-xs font-bold text-ink shadow-[0_10px_26px_-10px_rgba(255,198,41,0.85)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141416] active:scale-[0.98] disabled:opacity-70"
              >
                {busy ? (
                  <Loader2 aria-hidden className="size-3.5 animate-spin" />
                ) : (
                  <Download aria-hidden className="size-3.5" />
                )}
                {busy ? "Opening install prompt..." : "Install app"}
              </button>
            </>
          ) : install.isIos ? (
            <>
              <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-ash">
                <li className="flex items-start gap-2">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[10px] font-bold text-gold">
                    1
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    Tap the
                    <Share aria-hidden className="size-3.5 text-gold" />
                    <strong className="font-semibold text-cream">Share</strong>
                    button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[10px] font-bold text-gold">
                    2
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    Scroll down and choose
                    <SquarePlus aria-hidden className="size-3.5 text-gold" />
                    <strong className="font-semibold text-cream">
                      Add to Home Screen
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[10px] font-bold text-gold">
                    3
                  </span>
                  <span>
                    Tap <strong className="font-semibold text-cream">Add</strong>{" "}
                    - LetItOut appears like any other app, and your saved stories
                    open offline from there too.
                  </span>
                </li>
              </ol>
              <p className="mt-2.5 text-[11px] leading-relaxed text-ash/75">
                On iPad or in another browser, the same option lives in the
                Share menu.
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-ash">
              Open your browser menu and choose{" "}
              <strong className="font-semibold text-cream">
                Install app
              </strong>{" "}
              or{" "}
              <strong className="font-semibold text-cream">
                Add to Home Screen
              </strong>
              . LetItOut then opens full-screen, and saved stories stay one tap
              away even offline.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
