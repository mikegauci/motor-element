import { requireServiceClient } from "@/lib/supabase/storage";

const BASE_URL = "https://openapi.etsy.com/v3/application";

type EtsyErrorCode = "missing_config" | "invalid_key" | "shop_not_found" | "rate_limited" | "unavailable";

export class EtsyApiError extends Error {
  constructor(
    readonly code: EtsyErrorCode,
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = "EtsyApiError";
  }
}

function apiKeyHeader(): string {
  const keystring = process.env.ETSY_API_KEY?.trim();
  const sharedSecret = process.env.ETSY_SHARED_SECRET?.trim();
  if (!keystring || !sharedSecret) {
    throw new EtsyApiError("missing_config", "ETSY_API_KEY and ETSY_SHARED_SECRET must both be set.");
  }
  return `${keystring}:${sharedSecret}`;
}

async function connectedShopId(): Promise<string | null> {
  const { data, error } = await requireServiceClient()
    .from("integration_tokens")
    .select("shop_id")
    .eq("provider", "etsy")
    .maybeSingle();
  if (error) throw new EtsyApiError("unavailable", `Could not read the Etsy connection: ${error.message}`);
  return data?.shop_id ?? null;
}

export async function etsyShopId(): Promise<string> {
  const shopId = process.env.ETSY_SHOP_ID?.trim() || (await connectedShopId());
  if (!shopId) {
    throw new EtsyApiError("missing_config", "No Etsy shop is set. Connect Etsy in the Studio or set ETSY_SHOP_ID.");
  }
  if (!/^\d+$/.test(shopId)) throw new EtsyApiError("missing_config", "ETSY_SHOP_ID must be the numeric Etsy shop ID.");
  return shopId;
}

function errorFor(status: number, detail: string): EtsyApiError {
  if (status === 401 || status === 403) {
    return new EtsyApiError("invalid_key", `Etsy rejected the API key (${status}). ${detail}`.trim(), status);
  }
  if (status === 404) return new EtsyApiError("shop_not_found", "Etsy could not find that shop. Check ETSY_SHOP_ID.", status);
  if (status === 429) {
    return new EtsyApiError("rate_limited", "Etsy's rate limit was reached. Wait a minute and try again.", status);
  }
  return new EtsyApiError("unavailable", `Etsy API ${status}. ${detail}`.trim(), status);
}

export async function etsyFetch<T>(
  path: string,
  query: Record<string, string | number | undefined> = {},
  signal?: AbortSignal
): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`);
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) url.searchParams.set(name, String(value));
  }
  const response = await fetch(url, {
    cache: "no-store",
    signal,
    headers: { "x-api-key": apiKeyHeader(), Accept: "application/json" },
  });
  if (!response.ok) {
    const body = await response.text();
    let detail = "";
    try {
      detail = String((JSON.parse(body) as { error?: unknown }).error ?? "");
    } catch {
      detail = body.slice(0, 200);
    }
    throw errorFor(response.status, detail);
  }
  return response.json() as Promise<T>;
}
