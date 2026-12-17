import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/metadata";
import { PolicyPage } from "@/components/shop/legal/PolicyPage";

export const metadata: Metadata = pageMetadata({
  title: "Shipping Times & Costs | Motor Element",
  description:
    "Flat $5.99 shipping to 20 countries. See production and delivery times, express options for US tees and how tracking works.",
  path: "/shipping",
});

export default function ShippingPage() {
  return <PolicyPage slug="shipping" />;
}
