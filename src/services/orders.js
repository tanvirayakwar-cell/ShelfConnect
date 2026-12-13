import { supabase } from './supabaseClient.js'
import { friendlyError } from './auth.js'

/**
 * Order data access.
 *
 * ── SCHEMA: VERIFIED AGAINST THE LIVE DATABASE ─────────────────────────────
 * `node scripts/check-orders-schema.mjs` was run against the real project.
 *
 *   orders       id uuid, shop_id uuid -> shops.id, customer_id uuid -> profiles.id,
 *                total_amount integer, status text, delivery_address text,
 *                created_at, + customer_name / customer_email / customer_phone
 *                (added by supabase/orders.sql)
 *
 *   order_items  id uuid, order_id uuid -> orders.id,
 *                product_id uuid -> products.id, quantity integer,
 *                price_at_order integer
 *
 * Prices in this project are whole numbers: products.price is an integer, so
 * total_amount is price * quantity with no rounding.
 *
 * Writing an order and moving stock both go through database functions, never
 * through direct table writes from the browser:
 *   place_order(product, quantity, address)   atomic insert + stock decrement
 *   set_order_status(order, status)           shopkeeper only, restores stock
 * Both live in supabase/orders.sql. Reads go through normal RLS-filtered
 * selects, so a customer can only ever see their own orders.
 */

/** The only statuses the database accepts. Order matters: it is the UI order. */
export const ORDER_STATUSES = ['Pending', 'Accepted', 'Completed', 'Cancelled']

export const ORDER_COLUMNS = {
  id: 'id',
  shopId: 'shop_id',
  customerId: 'customer_id',
  totalAmount: 'total_amount',
  status: 'status',
  deliveryAddress: 'delivery_address',
  createdAt: 'created_at',
  customerName: 'customer_name',
  customerEmail: 'customer_email',
  customerPhone: 'customer_phone',
}

/** Everything needed to render an order, including the related rows. */
const ORDER_SELECT =
  '*, shops(shop_name), profiles(full_name,email,phone), ' +
  'order_items(*, products(product_name,category,price))'

const MIGRATION_HINT =
  'The ordering database objects are missing. Run supabase/orders.sql in the ' +
  'Supabase SQL editor, then reload this page.'

const NOT_CONFIGURED =
  'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file, then restart the dev server.'

function client() {
  if (!supabase) throw new Error(NOT_CONFIGURED)
  return supabase
}

/** PostgREST returns an object for a single related row and an array for many. */
function one(value) {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

/** Accept the database's spelling of a status and return one we understand. */
export function normalizeStatus(value) {
  const text = String(value ?? '').trim().toLowerCase()
  return ORDER_STATUSES.find((status) => status.toLowerCase() === text) ?? 'Pending'
}

/** A colour pair for each status, so every screen shows it the same way. */
export function statusTone(status) {
  switch (normalizeStatus(status)) {
    case 'Accepted':
      return 'bg-blue-50 text-blue-700 ring-blue-100'
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-100'
    case 'Cancelled':
      return 'bg-slate-100 text-slate-500 ring-slate-200'
    default:
      return 'bg-amber-50 text-amber-700 ring-amber-100'
  }
}

/** A short sentence a customer can follow. */
export function statusMeaning(status) {
  switch (normalizeStatus(status)) {
    case 'Accepted':
      return 'The shop has accepted your order and is getting it ready.'
    case 'Completed':
      return 'The shop has completed this order.'
    case 'Cancelled':
      return 'This order was cancelled and the stock went back on the shelf.'
    default:
      return 'The shop has received your order and has not accepted it yet.'
  }
}

export function formatOrderDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  try {
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return date.toISOString()
  }
}

function normalizeItem(row) {
  const product = one(row?.products)
  const quantity = Number(row?.quantity ?? 0)
  // price_at_order is the snapshot taken when the order was placed. Falling
  // back to the live product price only matters for a row written before that
  // column existed.
  const unitPriceRaw = row?.price_at_order ?? product?.price ?? null
  const unitPrice = unitPriceRaw === null ? null : Number(unitPriceRaw)

  return {
    id: row?.id ?? null,
    productId: row?.product_id ?? null,
    productName: String(product?.product_name ?? 'Product no longer listed').trim(),
    category: String(product?.category ?? '').trim(),
    quantity,
    unitPrice,
    lineTotal: unitPrice === null ? null : unitPrice * quantity,
  }
}

/** Turn an order row (with its embeds) into the shape the UI renders. */
export function normalizeOrder(row) {
  if (!row) return null

  const profile = one(row.profiles)
  const shop = one(row.shops)
  const items = Array.isArray(row.order_items)
    ? row.order_items.map(normalizeItem).filter(Boolean)
    : []

  const itemSum = items.reduce(
    (sum, item) => (item.lineTotal === null ? sum : sum + item.lineTotal),
    0,
  )

  const totalRaw = row[ORDER_COLUMNS.totalAmount]
  const total =
    totalRaw === null || totalRaw === undefined
      ? items.length > 0
        ? itemSum
        : null
      : Number(totalRaw)

  return {
    id: row[ORDER_COLUMNS.id],
    shopId: row[ORDER_COLUMNS.shopId],
    customerId: row[ORDER_COLUMNS.customerId],
    total,
    status: normalizeStatus(row[ORDER_COLUMNS.status]),
    deliveryAddress: String(row[ORDER_COLUMNS.deliveryAddress] ?? '').trim(),
    createdAt: row[ORDER_COLUMNS.createdAt] ?? null,
    // The snapshot columns are written at order time. The embedded profile is
    // only a fallback for rows written before the migration added them.
    customerName:
      String(row[ORDER_COLUMNS.customerName] ?? profile?.full_name ?? '').trim() ||
      'Customer',
    customerEmail: String(row[ORDER_COLUMNS.customerEmail] ?? profile?.email ?? '').trim(),
    customerPhone: String(row[ORDER_COLUMNS.customerPhone] ?? profile?.phone ?? '').trim(),
    shopName: String(shop?.shop_name ?? '').trim(),
    items,
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
  }
}

/** Readable sentences for the failures this feature can realistically hit. */
export function friendlyOrderError(error) {
  if (!error) return ''

  const code = error.code
  const raw = typeof error === 'string' ? error : error.message || ''

  if (code === 'PGRST202' || /could not find the function/i.test(raw)) {
    return MIGRATION_HINT
  }

  if (code === '42P01' || /relation .* does not exist/i.test(raw)) {
    return MIGRATION_HINT
  }

  if (code === '42703' || /column .* does not exist/i.test(raw)) {
    return MIGRATION_HINT
  }

  // place_order and set_order_status raise plain sentences on purpose, so the
  // most useful thing to show is exactly what the database said.
  if (code === 'P0001' || code === 'P0002' || code === '22023' || code === '28000') {
    return raw || 'The order could not be saved.'
  }

  if (code === '23503') {
    return raw || 'The order is not linked to a profile or shop that exists, so nothing was saved.'
  }

  if (code === '23502') {
    return 'A required order detail was missing, so nothing was saved.'
  }

  if (code === '42501' || /row-level security/i.test(raw)) {
    return (
      'The database refused this. Ordering needs the policies in ' +
      'supabase/orders.sql, and you can only act on orders that are yours.'
    )
  }

  return friendlyError(error)
}

/**
 * Place one order. This is a single database transaction: the stock check, the
 * order rows and the stock decrement either all happen or none do.
 *
 * `productId` and `quantity` are the only inputs - the shop, the customer and
 * the price are all read from the database inside place_order, so a tampered
 * request cannot invent a cheaper price or somebody else's shop.
 */
export async function placeOrder({ productId, quantity, deliveryAddress }) {
  if (!productId) throw new Error('That product could not be identified.')

  const qty = Number(quantity)
  if (!Number.isInteger(qty) || qty < 1) {
    throw new Error('Choose a quantity of at least 1.')
  }

  const db = client()
  const { data, error } = await db.rpc('place_order', {
    p_product_id: productId,
    p_quantity: qty,
    p_delivery_address: String(deliveryAddress ?? '').trim() || null,
  })

  if (error) throw error
  return normalizeOrder(one(data))
}

/**
 * One customer's own orders, newest first.
 *
 * The `.eq('customer_id', customerId)` is belt-and-braces: the RLS policy in
 * supabase/orders.sql already restricts this to the signed-in user.
 */
export async function listOrdersForCustomer(customerId) {
  if (!customerId) return []
  const db = client()

  const { data, error } = await db
    .from('orders')
    .select(ORDER_SELECT)
    .eq(ORDER_COLUMNS.customerId, customerId)
    .order(ORDER_COLUMNS.createdAt, { ascending: false })

  if (error) throw error
  return (data ?? []).map(normalizeOrder).filter(Boolean)
}

/**
 * Incoming orders for one shop, newest first. The RLS policy restricts this to
 * the shopkeeper who owns the shop; the filter keeps the query honest too.
 */
export async function listOrdersForShop(shopId) {
  if (!shopId) return []
  const db = client()

  const { data, error } = await db
    .from('orders')
    .select(ORDER_SELECT)
    .eq(ORDER_COLUMNS.shopId, shopId)
    .order(ORDER_COLUMNS.createdAt, { ascending: false })

  if (error) throw error
  return (data ?? []).map(normalizeOrder).filter(Boolean)
}

/**
 * Move an order to a new status. Only the shop that owns the order can do this,
 * which set_order_status re-checks inside the database.
 */
export async function setOrderStatus(orderId, status) {
  if (!orderId) throw new Error('That order could not be identified.')
  if (!ORDER_STATUSES.includes(status)) throw new Error('Unknown order status.')

  const db = client()
  const { data, error } = await db.rpc('set_order_status', {
    p_order_id: orderId,
    p_status: status,
  })

  if (error) throw error
  return normalizeOrder(one(data))
}
