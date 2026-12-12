import { supabase } from './supabaseClient.js'

/**
 * Authentication and profile helpers.
 *
 * Every call goes through the shared Supabase client, which is configured from
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. The publishable (anon) key is the
 * only key used here - it is safe in the browser because Row Level Security
 * decides what each signed-in user is allowed to read and write.
 */

export const ROLES = {
  CUSTOMER: 'customer',
  SHOPKEEPER: 'shopkeeper',
}

const NOT_CONFIGURED =
  'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file, then restart the dev server.'

/** Supabase messages are accurate but terse; these read better in the UI. */
const FRIENDLY_MESSAGES = [
  [/invalid login credentials/i, 'That email and password combination did not match an account.'],
  [/email not confirmed/i, 'Please confirm your email address first - check your inbox for the link.'],
  [/user already registered/i, 'An account with this email already exists. Try signing in instead.'],
  [/password should be at least/i, 'Your password is too short. Use at least 8 characters.'],
  [/unable to validate email/i, 'That email address does not look valid.'],
  [/rate limit|too many requests/i, 'Too many attempts. Wait a moment and try again.'],
  [/failed to fetch|networkerror/i, 'Could not reach Supabase. Check your internet connection.'],
  [/auth session missing|session.*not.*found/i, 'Your reset link has expired. Request a new one below.'],
  [/expired|otp.*invalid|invalid.*(token|link)/i, 'That link has expired or was already used. Request a new one below.'],
  [/different from the old|same password|should be different/i, 'Choose a password you have not used before.'],
]

/** Turn any thrown value into a single readable sentence. */
export function friendlyError(error) {
  if (!error) return ''
  const raw = typeof error === 'string' ? error : error.message || ''
  for (const [pattern, message] of FRIENDLY_MESSAGES) {
    if (pattern.test(raw)) return message
  }
  return raw || 'Something went wrong. Please try again.'
}

function client() {
  if (!supabase) throw new Error(NOT_CONFIGURED)
  return supabase
}

/** True when the environment variables are present, so the UI can explain a missing setup. */
export function isAuthConfigured() {
  return Boolean(supabase)
}

function normaliseRole(value) {
  return value === ROLES.SHOPKEEPER ? ROLES.SHOPKEEPER : ROLES.CUSTOMER
}

/**
 * Make sure the signed-in user has a row in `profiles`, creating it on first
 * sight. Safe to call repeatedly: it reads first and only inserts when missing,
 * and a duplicate-key error (for example from a database trigger) falls back to
 * reading the row that already exists.
 */
export async function ensureProfile(user) {
  const db = client()
  if (!user) return null

  const existing = await db.from('profiles').select('*').eq('id', user.id).maybeSingle()
  if (existing.error) throw existing.error
  if (existing.data) return existing.data

  const meta = user.user_metadata ?? {}
  const payload = {
    id: user.id,
    full_name: meta.full_name?.trim() || user.email?.split('@')[0] || 'ShelfConnect user',
    email: user.email ?? null,
    role: normaliseRole(meta.role),
    phone: meta.phone?.trim() || null,
  }

  const inserted = await db.from('profiles').insert(payload)
  if (inserted.error && inserted.error.code !== '23505') throw inserted.error

  const created = await db.from('profiles').select('*').eq('id', user.id).maybeSingle()
  if (created.error) throw created.error
  if (!created.data) {
    throw new Error(
      'Your profile was saved but could not be read back. Check the SELECT policy on the profiles table.',
    )
  }
  return created.data
}

/** Create an account. Returns whether an email confirmation step is still pending. */
export async function signUp({ email, password, fullName, phone, role }) {
  const db = client()
  const { data, error } = await db.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: fullName.trim(),
        role: normaliseRole(role),
        phone: phone.trim() || null,
      },
    },
  })
  if (error) throw error

  // With email confirmation enabled, Supabase returns a user but no session.
  // The profile row is then created automatically on the first real sign-in.
  if (!data.session) {
    return { user: data.user, needsEmailConfirmation: true, profile: null }
  }

  const profile = await ensureProfile(data.user)
  return { user: data.user, needsEmailConfirmation: false, profile }
}

/** Sign in and load the matching profile row. */
export async function signIn({ email, password }) {
  const db = client()
  const { data, error } = await db.auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  if (error) throw error

  const profile = await ensureProfile(data.user)
  return { user: data.user, profile }
}

/** Sign the current user out. Errors are ignored on purpose: the local session
 *  is cleared either way, and a network hiccup should not trap someone in. */
export async function signOut() {
  if (!supabase) return
  await supabase.auth.signOut()
}

/**
 * Where Supabase sends someone after they click the recovery link.
 *
 * This is a public web address, not a credential - no key or secret appears
 * here. In production the link must land on the deployed site; during local
 * development the dev-server origin is used instead so the flow can be tested
 * end to end.
 */
export const PRODUCTION_APP_URL = 'https://shelf-connect.vercel.app'

export function passwordResetRedirectUrl() {
  const origin =
    import.meta.env.DEV && typeof window !== 'undefined'
      ? window.location.origin
      : PRODUCTION_APP_URL
  return `${origin}/reset-password`
}

/**
 * Ask Supabase to email a password recovery link.
 *
 * This deliberately reports success even when the address has no account:
 * Supabase does not reveal whether an email is registered, and neither should
 * this screen, otherwise it would become a way to enumerate users.
 */
export async function sendPasswordResetEmail(email) {
  const db = client()
  const { error } = await db.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: passwordResetRedirectUrl(),
  })
  if (error) throw error
}

/**
 * Save a new password for the user in the current session. After a recovery
 * link this session is short-lived; afterwards it is a normal signed-in session.
 */
export async function updatePassword(password) {
  const db = client()
  const { data, error } = await db.auth.updateUser({ password })
  if (error) throw error
  return data.user
}

/** Which destination a profile belongs in. */
export function destinationFor(profile) {
  return profile?.role === ROLES.SHOPKEEPER ? 'dashboard' : 'marketplace'
}
