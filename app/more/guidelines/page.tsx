import { ContentPageView, contentMetadata } from "@/components/content/content-page-view";

export const metadata = contentMetadata("guidelines");

export default function GuidelinesPage() {
  return <ContentPageView slug="guidelines" />;
}
