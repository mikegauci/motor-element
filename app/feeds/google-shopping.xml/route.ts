import { buildGoogleShoppingFeed } from "@/lib/seo/googleShoppingFeed";

export const revalidate = 3600;

export async function GET() {
  return new Response(await buildGoogleShoppingFeed(), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
