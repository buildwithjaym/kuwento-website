import type { Metadata } from "next";
import { ExploreView } from "@/components/explore/explore-view";
import { getApprovedStories } from "@/lib/data/stories";

export const instant = false;

export const metadata: Metadata = {
  title: "Explore stories",
  description:
    "Browse anonymous stories from across the Philippines. Filter by emotion or search by place and feeling.",
};

export default async function ExplorePage() {
  const { stories, reachable } = await getApprovedStories();
  return <ExploreView stories={stories} reachable={reachable} />;
}
