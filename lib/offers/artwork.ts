import sharp from "sharp";
import { randomUUID } from "node:crypto";
import {
  getPrintAreaSize,
  getPrintExportMultiplier,
  MUG_FACE_ASPECT,
} from "@/components/shop/customizer/constants";
import {
  buildPublicUrl,
  datedPath,
  requireServiceClient,
  uploadToStorage,
} from "@/lib/supabase/storage";
import { isWallArt } from "@/lib/shop/wallArt";
import type { ActiveOffer } from "./server";

async function artwork({ object }: ActiveOffer) {
  const { data, error } = await requireServiceClient().storage.from(object.bucket).download(object.path);
  if (!data || error) throw new Error("Artwork unavailable");
  const input = sharp(Buffer.from(await data.arrayBuffer()), { limitInputPixels: 64000000 });
  const meta = await input.metadata();
  if (!meta.hasAlpha) return input;
  return sharp(await input.trim({ background: "#00000000", threshold: 1 }).png().toBuffer());
}

export async function previewImage(offer: ActiveOffer) {
  return (await artwork(offer))
    .resize(640, 640, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
}

export async function printFile(offer: ActiveOffer, type: string, size: string) {
  const input = await artwork(offer);
  const { width, height } = getPrintAreaSize(type, "front", size);
  const scale = isWallArt(type) ? 0.78 : getPrintExportMultiplier(type, "front");
  const w = Math.round(width * scale);
  const h = Math.round(type === "mug" ? w / MUG_FACE_ASPECT : height * scale);
  const art = await input.resize(w, h, { fit: "inside" }).png().toBuffer();
  const file = await sharp({ create: { width, height, channels: 4, background: "#00000000" } })
    .composite([{ input: art, gravity: "center" }])
    .png()
    .toBuffer();
  const path = datedPath("prints", randomUUID() + ".png");
  await uploadToStorage(requireServiceClient(), "artwork", path, file, "image/png");
  return buildPublicUrl("artwork", path);
}
