import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SHOP_CATEGORIES } from "@/lib/shop/productCategories";
import type { Product } from "@/types/product";

const examples: Record<string, { image: string; alt: string; copy: string }> = {
  "classic-tee": {
    image: "tee",
    alt: "Black T-shirt with a red NSX and Mount Fuji printed on the back",
    copy: "Put your car on a custom T-shirt. Go for a bold back print or wear your favourite angle up front.",
  },
  "heavyweight-hoodie": {
    image: "hoodie",
    alt: "Grey hoodie with a white Supra in a Japanese garden",
    copy: "Bring your build to early morning meets and late drives with a heavyweight hoodie featuring your car.",
  },
  "ceramic-mug": {
    image: "mug",
    alt: "White ceramic mug with a Land Cruiser against a mountain range",
    copy: "Turn a favourite road trip photo into a personalised mug for your morning coffee.",
  },
  "satin-poster": {
    image: "poster",
    alt: "Retro satin poster of a Toyota MR2 against a neon skyline",
    copy: "Give your garage wall a splash of colour with a satin poster of your car.",
  },
  "matte-canvas": {
    image: "canvas",
    alt: "Matte canvas print of a Mustang with the New York skyline",
    copy: "Show off the build you spent years on with a matte canvas print for your home or office.",
  },
};

export function ProductCatalog({ products }: { products: Product[] }) {
  // Start with pairs so the remaining products fill complete rows of three.
  const pairedCount = [0, 4, 2][products.length % 3];
  const anchors = new Map(
    SHOP_CATEGORIES.map(({ type, slug }) => [
      products.find((product) => product.type === type)?.id,
      slug,
    ])
  );

  return (
    <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-6">
      {products.map((product, index) => {
        const example = examples[product.slug];
        const src = example ? `/images/catalog/${example.image}.webp` : product.thumbnailUrl;
        const featured = product.type === "t-shirt" || product.type === "hoodie";
        const wide = index < pairedCount;
        return (
          <Link
            key={product.id}
            id={anchors.get(product.id)}
            href={`/product/${product.slug}`}
            className={`group flex scroll-mt-28 flex-col focus-visible:outline-offset-4 ${wide ? "sm:col-span-3" : "sm:col-span-2"}`}
          >
            <div className={`relative overflow-hidden bg-carbon ${wide || featured ? "aspect-[3/2]" : "aspect-square"}`}>
              {src && (
                <Image
                  src={src}
                  alt={example?.alt ?? product.name}
                  fill
                  priority={index < 2}
                  sizes={wide ? "(min-width: 1280px) 604px, (min-width: 640px) 50vw, 100vw" : "(min-width: 1280px) 395px, (min-width: 640px) 33vw, 100vw"}
                  className={example ? "object-cover" : "object-contain"}
                />
              )}
              {example && (
                <Image
                  src={`/images/catalog/${example.image}-detail.webp`}
                  alt=""
                  fill
                  sizes="(min-width: 1280px) 604px, (min-width: 640px) 50vw, 100vw"
                  className="object-cover opacity-0 duration-300 motion-safe:transition [@media(hover:hover)]:group-hover:opacity-100 motion-safe:group-hover:scale-[1.025]"
                />
              )}
            </div>
            <div className="mt-4 flex items-baseline justify-between gap-3">
              <h2 className="font-heading text-2xl lg:text-3xl">{product.name}</h2>
              <span className="font-mono text-sm">${(product.basePrice / 100).toFixed(2)}</span>
            </div>
            <p className="mb-4 mt-2 max-w-lg text-sm leading-relaxed text-neutral-300">
              {example?.copy ?? product.description}
            </p>
            <span className="mt-auto flex items-center gap-2 font-sub text-sm font-bold uppercase tracking-widest text-redline">
              Design yours <ArrowRight size={16} className="motion-safe:transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}
