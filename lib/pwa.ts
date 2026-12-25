"use client";

import { useSyncExternalStore } from "react";

export interface InstallState {
  /** Chromium fired beforeinstallprompt and we can show the native prompt. */
  canInstall: boolean;
  /** Running as an installed app (standalone/minimal-ui) or appinstalled fired. */
  isInstalled: boolean;
  /** iOS Safari needs manual "Add to Home Screen" instructions. */
  isIos: boolean;
  isStandalone: boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const SERVER_INSTALL_STATE: InstallState = {
  canInstall: false,
  isInstalled: false,
  isIos: false,
  isStandalone: false,
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedEvent = false;
let installState: InstallState = SERVER_INSTALL_STATE;
let trackingStarted = false;
const installListeners = new Set<() => void>();

function isIosDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iphone|ipad|ipod/i.test(ua)) return true;
  // iPadOS Safari reports itself as a Mac with touch points.
  return (
    navigator.platform === "MacIntel" &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1
  );
}

function isStandaloneMode() {
  if (typeof window === "undefined") return false;
  const media =
    window.matchMedia?.("(display-mode: standalone)").matches ?? false;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
    true;
  return media || iosStandalone;
}

function detectInstallState(): InstallState {
  if (typeof window === "undefined") return SERVER_INSTALL_STATE;
  const standalone = isStandaloneMode();
  const minimalUi =
    window.matchMedia?.("(display-mode: minimal-ui)").matches ?? false;
  const isInstalled = standalone || minimalUi || installedEvent;
  return {
    canInstall: Boolean(deferredPrompt) && !isInstalled,
    isInstalled,
    isIos: isIosDevice(),
    isStandalone: standalone,
  };
}

function refreshInstallState() {
  const next = detectInstallState();
  if (
    next.canInstall === installState.canInstall &&
    next.isInstalled === installState.isInstalled &&
    next.isIos === installState.isIos &&
    next.isStandalone === installState.isStandalone
  ) {
    return;
  }
  installState = next;
  installListeners.forEach((listener) => listener());
}

function startInstallTracking() {
  if (typeof window === "undefined" || trackingStarted) return;
  trackingStarted = true;
  installState = detectInstallState();

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    refreshInstallState();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installedEvent = true;
    refreshInstallState();
  });

  try {
    window
      .matchMedia("(display-mode: standalone)")
      .addEventListener?.("change", refreshInstallState);
    window
      .matchMedia("(display-mode: minimal-ui)")
      .addEventListener?.("change", refreshInstallState);
  } catch {
    // Older browsers without MediaQueryList listeners: state still updates on reload.
  }
}

if (typeof window !== "undefined") {
  startInstallTracking();
}

function subscribeInstall(onStoreChange: () => void) {
  installListeners.add(onStoreChange);
  return () => {
    installListeners.delete(onStoreChange);
  };
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(
    subscribeInstall,
    () => installState,
    () => SERVER_INSTALL_STATE,
  );
}

/** Trigger the browser's install prompt; returns how the visitor responded. */
export async function promptInstall(): Promise<
  "accepted" | "dismissed" | "unavailable"
> {
  const event = deferredPrompt;
  if (!event) return "unavailable";
  try {
    await event.prompt();
    const choice = await event.userChoice;
    deferredPrompt = null;
    refreshInstallState();
    return choice.outcome;
  } catch {
    deferredPrompt = null;
    refreshInstallState();
    return "unavailable";
  }
}

/* ------------------------------ Online state ------------------------------ */

function subscribeOnline(onStoreChange: () => void) {
  window.addEventListener("online", onStoreChange);
  window.addEventListener("offline", onStoreChange);
  return () => {
    window.removeEventListener("online", onStoreChange);
    window.removeEventListener("offline", onStoreChange);
  };
}

function getOnlineSnapshot() {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

/** Network status with a hydration-safe server snapshot. */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
}

/* --------------------------- Install prompt state -------------------------- */

const INSTALL_DISMISS_KEY = "kwento:install-prompt-dismissed:v1";
const dismissListeners = new Set<() => void>();

function notifyDismissListeners() {
  dismissListeners.forEach((listener) => listener());
}

function subscribeInstallDismissed(onStoreChange: () => void) {
  dismissListeners.add(onStoreChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === INSTALL_DISMISS_KEY || event.key === null) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    dismissListeners.delete(onStoreChange);
    window.removeEventListener("storage", onStorage);
  };
}

function getInstallDismissedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(INSTALL_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function getInstallDismissedServerSnapshot(): boolean {
  return true;
}

/** Whether the visitor closed the gentle install nudge (stored on this device). */
export function useInstallPromptDismissed(): boolean {
  return useSyncExternalStore(
    subscribeInstallDismissed,
    getInstallDismissedSnapshot,
    getInstallDismissedServerSnapshot,
  );
}

export function dismissInstallPrompt() {
  try {
    window.localStorage.setItem(INSTALL_DISMISS_KEY, "1");
  } catch {
    // Storage may be blocked; still hide the prompt for this page view.
  }
  notifyDismissListeners();
}

/** Ask the active service worker to stash a saved story page for offline reading. */
export function warmStoryCache(storyId: string) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }
  navigator.serviceWorker.ready
    .then((registration) => {
      registration.active?.postMessage({
        type: "CACHE_STORY",
        url: `/story/${storyId}`,
      });
    })
    .catch(() => {
      // Offline support is a progressive enhancement - never block saving.
    });
}
