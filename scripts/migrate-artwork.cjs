// Run only after deploying the private reader. Defaults to a read-only inventory.
const {loadEnvConfig} = require("@next/env");
const load = require("jiti")(__filename,{alias:{"@":require("node:path").resolve(__dirname,"..")}});
loadEnvConfig(process.cwd());
const {ARTWORK,artworkUrl} = load("../lib/downloads/artwork");
const {requireServiceClient,buildPublicUrl} = load("../lib/supabase/storage");
const db = requireServiceClient();
const copy = process.argv.includes("--copy");
const retire = process.argv.includes("--retire");
const folders = ["prints","designer","customer-photos","designer-references","text","designs"];

async function checked(result) {
  const {data,error} = await result;
  if (error) throw new Error("Storage or database operation failed: " + (error.code ?? error.statusCode));
  return data;
}
async function files(prefix) {
  const entries = await checked(db.storage.from("artwork").list(prefix,{limit:1000}));
  if (entries.length >= 1000) throw new Error("Inventory too large for this one-time migration");
  const paths = [];
  for (const entry of entries) {
    if (entry.name === ".emptyFolderPlaceholder") continue;
    const name = prefix+"/"+entry.name;
    if (entry.id) paths.push(name);
    else if (!prefix.includes("/") && /^\d{4}-\d{2}-\d{2}$/.test(entry.name)) paths.push(...await files(name));
  }
  return paths;
}
async function main() {
  if (copy && retire) throw new Error("Run copy and retirement separately");
  if ((copy || retire) && (!process.env.ARTWORK_SIGNING_KEY || !process.env.SITE_URL?.startsWith("https://")))
    throw new Error("Set the production artwork key and HTTPS site URL before migration");
  const paths = (await Promise.all(folders.map(files))).flat();
  for (const path of paths) {
    const replacement = artworkUrl(path);
    const original = buildPublicUrl("artwork",path);
    const {data:orders,error:orderError,count} = await db.from("order_items")
      .select("front_artwork_url,back_artwork_url,customization",{count:"exact"});
    if (orderError || count !== orders.length) throw new Error("Incomplete order inventory");
    if (JSON.stringify(orders).includes(path)) throw new Error("Order-linked asset needs manual reconciliation");
    const {data:designs,error,count:total} = await db.from("saved_designs").select("id,snapshot,mockup_url",{count:"exact"});
    if (error || total !== designs.length) throw new Error("Incomplete saved-design inventory");
    const affected = designs.filter(d => JSON.stringify(d).includes(path));
    console.log(path.split("/")[0], "saved design references", affected.length);
    if (!copy && !retire) continue;
    const src = db.storage.from("artwork");
    const dest = db.storage.from(ARTWORK);
    const data = await checked(src.download(path));
    if (copy && !await checked(dest.exists(path))) {
      await checked(dest.upload(path,data,{upsert:false,contentType:data.type}));
    }
    const saved = await checked(dest.download(path));
    if (!Buffer.from(await saved.arrayBuffer()).equals(Buffer.from(await data.arrayBuffer())))
      throw new Error("Private copy mismatch");
    if (retire) {
      if (affected.length) throw new Error("Public references remain");
      await checked(src.remove([path]));
      continue;
    }
    for (const row of affected) {
      if (row.mockup_url?.includes(path)) throw new Error("Unexpected public preview");
      const snapshot = JSON.parse(JSON.stringify(row.snapshot).replaceAll(JSON.stringify(original),JSON.stringify(replacement)));
      if (JSON.stringify(snapshot).includes(path)) throw new Error("Unexpected URL format");
      await checked(db.from("saved_designs").update({snapshot}).eq("id",row.id)
        .eq("snapshot",JSON.stringify(row.snapshot)).select("id").single());
    }
  }
  console.log("Files reviewed",paths.length);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
