import { createHmac, timingSafeEqual } from "node:crypto";
import { requireServiceClient } from "@/lib/supabase/storage";

// Keep gallery and catalogue assets separate from customer source files.
export const ARTWORK = "private-artwork";
const pathPattern = /^(prints|text|designer|designs|designer-references|customer-photos)\/\d{4}-\d{2}-\d{2}\/[a-f0-9-]{36}\.(png|jpeg|jpg|webp|gif)$/;

function origin() {
  const configured = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  const host = process.env.VERCEL_URL;
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (process.env.VERCEL_ENV === "preview" && host) return "https://" + host;
  if (!configured && production) return "https://" + production;
  return new URL(configured || (host ? "https://" + host : "http://localhost:3000")).origin;
}

function signingKey() {
  const key = process.env.ARTWORK_SIGNING_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing artwork signing secret");
  return key;
}

// Group print, text and thumbnail without letting a known storage filename authorize a new link.
export function designStem(id: string) {
  const hash = createHmac("sha256", signingKey()).update("design-v1:" + id).digest("hex");
  return [hash.slice(0,8),hash.slice(8,12),hash.slice(12,16),hash.slice(16,20),hash.slice(20,32)].join("-");
}

function signature(path: string, expires: number) {
  return createHmac("sha256", signingKey()).update("artwork-v1:" + path + ":" + expires).digest("base64url");
}

// A guest cart has no account. Issue a scoped capability at upload time, never from a caller-supplied path.
export function artworkUrl(path: string) {
  if (!pathPattern.test(path)) throw new Error("Invalid private artwork path");
  const expires = Date.now() + (path.startsWith("designs/") ? 31 : 2) * 86400000;
  return origin() + "/api/artwork?path=" + encodeURIComponent(path) + "&expires=" + expires + "&sig=" + signature(path, expires);
}

export function artworkObject(value: unknown, allowExpired = false) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.origin !== origin() || url.pathname !== "/api/artwork" || url.username || url.password) return null;
    const path = url.searchParams.get("path") ?? "";
    const expires = Number(url.searchParams.get("expires"));
    const sig = Buffer.from(url.searchParams.get("sig") ?? "");
    if (!pathPattern.test(path) || !Number.isSafeInteger(expires) || (!allowExpired && expires <= Date.now())) return null;
    const expected = Buffer.from(signature(path, expires));
    if (sig.length !== expected.length || !timingSafeEqual(expected, sig)) return null;
    return { bucket: ARTWORK, path };
  } catch { return null; }
}

export async function fulfillmentUrl(value: string | null) {
  const object = artworkObject(value, true);
  if (!object) return value;
  const { data, error } = await requireServiceClient().storage.from(ARTWORK).createSignedUrl(object.path, 86400);
  if (error || !data) throw new Error("Could not prepare private print file");
  return data.signedUrl;
}
