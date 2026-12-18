const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const load = require("jiti")(__filename, {alias: {"@": path.resolve(__dirname, "..")}});
process.env.SITE_URL = "https://shop.example";
process.env.ARTWORK_SIGNING_KEY = "test-only-signing-key-not-for-production";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://storage.example";
const {artworkObject, artworkUrl} = load("../lib/downloads/artwork");
const {storedDownloadObject} = load("../lib/downloads/privateDownloads");
const {sanitizeBriefImageUrl} = load("../lib/email/safeImageUrl");
const {totpTime, staffDestination} = load("../lib/auth/staff");
const {isSameOriginRequest} = load("../lib/api/rateLimit");
const {positiveLimit} = load("../lib/api/budget");
const {isAdminUser} = load("../lib/auth/roles");
const {scrubUrl} = load("../lib/observability/scrub");
const file = "prints/2026-12-18/12345678-1234-1234-1234-123456789abc.png";

test("staff role and MFA assurance are independent", () => {
  assert.equal(isAdminUser({user_metadata:{role:"admin"}}),false);
  assert.equal(isAdminUser({app_metadata:{role:"admin"}}),true);
  const amr = [{method:"totp",timestamp:1234},{method:"password",timestamp:2345}];
  assert.equal(totpTime({aal:"aal1",amr}),0);
  assert.equal(totpTime({aal:"aal2",amr:["password"]}),0);
  assert.equal(totpTime({aal:"aal2",amr}),1234000);
});
test("staff return path stays local", () => {
  for (const value of ["//other.example","/\\other.example","/admin/../login","/admin/%2f",null])
    assert.equal(staffDestination(value),"/admin");
  assert.equal(staffDestination("/admin/orders/abc-123"),"/admin/orders/abc-123");
});
test("signed artwork stays scoped to its exact path, host and expiry", () => {
  const url = artworkUrl(file);
  assert.deepEqual(artworkObject(url),{bucket:"private-artwork",path:file});
  assert.equal(sanitizeBriefImageUrl(url),url);
  assert.doesNotMatch(scrubUrl(url), new RegExp(new URL(url).searchParams.get("sig")));
  for (const bad of [url.replace("prints","text"),url.replace("shop.example","bad.example"),
    url.replace("expires=","expires=1"),url.replace("sig=","sig=x")]) {
    assert.equal(artworkObject(bad,true),null);
    assert.equal(storedDownloadObject(bad),null);
  }
  assert.throws(()=>artworkUrl("../"+file));
  const now=Date.now;
  try {
    Date.now=()=>now()+32*86400000;
    assert.equal(artworkObject(url),null);
    assert.equal(storedDownloadObject(url).path,file);
  } finally {Date.now=now;}
});
test("legacy files and paid download references remain readable", () => {
  assert.equal(storedDownloadObject("https://storage.example/storage/v1/object/public/artwork/"+file).bucket,"artwork");
  assert.equal(storedDownloadObject("downloads/"+file.replace("prints","pending")).bucket,"downloads");
  assert.equal(storedDownloadObject("https://other.example/"+file),null);
});
test("origins must match protocol and host", () => {
  for(const origin of ["http://shop.example","https://bad.example","https://shop.example"]) {
    assert.equal(isSameOriginRequest(new Request("https://shop.example/api/uploads",{headers:{origin}})),origin==="https://shop.example");
  }
});
test("limits remain within postgres integer bounds", () => {
  for (const input of ["0","-1","1.2","NaN","2147483648",undefined]) assert.equal(positiveLimit(input,100),100);
  assert.equal(positiveLimit("310",100),310);
});
