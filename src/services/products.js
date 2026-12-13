import { supabase } from './supabaseClient.js'
import { friendlyError } from './auth.js'

/**
 * Product data access.
 *
 * ── SCHEMA: VERIFIED AGAINST THE LIVE DATABASE ─────────────────────────────
 * `node scripts/check-products-schema.mjs` was run against the real project.
 * The `products` table has exactly these columns:
 *
 *   id            shop_id -> shops.id (FK confirmed)   product_name
 *   description   category   price numeric   stock integer
 *   image_url     is_available boolean   created_at
 *
 * The type probe confirmed price is numeric, stock is integer, is_available is
 * boolean, and product_name / image_url are text. There is no `name` column and
 * no `updated_at`, which is why nothing here writes them.
 *
 * Names still live in PRODUCT_COLUMNS so a future rename is a one-line fix.
 * `normalizeProduct` keeps a couple of fallbacks for reading older shapes.
 *
 * Only the publishable (anon) key is used. Row Level Security on `products`
 * decides who may read and write; this module never widens that.
 */

export const PRODUCT_COLUMNS = {
  shopId: 'shop_id',
  name: 'product_name',
  description: 'description',
  category: 'category',
  price: 'price',
  stock: 'stock',
  imageUrl: 'image_url',
  isAvailable: 'is_available',
}

/** Price display currency. Change here if the shop trades in another one. */
export const CURRENCY = 'USD'

const NOT_CONFIGURED =
  'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file, then restart the dev server.'

function client() {
  if (!supabase) throw new Error(NOT_CONFIGURED)
  return supabase
}

/** Format a stored price for display. Never invents a value for a missing one. */
export function formatPrice(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: CURRENCY,
      maximumFractionDigits: 2,
    }).format(number)
  } catch {
    return number.toFixed(2)
  }
}

/**
 * Turn a database row into the shape the UI uses, whatever the column naming.
 * Returns null for a missing row rather than an object full of blanks.
 */
export function normalizeProduct(row) {
  if (!row) return null
  const pick = (...keys) => {
    for (const key of keys) {
      if (row[key] !== undefined && row[key] !== null) return row[key]
    }
    return null
  }

  const price = pick(PRODUCT_COLUMNS.price)
  const stockValue = pick(PRODUCT_COLUMNS.stock, 'stock_quantity', 'quantity')
  const stock = stockValue === null ? 0 : Number(stockValue)
  const availableFlag = pick(PRODUCT_COLUMNS.isAvailable)

  return {
    id: row.id,
    shopId: pick(PRODUCT_COLUMNS.shopId, 'shopId'),
    name: String(pick(PRODUCT_COLUMNS.name, 'product_name', 'title') ?? '').trim(),
    description: String(pick(PRODUCT_COLUMNS.description) ?? '').trim(),
    category: String(pick(PRODUCT_COLUMNS.category) ?? '').trim(),
    price: price === null ? null : Number(price),
    stock,
    // Stock decides availability, and an explicit is_available = false in the
    // database always wins, so a product can never look buyable when it is not.
    available: stock > 0 && availableFlag !== false,
    imageUrl: pick(PRODUCT_COLUMNS.imageUrl) ?? null,
    createdAt: pick('created_at') ?? null,
  }
}

/** True when a product can be bought right now. */
export function isAvailable(product) {
  if (!product) return false
  if (typeof product.available === 'boolean') return product.available
  return Number(product.stock) > 0
}

/**
 * Validate the form values. Returns an object of field -> message; an empty
 * object means the input is acceptable. Kept here so the add and edit forms
 * cannot drift apart.
 */
export function validateProduct(values) {
  const errors = {}

  const name = String(values.name ?? '').trim()
  if (!name) errors.name = 'Enter a product name.'
  else if (name.length < 2) errors.name = 'Use at least 2 characters.'
  else if (name.length > 120) errors.name = 'Keep the name under 120 characters.'

  const description = String(values.description ?? '').trim()
  if (description.length > 1000) errors.description = 'Keep the description under 1000 characters.'

  const category = String(values.category ?? '').trim()
  if (!category) errors.category = 'Enter a category, for example Bakery or Produce.'
  else if (category.length > 60) errors.category = 'Keep the category under 60 characters.'

  const priceRaw = String(values.price ?? '').trim()
  if (!priceRaw) {
    errors.price = 'Enter a price.'
  } else {
    const price = Number(priceRaw)
    if (!Number.isFinite(price)) errors.price = 'Enter a price as a number.'
    else if (price <= 0) errors.price = 'Price must be greater than zero.'
    else if (price > 1000000) errors.price = 'That price looks too high.'
  }

  const stockRaw = String(values.stock ?? '').trim()
  if (stockRaw === '') {
    errors.stock = 'Enter the stock quantity (0 is allowed).'
  } else {
    const stock = Number(stockRaw)
    if (!Number.isFinite(stock)) errors.stock = 'Enter the stock as a number.'
    else if (stock < 0) errors.stock = 'Stock cannot be negative.'
    else if (!Number.isInteger(stock)) errors.stock = 'Stock must be a whole number.'
    else if (stock > 1000000) errors.stock = 'That stock level looks too high.'
  }

  return errors
}

/** The payload written to the database, built only from validated values. */
function toRow({ name, description, category, price, stock }) {
  return {
    [PRODUCT_COLUMNS.name]: String(name).trim(),
    [PRODUCT_COLUMNS.description]: String(description ?? '').trim() || null,
    [PRODUCT_COLUMNS.category]: String(category).trim(),
    [PRODUCT_COLUMNS.price]: Number(price),
    [PRODUCT_COLUMNS.stock]: Number(stock),
    // is_available is a real boolean column. Writing it keeps the database and
    // the UI agreeing about what is in stock, and covers the case where it is
    // NOT NULL without a default.
    [PRODUCT_COLUMNS.isAvailable]: Number(stock) > 0,
  }
}

/** Readable sentences for the failures this feature can realistically hit. */
export function friendlyProductError(error) {
  if (!error) return ''

  const code = error.code
  const raw = typeof error === 'string' ? error : error.message || ''

  // PostgREST names the offending column when it does not exist.
  if (code === 'PGRST204' || /could not find the '.*' column/i.test(raw)) {
    return (
      `The products table does not have a column this form writes to. ` +
      `Check PRODUCT_COLUMNS in src/services/products.js against your table. ` +
      `(${raw})`
    )
  }

  if (code === '42501' || /row-level security/i.test(raw)) {
    return (
      'The database refused this change. The products table needs policies for ' +
      'signed-in users that check the row belongs to your own shop.'
    )
  }

  if (code === '23503') {
    return 'This product is not linked to a shop that exists, so nothing was saved.'
  }

  if (code === '23502') {
    return 'A required product detail was missing, so nothing was saved.'
  }

  if (code === 'PGRST116') {
    return 'That product no longer exists. Refresh the page to see the current list.'
  }

  return friendlyError(error)
}

/** Products belonging to one shop, newest first. Reads, never writes. */
export async function listProductsForShop(shopId) {
  if (!shopId) return []
  const db = client()

  // No server-side .order(): that would depend on a created_at column existing.
  const { data, error } = await db.from('products').select('*').eq(PRODUCT_COLUMNS.shopId, shopId)
  if (error) throw error

  return (data ?? [])
    .map(normalizeProduct)
    .sort((a, b) => {
      const at = a.createdAt ? Date.parse(a.createdAt) : 0
      const bt = b.createdAt ? Date.parse(b.createdAt) : 0
      if (bt !== at) return bt - at
      return String(b.id).localeCompare(String(a.id))
    })
}

/**
 * Add a product to the signed-in shopkeeper's own shop.
 *
 * `shopId` must come from the caller's real shop row, never from user input, so
 * a product cannot be attached to somebody else's shop.
 */
export async function createProduct({ shopId, name, description, category, price, stock }) {
  if (!shopId) throw new Error('Create your shop before adding products.')

  const errors = validateProduct({ name, description, category, price, stock })
  if (Object.keys(errors).length > 0) {
    const first = Object.values(errors)[0]
    throw new Error(first)
  }

  const db = client()
  const { data, error } = await db
    .from('products')
    .insert({ [PRODUCT_COLUMNS.shopId]: shopId, ...toRow({ name, description, category, price, stock }) })
    .select()
    .single()

  if (error) throw error
  return normalizeProduct(data)
}

/** Update one product. RLS decides whether the signed-in user is allowed to. */
export async function updateProduct(id, { name, description, category, price, stock }) {
  if (!id) throw new Error('That product could not be identified.')

  const errors = validateProduct({ name, description, category, price, stock })
  if (Object.keys(errors).length > 0) {
    const first = Object.values(errors)[0]
    throw new Error(first)
  }

  const db = client()
  const { data, error } = await db
    .from('products')
    .update(toRow({ name, description, category, price, stock }))
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return normalizeProduct(data)
}

/** Delete one product. RLS decides whether the signed-in user is allowed to. */
export async function deleteProduct(id) {
  if (!id) throw new Error('That product could not be identified.')
  const db = client()

  const { error } = await db.from('products').delete().eq('id', id)
  if (error) throw error
}
