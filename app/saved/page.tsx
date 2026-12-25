import type { Metadata } from "next";
import { SavedStoriesView } from "@/components/saved/saved-stories-view";

export const metadata: Metadata = {
  title: "Saved kwentos",
  description:
    "The Filipino stories you saved on this device for offline reading - stored privately in your browser.",
};

export default function SavedPage() {
  return <SavedStoriesView />;
}
