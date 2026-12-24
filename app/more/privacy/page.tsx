import { ContentPageView, contentMetadata } from "@/components/content/content-page-view";

export const metadata = contentMetadata("privacy");

export default function PrivacyPage() {
  return <ContentPageView slug="privacy" />;
}
