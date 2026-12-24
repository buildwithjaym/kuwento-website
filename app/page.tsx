import { HomeMap } from "@/components/map/home-map";
import { getApprovedStories } from "@/lib/data/stories";

export default async function HomePage() {
  const { stories } = await getApprovedStories();

  return <HomeMap stories={stories} />;
}
