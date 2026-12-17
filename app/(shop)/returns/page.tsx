import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/metadata";
import { PolicyPage } from "@/components/shop/legal/PolicyPage";

export const metadata: Metadata = pageMetadata({
  title: "Returns & Refunds | Motor Element",
  description:
    "Our returns and refunds policy for custom, made-to-order Motor Element apparel and merch, including misprints and damaged items.",
  path: "/returns",
});

export default function ReturnsPage() {
  return <PolicyPage slug="returns" />;
}
