import { supabase } from './supabaseClient.js'
import { friendlyError } from './auth.js'

/**
 * Shop helpers.
 *
 * The live `shops` table has these columns (verified against the database, not
 * assumed): id, owner_id, shop_name, description, phone, address, city,
 * created_at. `owner_id` is a foreign key to `profiles.id`, which is what ties a
 * shop to the shopkeeper who created it.
 *
 * Only the publishable (anon) key is used. Row Level Security on `shops`
 * decides who may read and write rows.
 */

const NOT_CONFIGURED =
  'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file, then restart the dev server.'

function client() {
  if (!supabase) throw new Error(NOT_CONFIGURED)
  return supabase
}

/**
 * Translate the errors this feature can realistically hit into sentences that
 * say what to do next. Falls back to the shared auth messages for anything else.
 */
export function friendlyShopError(error) {
  if (!error) return ''

  const code = error.code
  const raw = typeof error === 'string' ? error : error.message || ''

  if (code === '23505') {
    return 'You already have a shop profile. Refresh the page to see it.'
  }

  if (code === '42501' || /row-level security/i.test(raw)) {
    return (
      'The database refused to save this shop. The shops table needs an INSERT policy ' +
      'for signed-in shopkeepers that checks owner_id = auth.uid().'
    )
  }

  if (code === '23503') {
    return 'That account could not be matched to a profile, so the shop was not saved. Try signing out and back in.'
  }

  if (code === '23502') {
    return 'A required shop detail was missing, so nothing was saved.'
  }

  if (/duplicate|unique/i.test(raw)) {
    return 'You already have a shop profile. Refresh the page to see it.'
  }

  return friendlyError(error)
}

/**
 * The shop belonging to one profile, or null if they have not created one yet.
 *
 * Uses limit(1) rather than maybeSingle() on purpose: maybeSingle throws if a
 * profile somehow has more than one row, and a read should never crash the
 * dashboard.
 */
export async function getShopForOwner(ownerId) {
  if (!ownerId) return null
  const db = client()

  const { data, error } = await db
    .from('shops')
    .select('*')
    .eq('owner_id', ownerId)
    .limit(1)

  if (error) throw error
  return data?.[0] ?? null
}

/**
 * Create a shop for the signed-in shopkeeper.
 *
 * `owner_id` is set from the authenticated profile id, never from form input, so
 * a shop cannot be created on someone else's behalf.
 *
 * The existing-shop check runs first so a second submission cannot quietly make
 * a duplicate. If the database also has a unique constraint on owner_id, the
 * insert would fail with 23505 and that is handled above too.
 */
export async function createShop({ ownerId, shopName, description, phone, address, city }) {
  if (!ownerId) {
    throw new Error('You must be signed in as a shopkeeper to create a shop.')
  }
  const db = client()

  const existing = await getShopForOwner(ownerId)
  if (existing) return { shop: existing, alreadyExisted: true }

  const payload = {
    owner_id: ownerId,
    shop_name: shopName.trim(),
    description: description.trim() || null,
    phone: phone.trim(),
    address: address.trim(),
    city: city.trim(),
  }

  const { data, error } = await db.from('shops').insert(payload).select().single()
  if (error) throw error

  return { shop: data, alreadyExisted: false }
}
