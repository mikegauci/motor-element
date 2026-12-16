import { expect, test } from "@playwright/test";
import redirects from "../lib/shop/productSlugs.json";
import { catalogSlug, storefrontSlug } from "../lib/shop/productSlugs";

test("renamed product URLs preserve saved designs and tracking parameters", async ({ request }) => {
  for (const [previous, current] of Object.entries(redirects)) {
    const query = "?design=sample-token-1234567890&utm_source=email";
    const response = await request.get(`/product/${previous}${query}`, { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    const target = new URL(response.headers().location, response.url());
    expect(target.pathname + target.search).toBe(`/product/${current}${query}`);
    expect(storefrontSlug(previous)).toBe(storefrontSlug(current));
    expect(catalogSlug(current)).toBe(previous);
  }
  expect(storefrontSlug("limited-drop")).toBe("limited-drop");
  expect(catalogSlug("limited-drop")).toBe("limited-drop");
});
