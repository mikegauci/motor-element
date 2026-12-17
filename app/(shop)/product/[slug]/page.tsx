import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import type { Metadata } from "next";
import { getActiveProducts, getProductBySlug } from "@/lib/supabase/queries/products";
import { getDropProductIds, getStorefrontDrop } from "@/lib/supabase/queries/drops";
import { getStorefrontImages, getStorefrontVariants } from "@/lib/supabase/queries/catalog";
import { buildProductOptions } from "@/lib/products/options";
import { productMetaDescription, PRODUCT_RATING } from "@/lib/shop/productContent";
import { examples } from "@/lib/shop/catalogExamples";
import { siteUrl } from "@/lib/email/layout";
import ProductPage from "@/components/shop/ProductPage";
import ProductCustomizer from "@/components/shop/customizer/ProductCustomizer";
import ProductInfoAccordion from "@/components/shop/product/ProductInfoAccordion";
import ShopTheRest from "@/components/shop/product/ShopTheRest";
import { ReviewsSection } from "@/components/shop/ReviewsSection";
import { CustomizerProvider } from "@/components/shop/customizer/CustomizerContext";
import type { Product } from "@/types/product";
import type { ProductOptions } from "@/types/productOptions";

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

function productImage(product: Product, gallery: string[]) {
  const src = gallery[0] ?? product.thumbnailUrl;
  if (!src) return undefined;
  return src.startsWith("http") ? src : `${siteUrl()}${src}`;
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const { data: product } = await getProductBySlug(params.slug);
  if (!product) return { title: "Product not found — Motor Element" };

  const title = Object.hasOwn(examples, product.slug)
    ? `${product.name} from Your Photo | Motor Element`
    : `${product.name} — Custom Car Illustration | Motor Element`;
  const description = productMetaDescription(product.name);
  const { data: images } = await getStorefrontImages(product.id);
  const image = productImage(product, (images ?? []).map((i) => i.url));
  return {
    title,
    description,
    alternates: { canonical: `${siteUrl()}/product/${product.slug}` },
    openGraph: {
      title,
      description,
      type: "website",
      url: `${siteUrl()}/product/${product.slug}`,
      ...(image ? { images: [{ url: image }] } : {}),
    },
  };
}

function productJsonLd(
  product: Product,
  options: ProductOptions | null,
  gallery: string[]
) {
  const prices = options?.variants.map((v) => v.price) ?? [];
  const low = prices.length ? Math.min(...prices) : product.basePrice;
  const high = prices.length ? Math.max(...prices) : product.basePrice;
  const image = productImage(product, gallery);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: productMetaDescription(product.name),
    sku: product.slug,
    brand: { "@type": "Brand", name: "Motor Element" },
    ...(image ? { image: [image] } : {}),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: (low / 100).toFixed(2),
      highPrice: (high / 100).toFixed(2),
      offerCount: Math.max(prices.length, 1),
      availability: "https://schema.org/InStock",
      url: `${siteUrl()}/product/${product.slug}`,
    },
    ...(PRODUCT_RATING
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: PRODUCT_RATING.value,
            reviewCount: PRODUCT_RATING.count,
          },
        }
      : {}),
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const { data: product } = await getProductBySlug(params.slug);
  if (!product) notFound();

  const [
    { data: variants },
    { data: images },
    { data: drop, error: dropError },
    { data: activeProducts },
    { data: dropIds },
  ] = await Promise.all([
    getStorefrontVariants(product.id),
    getStorefrontImages(product.id),
    getStorefrontDrop(product.id),
    getActiveProducts(),
    getDropProductIds(),
  ]);
  if (!variants || !images || dropError) noStore();
  const options = buildProductOptions(product, variants ?? []);
  const gallery = (images ?? []).map((image) => image.url);
  const otherProducts = (activeProducts ?? []).filter(
    (other) => other.id !== product.id && !dropIds?.has(other.id)
  );

  return (
    <CustomizerProvider
      lockedBackground={
        drop ? { src: drop.backgroundUrl, name: drop.backgroundLabel || "Drop" } : null
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd(product, options, gallery)).replace(/</g, "\\u003c"),
        }}
      />
      <div className="min-h-screen bg-void pb-24 lg:pb-0">
        <ProductPage product={product} options={options} galleryImages={gallery} drop={drop}>
          <ProductCustomizer />
        </ProductPage>
        <ProductInfoAccordion type={product.type} />
        <ReviewsSection />
        <ShopTheRest products={otherProducts} />
      </div>
    </CustomizerProvider>
  );
}
