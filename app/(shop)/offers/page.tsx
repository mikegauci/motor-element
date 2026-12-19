import Link from "next/link";
import { resolveOffer } from "@/lib/offers/server";
import { renderOffer } from "@/components/shop/OrderOffers";

export const metadata = {
  title: "Your matching gear",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const offer = typeof token === "string" && (await resolveOffer(token));
  const panel = offer && (await renderOffer(offer));
  return (
    <div className="mx-auto max-w-2xl px-6 py-20 text-center">
      <h1 className="font-heading text-4xl text-white">YOUR MATCHING GEAR</h1>
      {panel || <p className="mt-6">This offer is no longer available.</p>}
      <Link href="/products" className="mt-6 inline-block py-3 text-sm underline">
        Continue shopping
      </Link>
    </div>
  );
}
