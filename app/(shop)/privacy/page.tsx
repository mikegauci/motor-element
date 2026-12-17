import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/metadata";
import { PolicyPage } from "@/components/shop/legal/PolicyPage";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy | Motor Element",
  description:
    "How Motor Element collects, uses and protects your personal data, photos and order details.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return <PolicyPage slug="privacy" />;
}
