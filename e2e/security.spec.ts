import { expect, test } from "@playwright/test";

test("anonymous users cannot access staff data, exports, sessions or cron", async ({ request }) => {
  for (const path of ["/admin", "/admin/security", "/admin/content/reviews", "/account", "/auth/staff"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(307);
    expect(res.headers().location).toContain("/login");
  }
  for (const path of ["navigation","customers/export","studio/files","analytics/live","etsy/orders"]) {
    expect((await request.get("/api/admin/" + path)).status(), path).toBe(401);
  }
  expect((await request.post("/api/admin/session", { data: "touch" })).status()).toBe(403);
  expect((await request.get("/api/cron/heartbeat")).status()).toBe(401);
  expect((await request.get("/api/artwork?path=unknown")).status()).toBe(404);
  expect((await request.post("/api/uploads", {headers:{origin:"https://invalid.example"}})).status()).toBe(403);
});

test("storefront headers, product and staff login render", async ({ page }) => {
  const response = await page.goto("/", {waitUntil:"domcontentloaded"});
  expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  expect(response?.headers()["x-powered-by"]).toBeUndefined();
  await page.goto("/product/custom-car-t-shirt", {waitUntil:"domcontentloaded"});
  await expect(page.getByRole("button",{name:"M",exact:true})).toBeVisible();
  await page.goto("/login?next=/admin", {waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:"Staff sign-in"}).click();
  await expect(page.locator('input[type="password"]')).toBeVisible();
});
