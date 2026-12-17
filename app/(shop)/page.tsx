import type { Metadata } from "next";
import { BrandStory, CarGifts } from "@/components/shop/HomeStories";
import { HeroSection } from "@/components/shop/HeroSection";
import { HowItWorksSection } from "@/components/shop/HowItWorksSection";
import { TrustStrip } from "@/components/shop/TrustStrip";
import { GallerySection } from "@/components/shop/GallerySection";
import { ReviewsSection } from "@/components/shop/ReviewsSection";
import { FAQSection } from "@/components/shop/FAQSection";
import { CTABanner } from "@/components/shop/CTABanner";
import { HomeStickyCta } from "@/components/shop/HomeStickyCta";
import { PRIMARY_BUILD_SLUG } from "@/components/shop/homeCta";
import { getGalleryBuilds } from "@/lib/shop/galleryBuilds";
import { HomeProducts } from "@/components/shop/HomeProducts";
import { getActiveProducts } from "@/lib/supabase/queries/products";
import { siteUrl } from "@/lib/email/layout";
import { getStorefrontDrops } from "@/lib/supabase/queries/drops";
import LimitedDropsGrid from "@/components/shop/drops/LimitedDropsGrid";

const HOME_TITLE = "Custom Car T-Shirts & Gifts from Your Photo | Motor Element";
const HOME_DESCRIPTION =
  "Turn your car photo into a custom T-shirt, hoodie, mug, poster or canvas print. Preview your artwork or design a personalised gift for a car enthusiast.";

export function generateMetadata(): Metadata {
  return {
    title: { absolute: HOME_TITLE },
    description: HOME_DESCRIPTION,
    alternates: { canonical: `${siteUrl()}/` },
    openGraph: {
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
      url: `${siteUrl()}/`,
      siteName: "Motor Element",
      type: "website",
      images: [{ url: `${siteUrl()}/images/gallery/t-shirt/lifestyle-nsx.jpg`, width: 1024, height: 1024 }],
    },
    twitter: {
      card: "summary_large_image",
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
    },
  };
}

export default async function HomePage() {
  const [builds, { data: products }, { data: drops }] = await Promise.all([
    getGalleryBuilds(),
    getActiveProducts(),
    getStorefrontDrops(),
  ]);

  const url = siteUrl();
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${url}/#organization`,
        name: "Motor Element",
        url,
        logo: `${url}/motor-element.png`,
        foundingDate: "2018",
      },
      {
        "@type": "WebSite",
        name: "Motor Element",
        url,
        publisher: { "@id": `${url}/#organization` },
      },
    ],
  };

  const tee = products?.find((product) => product.slug === PRIMARY_BUILD_SLUG);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
      />
      <HeroSection />
      <HowItWorksSection />
      <HomeProducts products={products ?? []} />
      <LimitedDropsGrid drops={drops ?? []} variant="home" />
      <CarGifts />
      <GallerySection builds={builds} />
      <TrustStrip />
      <ReviewsSection rows={3} />
      <BrandStory />
      <FAQSection />
      <CTABanner />
      <HomeStickyCta fromPrice={tee?.basePrice ?? null} />
    </>
  );
}
