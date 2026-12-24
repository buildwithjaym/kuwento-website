import type { Metadata } from "next";
import { ShareAuthGate } from "@/components/share/share-auth-gate";
import { ShareForm } from "@/components/share/share-form";
import { getSessionProfile } from "@/lib/auth";

export const instant = false;

export const metadata: Metadata = {
  title: "Share Your Kwento",
  description:
    "Share your kwento in three quick steps. It goes live on the Philippine map right away.",
};

export default async function SharePage() {
  const session = await getSessionProfile();

  if (!session?.profile) {
    return <ShareAuthGate />;
  }

  return <ShareForm username={session.profile.username} />;
}
