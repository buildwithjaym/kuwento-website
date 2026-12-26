import type { Metadata } from "next";
import { RandomView } from "@/components/random/random-view";
import { getApprovedStories } from "@/lib/data/stories";

export const instant = false;

export const metadata: Metadata = {
  title: "Random story",
  description: "Let LetItOut surprise you with an anonymous story from the Philippines.",
};

export default async function RandomPage() {
  const { stories } = await getApprovedStories();
  return <RandomView stories={stories} />;
}
