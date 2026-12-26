"use client";

import { useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import {
  Download,
  Loader2,
  Share,
  Smartphone,
  X,
} from "lucide-react";
import { useSavedStories } from "@/lib/use-saved-stories";
import {
  dismissInstallPrompt,
  promptInstall,
  useInstallPromptDismissed,
  useInstallState,
} from "@/lib/pwa";

/**
 * A single, dismissible install nudge shown when the browser offers a native
 * install prompt - or on iOS once the reader has saved a story, where the
 * Home Screen route is the best way to keep stories offline.
 */
export function InstallAppPrompt() {
  const pathname = usePathname() ?? "/";
  const install = useInstallState();
  const dismissed = useInstallPromptDismissed();
  const saved = useSavedStories();
  const [busy, setBusy] = useState(false);

  const isBareRoute =
    pathname.startsWith("/admin") || pathname.startsWith("/login");
  const show =
    !dismissed &&
    !isBareRoute &&
    !install.isInstalled &&
    (install.canInstall || (install.isIos && saved.length > 0));

  if (!show) return null;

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
        dismissInstallPrompt();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-[calc(66px+env(safe-area-inset-bottom)+12px)] z-[70] flex justify-center md:inset-x-auto md:right-6 md:bottom-6 md:w-[360px]">
      <div
        role="complementary"
        aria-label="Install LetItOut"
        className="animate-rise glass-dark pointer-events-auto w-full max-w-md rounded-2xl border border-gold/25 p-3.5 shadow-[0_22px_60px_-18px_rgba(0,0,0,0.95)]"
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-gold/25 bg-[#0b0b0d]">
            <Image
              src="/icons/icon-192.png"
              alt=""
              width={30}
              height={30}
              className="size-[30px]"
            />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-snug font-semibold text-cream">
              {install.canInstall
                ? "Keep LetItOut one tap away"
                : "Add LetItOut to your Home Screen"}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-ash">
              {install.canInstall
                ? "Install the app for quick reading - saved stories open even offline."
                : "Tap Share, then Add to Home Screen. Saved stories open offline from there."}
            </p>
            {install.canInstall ? (
              <button
                type="button"
                onClick={handleInstall}
                disabled={busy}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-gold px-3.5 py-2 text-[11px] font-bold text-ink transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95 disabled:opacity-70"
              >
                {busy ? (
                  <Loader2 aria-hidden className="size-3 animate-spin" />
                ) : (
                  <Download aria-hidden className="size-3" />
                )}
                Install app
              </button>
            ) : (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-gold/20 bg-gold/[0.08] px-2.5 py-1 text-[10px] font-semibold text-gold">
                {install.isIos ? (
                  <Share aria-hidden className="size-3" />
                ) : (
                  <Smartphone aria-hidden className="size-3" />
                )}
                Share {"->"} Add to Home Screen
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={dismissInstallPrompt}
            aria-label="Dismiss install prompt"
            className="grid size-7 shrink-0 place-items-center rounded-full text-ash transition-colors outline-none hover:bg-white/[0.06] hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/70"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
