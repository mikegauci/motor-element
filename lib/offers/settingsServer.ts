import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { DEFAULT_OFFER_SETTINGS, OFFER_SETTINGS_TAG, parseOfferSettings, type OfferSettings } from "./settings";

async function fetchSettings() {
  const { data, error } = await createPublicClient()
    .from("offer_settings")
    .select("data")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.data ?? null;
}

const cachedSettings = unstable_cache(fetchSettings, ["offer-settings"], {
  tags: [OFFER_SETTINGS_TAG],
  revalidate: 3600,
});

export async function getOfferSettings(): Promise<OfferSettings> {
  try {
    const raw = await cachedSettings();
    return raw === null ? DEFAULT_OFFER_SETTINGS : parseOfferSettings(raw);
  } catch (error) {
    console.error("[offers] settings unavailable", error);
    return DEFAULT_OFFER_SETTINGS;
  }
}
