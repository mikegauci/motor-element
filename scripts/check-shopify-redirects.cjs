// Reads the archive and redirect configuration. Does not create products or write to Supabase.
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const { pathToRegexp } = require('next/dist/compiled/path-to-regexp')

async function main() {
  const [archive, base, sitemapFile] = process.argv.slice(2)
  if (!archive) throw Error('Usage: node scripts/check-shopify-redirects.cjs ARCHIVE [BASE_URL] [SITEMAP_JSON]')
  const snapshot = JSON.parse(execFileSync('python3', ['-c', `
import csv,zipfile,io,json,pathlib,hashlib,sys
folder=pathlib.Path(sys.argv[1])
hashes=dict(line.split('  ',1)[::-1] for line in (folder/'SHA256SUMS').read_text().splitlines())
def verified(name):
 data=(folder/name).read_bytes()
 assert hashlib.sha256(data).hexdigest()==hashes[name]
 return data
r=list(csv.DictReader(io.StringIO(verified('redirects_export_1.csv').decode('utf-8-sig'))))
with zipfile.ZipFile(io.BytesIO(verified('products_export_1.zip'))) as z:
 p=list(csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]),encoding='utf-8-sig')))
print(json.dumps({'sources':[x['Redirect from'] for x in r], 'targets':[x['Redirect to'] for x in r], 'handles':sorted(set(x['Handle'] for x in p))}))
`, archive], { encoding: 'utf8' }))

  const config = await (await import('../next.config.mjs')).default('redirect-audit')
  const redirects = (await config.redirects()).map(rule => ({
    ...rule, regex: pathToRegexp(rule.source, [], { strict: false, sensitive: false }),
  }))
  const destination = path => {
    const rule = redirects.find(r => r.regex.test(path))
    if (rule) assert.equal(rule.statusCode, 301)
    return rule?.destination
  }
  const sitemap = sitemapFile ? JSON.parse(fs.readFileSync(sitemapFile, 'utf8')).filter(url =>
    ['motorelement.com', 'www.motorelement.com'].includes(new URL(url).hostname)) : []
  const sources = new Set([
    ...snapshot.sources,
    ...snapshot.handles.map(handle => '/products/' + handle),
    ...snapshot.targets.filter(url => !url.startsWith('//')).map(url => new URL(url, 'https://www.motorelement.com').pathname),
    ...sitemap.map(url => new URL(url).pathname),
  ])
  const preserved = new Set(['/', '/products', '/customers-corner', '/about', '/contact', '/faq', '/privacy',
    '/login', '/terms', '/returns', '/shipping', '/account', '/cart', '/checkout', '/track-order'])
  // Obsolete platform/security endpoints are not storefront content.
  const excluded = /^\/(?:tools\/seo\/|ef2926f3b6b79a2bb7441cd4ce21d6ccab65e074$|index\.php\/|webadmin\/|challenge$)/
  const failures = []
  const checked = []
  for (const source of sources) {
    if (preserved.has(source) || excluded.test(source)) continue
    const target = destination(source)
    if (!target || !target.startsWith('/') || target.startsWith('//') || target === source || destination(target.split('#')[0])) {
      failures.push({ source, target, reason: 'Missing, external or chained destination' })
      continue
    }
    const slug = source.split('/').pop()
    if (source.startsWith('/products/') || /\/collections\/[^/]+\/products\//.test(source)) {
      const expected = slug.includes('hoodie') ? '/product/custom-car-hoodie'
        : slug.includes('mug') ? '/product/custom-car-mug'
        : slug.includes('canvas') ? '/product/custom-car-canvas-print'
        : slug.includes('poster') ? '/product/custom-car-poster'
        : /t-shirt|long-sleeve|tee/.test(slug) ? '/product/custom-car-t-shirt' : '/products'
      if (target !== expected) failures.push({ source, target, expected })
    }
    checked.push({ source, target })
  }
  console.log(JSON.stringify({ archivedRedirects: snapshot.sources.length, archivedProducts: snapshot.handles.length,
    sitemapEntries: sitemap.length, distinctPaths: sources.size, redirectsChecked: checked.length,
    preservedPages: [...sources].filter(p => preserved.has(p)).length,
    excludedPlatformPaths: [...sources].filter(p => excluded.test(p)).length, failures: failures.length }, null, 2))
  if (failures.length) { console.log(failures.slice(0, 15)); throw Error('Redirect coverage failed') }
  if (!base) return
  const root = new URL(base)
  assert.equal(root.protocol, 'https:')
  const query = '?utm_source=redirect-audit&variant=legacy-check'
  let position = 0, passed = 0
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (position < checked.length) {
      const { source, target } = checked[position++]
      const response = await fetch(new URL(source + query, root), { redirect: 'manual', signal: AbortSignal.timeout(20000) })
      assert.equal(response.status, 301, 'Expected 301 for archived path')
      const url = new URL(response.headers.get('location'), root)
      const intended = new URL(target, root)
      assert.equal(url.origin, root.origin, 'Unexpected external redirect')
      assert.equal(url.pathname, intended.pathname, 'Unexpected destination')
      assert.equal(url.hash, intended.hash, 'Lost section anchor')
      assert.equal(url.searchParams.get('utm_source'), 'redirect-audit')
      assert.equal(url.searchParams.get('variant'), 'legacy-check')
      passed++
    }
  }))
  const targets = [...new Set(checked.map(row => row.target))]
  for (const target of targets) {
    if (target === '/account') continue // Authenticated destination is tested separately.
    const response = await fetch(new URL(target, root), { redirect: 'manual', signal: AbortSignal.timeout(30000) })
    assert.equal(response.status, 200, 'Destination must render: ' + target)
  }
  console.log(JSON.stringify({ liveRedirectsPassed: passed, destinationPagesPassed: targets.length - Number(targets.includes('/account')) }))
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
