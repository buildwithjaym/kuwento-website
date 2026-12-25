import type { Metadata } from "next";
import { OfflineView } from "@/components/pwa/offline-view";

export const metadata: Metadata = {
  title: "Offline",
  description:
    "You're offline - read the kwentos you saved on this device, even without signal.",
};

export default function OfflinePage() {
  return <OfflineView />;
}
