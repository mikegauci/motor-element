import { artworkObject } from "@/lib/downloads/artwork";
import { staffSession } from "@/lib/auth/admin";
import { requireServiceClient } from "@/lib/supabase/storage";

export async function GET(request: Request) {
  const object = artworkObject(request.url, true);
  const missing = () => new Response(null, { status: 404 });
  if (!object || (!artworkObject(request.url) && !await staffSession())) return missing();
  const { data, error } = await requireServiceClient().storage.from(object.bucket).createSignedUrl(object.path, 60);
  if (!data || error) return missing();
  return new Response(null, { status: 302, headers: {
    Location: data.signedUrl, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
  } });
}
