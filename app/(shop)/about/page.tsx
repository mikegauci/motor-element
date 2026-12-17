import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/metadata";
import { AboutHero } from "@/components/shop/about/AboutHero";
import { AboutOrigin } from "@/components/shop/about/AboutOrigin";
import { AboutCraft } from "@/components/shop/about/AboutCraft";
import { AboutValues } from "@/components/shop/about/AboutValues";
import { CTABanner } from "@/components/shop/CTABanner";
import { getContent } from "@/lib/content/queries";

export const metadata: Metadata = pageMetadata({
  title: "About Motor Element | Custom Car Art Since 2018",
  description:
    "Founded in 2018 by a car enthusiast. Motor Element creates custom car apparel with instant artwork and in-house designers, for every car culture.",
  path: "/about",
});

export default async function AboutPage() {
  const content = await getContent("about");

  return (
    <>
      <AboutHero content={content} />
      <AboutOrigin content={content} />
      <AboutCraft content={content} />
      <AboutValues content={content} />
      <CTABanner />
    </>
  );
}
