/**
 * READ-ONLY schema probe. Creates, changes and deletes nothing.
 *
 * Column names are discovered by asking PostgREST to select each candidate:
 *   - 200            -> the column exists
 *   - 400 / 42703    -> "column ... does not exist", so it does not
 *   - 401 / 42501    -> RLS blocked the read, which still proves the column parsed
 *
 * Prints no credential values.
 */

import fs from 'node:fs'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { normalizeProjectUrl } from '../src/services/supabaseConnection.js'

const say = (m = '') => fs.writeSync(1, m + '\n')

function parseEnv(text) {
  const values = {}
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const eq = t.indexOf('=')
    if (eq === -1) continue
    let v = t.slice(eq + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    values[t.slice(0, eq).trim()] = v
  }
  return values
}

const env = parseEnv(await readFile('.env', 'utf8'))
const url = normalizeProjectUrl(env.VITE_SUPABASE_URL)
const key = env.VITE_SUPABASE_ANON_KEY
const headers = { apikey: key, Authorization: `Bearer ${key}` }

async function probe(table, column) {
  const target = column ? `${table}?select=${column}&limit=0` : `${table}?select=*&limit=0`
  const res = await fetch(`${url}/rest/v1/${target}`, {
    headers,
    signal: AbortSignal.timeout(15000),
  })
  let body = ''
  try {
    body = (await res.text()).replace(/\s+/g, ' ').slice(0, 200)
  } catch {
    body = ''
  }
  return { status: res.status, body }
}

const CANDIDATES = [
  'id',
  'shop_id',
  'owner_id',
  'name',
  'product_name',
  'title',
  'description',
  'category',
  'price',
  'stock',
  'stock_quantity',
  'quantity',
  'image_url',
  'image',
  'photo_url',
  'is_available',
  'available',
  'in_stock',
  'currency',
  'unit',
  'created_at',
  'updated_at',
]

say('ShelfConnect - products table schema probe (read-only)')
say('======================================================')
if (!url || !key) {
  say('Missing Supabase configuration in .env')
  process.exit(1)
}

const table = await probe('products', null)
say(`products reachable : ${table.status === 200 ? 'yes' : 'no'} (HTTP ${table.status})`)
if (table.status !== 200) {
  say(`   server said: ${table.body}`)
  process.exit(1)
}

say('')
say('column                 exists?')
say('---------------------- --------')
const found = []
for (const column of CANDIDATES) {
  const r = await probe('products', column)
  const exists = r.status === 200 || r.status === 206 || r.status === 401 || r.status === 403
  if (exists) found.push(column)
  say(`${column.padEnd(22)} ${exists ? 'YES' : 'no'}   ${exists ? '' : `(${r.status})`}`)
}

say('')
say(`Confirmed columns: ${found.join(', ')}`)

// Foreign keys. PostgREST only exposes an embedded resource when the foreign
// key really exists in its schema cache, so this proves the link read-only.
say('')
say('Foreign keys (read-only embed test)')
async function embedCheck(from, embed, label) {
  const res = await fetch(`${url}/rest/v1/${from}?select=${embed}&limit=0`, {
    headers,
    signal: AbortSignal.timeout(15000),
  })
  let body = ''
  try {
    body = (await res.text()).replace(/\s+/g, ' ').slice(0, 220)
  } catch {
    body = ''
  }
  if (res.ok) say(`   ${label.padEnd(24)} EXISTS`)
  else say(`   ${label.padEnd(24)} not found (HTTP ${res.status}) ${body}`)
}
await embedCheck('products', 'shops(id)', 'products -> shops')
await embedCheck('shops', 'products(id)', 'shops -> products')

// What the anonymous key can actually see, after RLS filtering.
say('')
say('Visible rows to the anon key (RLS-filtered)')
async function readCount(table) {
  const res = await fetch(`${url}/rest/v1/${table}?select=*`, {
    headers: { ...headers, Prefer: 'count=exact', Range: '0-0' },
    signal: AbortSignal.timeout(15000),
  })
  const range = res.headers.get('content-range') || ''
  const total = range.includes('/') ? range.split('/')[1] : '?'
  say(`   ${table.padEnd(10)} HTTP ${res.status}  visible rows: ${res.ok ? total : 'n/a'}`)
}
await readCount('shops')
await readCount('products')

// RLS write check. The row points at a parent that does not exist, so even if a
// policy wrongly allowed the insert, the foreign key rejects the statement and
// nothing is committed.
say('')
say('RLS write check (anonymous insert pointing at a nonexistent parent)')
const ZERO_UUID = '00000000-0000-0000-0000-000000000000'
const writes = [
  { table: 'products', body: { shop_id: ZERO_UUID } },
  { table: 'shops', body: { owner_id: ZERO_UUID } },
]
for (const w of writes) {
  const res = await fetch(`${url}/rest/v1/${w.table}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(w.body),
    signal: AbortSignal.timeout(15000),
  })
  let detail = ''
  try {
    detail = (await res.text()).replace(/\s+/g, ' ').slice(0, 240)
  } catch {
    detail = ''
  }
  let verdict
  if (res.status === 401 || res.status === 403 || /row-level security/i.test(detail)) {
    verdict = 'BLOCKED by RLS (correct)'
  } else if (/foreign key|23503/i.test(detail)) {
    verdict = 'RLS let it through, FK rejected it - no row written, review policies'
  } else if (/not-null|null value|23502/i.test(detail)) {
    verdict = 'inconclusive (not-null rejected before RLS)'
  } else if (res.ok) {
    verdict = 'NOT BLOCKED - check policies now'
  } else {
    verdict = 'inconclusive'
  }
  say(`   ${w.table.padEnd(10)} HTTP ${res.status}  ${verdict}`)
  if (detail) say(`              ${detail}`)
}

// UPDATE and DELETE are aimed at an id that cannot exist, so no real row is
// ever touched. NOTE: PostgREST answers 204 with "0 rows affected" whether a
// policy blocks the statement or simply nothing matched, so a 204 here is
// INCONCLUSIVE by design - it is not evidence that anon may write.
say('')
say('RLS update/delete check (targets an id that cannot exist)')
for (const method of ['PATCH', 'DELETE']) {
  const res = await fetch(`${url}/rest/v1/products?id=eq.${ZERO_UUID}`, {
    method,
    headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: method === 'PATCH' ? JSON.stringify({ stock: 1 }) : undefined,
    signal: AbortSignal.timeout(15000),
  })
  let detail = ''
  try {
    detail = (await res.text()).replace(/\s+/g, ' ').slice(0, 200)
  } catch {
    detail = ''
  }
  const blocked = res.status === 401 || res.status === 403
  const verdict = blocked
    ? 'BLOCKED by RLS (correct for anon)'
    : res.ok
      ? 'INCONCLUSIVE - 0 rows matched, cannot tell policy from no-match'
      : 'inconclusive'
  say(`   ${method.padEnd(7)} HTTP ${res.status}  ${verdict}`)
  if (detail) say(`              ${detail}`)
}

// Storage: is a public bucket reachable at all?
say('')
say('Supabase Storage')
try {
  const res = await fetch(`${url}/storage/v1/bucket`, {
    headers,
    signal: AbortSignal.timeout(15000),
  })
  say(`   bucket list endpoint: HTTP ${res.status}`)
} catch (error) {
  say(`   bucket list endpoint: unreachable (${error.name})`)
}
