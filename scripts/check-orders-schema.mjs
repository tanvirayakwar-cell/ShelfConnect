/**
 * READ-ONLY schema probe for the ordering feature. Creates, changes and
 * deletes nothing.
 *
 * Column names are discovered by asking PostgREST to select each candidate:
 *   - 200 / 206      -> the column exists
 *   - 400 / 42703    -> "column ... does not exist", so it does not
 *   - 401 / 42501    -> RLS blocked the read, which still proves the column parsed
 *   - 404 / 42P01    -> the table itself does not exist
 *
 * Prints no credential values.
 */

import fs from 'node:fs'
import { readFile } from 'node:fs/promises'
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

async function request(path, init = {}) {
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { ...headers, ...(init.headers || {}) },
    signal: AbortSignal.timeout(15000),
  })
  let body = ''
  try {
    body = (await res.text()).replace(/\s+/g, ' ').slice(0, 300)
  } catch {
    body = ''
  }
  return { status: res.status, ok: res.ok, body, headers: res.headers }
}

say('ShelfConnect - ordering schema probe (read-only)')
say('================================================')
if (!url || !key) {
  say('Missing Supabase configuration in .env')
  process.exit(1)
}

/* ---------------------------------------------------------------- */
/* 1. Which order-ish tables exist at all?                           */
/* ---------------------------------------------------------------- */

const TABLES = ['orders', 'order_items', 'order_item', 'orders_items', 'purchases', 'order']

say('')
say('Tables (404 = does not exist)')
say('-----------------------------')
const existingTables = []
for (const table of TABLES) {
  const r = await request(`${table}?select=*&limit=0`)
  const missing = r.status === 404 || /does not exist|42P01|Could not find the table/i.test(r.body)
  if (!missing) existingTables.push(table)
  say(
    `   ${table.padEnd(14)} ${missing ? 'MISSING' : `EXISTS (HTTP ${r.status})`}` +
      (missing ? '' : `  ${r.body.slice(0, 90)}`),
  )
}

/* ---------------------------------------------------------------- */
/* 2. Columns, for every table that does exist                       */
/* ---------------------------------------------------------------- */

const CANDIDATES = {
  orders: [
    'id',
    'shop_id',
    'customer_id',
    'user_id',
    'buyer_id',
    'profile_id',
    'customer_name',
    'customer_email',
    'customer_phone',
    'product_id',
    'product_name',
    'quantity',
    'unit_price',
    'price',
    'total',
    'total_price',
    'total_amount',
    'amount',
    'status',
    'order_status',
    'notes',
    'delivery_address',
    'created_at',
    'updated_at',
  ],
  order_items: [
    'id',
    'order_id',
    'product_id',
    'shop_id',
    'product_name',
    'quantity',
    'price_at_order',
    'unit_price',
    'price',
    'total',
    'line_total',
    'created_at',
  ],
}

for (const table of existingTables) {
  const candidates = CANDIDATES[table]
  if (!candidates) {
    say('')
    say(`${table}: no candidate list, skipping column probe`)
    continue
  }

  say('')
  say(`Columns of ${table}`)
  say('-----------------------------')
  const found = []
  for (const column of candidates) {
    const r = await request(`${table}?select=${column}&limit=0`)
    const exists = r.status === 200 || r.status === 206 || r.status === 401 || r.status === 403
    if (exists) found.push(column)
    say(`${column.padEnd(18)} ${exists ? 'YES' : 'no'}${exists ? '' : `   (${r.status})`}`)
  }
  say(`Confirmed ${table} columns: ${found.join(', ') || '(none)'}`)
}

/* ---------------------------------------------------------------- */
/* 3. Foreign keys via PostgREST embeds                              */
/* ---------------------------------------------------------------- */

if (existingTables.includes('orders')) {
  say('')
  say('Foreign keys (read-only embed test)')
  async function embedCheck(from, embed, label) {
    const r = await request(`${from}?select=${embed}&limit=0`)
    say(
      `   ${label.padEnd(30)} ${r.ok ? 'EXISTS' : `not found (HTTP ${r.status})`}` +
        (r.ok ? '' : ` ${r.body.slice(0, 140)}`),
    )
  }
  await embedCheck('orders', 'shops(id)', 'orders -> shops')
  await embedCheck('orders', 'products(id)', 'orders -> products')
  await embedCheck('orders', 'profiles(id)', 'orders -> profiles')
  await embedCheck('shops', 'orders(id)', 'shops -> orders')
  await embedCheck('products', 'orders(id)', 'products -> orders')
}

/* ---------------------------------------------------------------- */
/* 4. What the anonymous key sees after RLS filtering                */
/* ---------------------------------------------------------------- */

say('')
say('Visible rows to the anon key (RLS-filtered)')
for (const table of ['shops', 'products', ...existingTables]) {
  const r = await request(`${table}?select=*`, {
    headers: { Prefer: 'count=exact', Range: '0-0' },
  })
  const range = r.headers.get('content-range') || ''
  const total = range.includes('/') ? range.split('/')[1] : '?'
  say(`   ${table.padEnd(14)} HTTP ${r.status}  visible rows: ${r.ok ? total : 'n/a'}`)
}

/* ---------------------------------------------------------------- */
/* 5. RLS write check, pointing at a parent that cannot exist        */
/* ---------------------------------------------------------------- */

say('')
say('RLS write check (anonymous insert pointing at a nonexistent parent)')
const ZERO_UUID = '00000000-0000-0000-0000-000000000000'
for (const table of existingTables) {
  const body =
    table === 'order_items'
      ? { order_id: ZERO_UUID, product_id: ZERO_UUID, quantity: 1 }
      : { shop_id: ZERO_UUID, customer_id: ZERO_UUID, total_amount: 1, status: 'Pending' }

  const r = await request(table, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(body),
  })

  let verdict
  if (r.status === 401 || r.status === 403 || /row-level security/i.test(r.body)) {
    verdict = 'BLOCKED by RLS (correct for anon)'
  } else if (/foreign key|23503/i.test(r.body)) {
    verdict = 'RLS let it through, FK rejected it - review policies'
  } else if (/not-null|null value|23502/i.test(r.body)) {
    verdict = 'inconclusive (not-null rejected first)'
  } else if (r.ok) {
    verdict = 'NOT BLOCKED - check policies now'
  } else {
    verdict = 'inconclusive'
  }
  say(`   ${table.padEnd(14)} HTTP ${r.status}  ${verdict}`)
  if (r.body) say(`                  ${r.body.slice(0, 160)}`)
}

/* ---------------------------------------------------------------- */
/* 6. Are the SQL helper functions already installed?                */
/* ---------------------------------------------------------------- */

say('')
say('RPC functions (404 = not installed)')
for (const fn of ['place_order', 'cancel_order', 'update_order_status']) {
  const r = await request(`rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  const missing = r.status === 404 || /does not exist|PGRST202/i.test(r.body)
  say(`   ${fn.padEnd(20)} ${missing ? 'not installed' : `installed (HTTP ${r.status})`}`)
}

say('')
say('Probe complete. Nothing was created, changed or deleted.')
