"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { adminAction, fail, ok } from "@/lib/admin/action";
import { createClient } from "@/lib/supabase/server";
import { OFFER_SETTINGS_TAG, offerSettingsSchema } from "@/lib/offers/settings";
import { artworkEmail } from "@/lib/offers/email";
import { termsFrom } from "@/lib/offers/rules";
import type { Json } from "@/types/supabase";

export const saveOfferSettingsAction = adminAction(
  "saveOfferSettings",
  z.object({ settings: z.unknown() }),
  async ({ settings }, { user }) => {
    const parsed = offerSettingsSchema.safeParse(settings);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return fail(`${issue.path.join(" › ")}: ${issue.message}`);
    }
    const { error } = await (await createClient()).from("offer_settings").upsert({
      id: 1,
      data: parsed.data as unknown as Json,
      updated_at: new Date().toISOString(),
      updated_by: user.id,
    });
    if (error) return fail(error.message);
    updateTag(OFFER_SETTINGS_TAG);
    revalidatePath("/", "layout");
    return ok(undefined, "Offers saved and live");
  }
);

export const previewArtworkEmailAction = adminAction(
  "previewArtworkEmail",
  z.object({ artwork: offerSettingsSchema.shape.artwork }),
  async ({ artwork }) => {
    const expires = Date.now() + artwork.expiryHours * 3600000;
    const html = artworkEmail("Alex", "preview", "#", expires, termsFrom(artwork), artwork)
      .html.replace(/src="[^"]+artwork\?token=preview"/g, 'src="/images/gallery/builds/nsx-after.jpg"')
      .replace(/href="[^"]+"/g, 'href="#"');
    return ok(html);
  }
);
