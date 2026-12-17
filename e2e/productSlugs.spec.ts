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

test("Shopify links lead directly to current destinations and preserve campaign parameters", async ({ request }) => {
  const cases = [
    ["/products/archived-car-poster", "/product/custom-car-poster"],
    ["/products/archived-car-canvas", "/product/custom-car-canvas-print"],
    ["/collections/archive/products/archived-car-hoodie", "/product/custom-car-hoodie"],
    ["/collections/archive/products/archived-car-mug", "/product/custom-car-mug"],
    ["/collections/archive/products/archived-car-t-shirt", "/product/custom-car-t-shirt"],
    ["/collections/archive/products/archived-phone-case", "/products"],
    ["/collections/customers-corner-canvases", "/customers-corner"],
    ["/collections/canvas", "/product/custom-car-canvas-print"],
    ["/pages/custom-apparel", "/product/custom-car-t-shirt"],
    ["/pages/custom-art", "/products"],
    ["/pages/privacy-policy", "/privacy"],
    ["/pages/sponsorship", "/contact"],
    ["/owners-rides", "/#builds"],
  ];
  for (const [source, destination] of cases) {
    const response = await request.get(source + "?utm_source=legacy&variant=old", { maxRedirects: 0 });
    expect(response.status(), source).toBe(301);
    const target = new URL(response.headers().location, response.url());
    const expected = new URL(destination, response.url());
    expect(target.origin).toBe(expected.origin);
    expect(target.pathname + target.hash, source).toBe(expected.pathname + expected.hash);
    expect(target.searchParams.get("utm_source")).toBe("legacy");
    expect(target.searchParams.get("variant")).toBe("old");
  }
});
