// Read-only. Compare in memory without sending Shopify identifiers to Supabase.
const { loadEnvConfig } = require('@next/env')
const { createClient } = require('@supabase/supabase-js')
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
loadEnvConfig(root)
const env = process.env
const url = env.NEXT_PUBLIC_SUPABASE_URL
if (new URL(url).origin !== 'https://mgdrtyziyblzehquapee.supabase.co') throw Error('Wrong Supabase project')
const db = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } })

async function read(table, columns, key) {
  const rows = []
  let count
  do {
    const result = await db.from(table).select(columns, { count: 'exact' })
      .order(key).range(rows.length, rows.length + 499)
    if (result.error || result.count == null) throw Error(table + ' read failed: ' + result.status)
    if (count != null && result.count !== count) throw Error('Table changed during comparison')
    count = result.count
    rows.push(...result.data)
    if (!result.data.length && rows.length < count) throw Error('Incomplete read')
  } while (rows.length < count)
  if (new Set(rows.map(r => r[key])).size !== count) throw Error('Inconsistent read')
  return rows
}

async function compare() {
  const shop = JSON.parse(execFileSync('python3', ['-c', `
import json,runpy,sys,pathlib
data=runpy.run_path('scripts/shopify-history.py')['prepare'](pathlib.Path(sys.argv[1]))
print(json.dumps([[r['email'],r['email_opt_in']] for r in data['customers']]))
`, process.argv[2]], {cwd: root, encoding:'utf8'}))
  const crm = await read('customers','id,email,anonymised_at,marketing_consent,marketing_consent_at','id')
  const suppressed = new Set((await read('marketing_suppressions','email','email')).map(r=>r.email.trim().toLowerCase()))
  const counts = {crm:crm.length, anonymised:crm.filter(r=>r.anonymised_at).length, suppressions:suppressed.size,
    missingEmail:0, newCandidates:0, existing:0, ambiguous:0, blocked:0, historicalOptInOnly:0, consentDifferences:0}
  for (const [email, optIn] of shop) {
    if (!email) { counts.missingEmail++; continue }
    const matches = crm.filter(r => r.email.trim().toLowerCase() === email)
    if (suppressed.has(email) || email === 'info@motorelement.com' ||
        matches.some(r => r.anonymised_at || (!r.marketing_consent && r.marketing_consent_at))) counts.blocked++
    else if (matches.length > 1) counts.ambiguous++
    else if (matches.length) {
      counts.existing++
      if (matches[0].marketing_consent !== optIn) counts.consentDifferences++
    } else {
      counts.newCandidates++
      if (optIn) counts.historicalOptInOnly++
    }
  }
  console.log(counts)
}
compare().catch(e=>{console.error(e.message);process.exitCode=1})
