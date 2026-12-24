import { ContentPageView, contentMetadata } from "@/components/content/content-page-view";

export const metadata = contentMetadata("about");

export default function AboutPage() {
  return <ContentPageView slug="about" />;
}
