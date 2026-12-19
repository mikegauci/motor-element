import { resolveOffer } from "@/lib/offers/server";
import { previewImage } from "@/lib/offers/artwork";

export async function GET(request: Request) {
  const offer = await resolveOffer(new URL(request.url).searchParams.get("token") ?? "");
  if (!offer) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await previewImage(offer)), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=300",
      "Referrer-Policy": "no-referrer",
    },
  });
}
