import { createClient } from '@supabase/supabase-js'
import { normalizeProjectUrl } from './supabaseConnection.js'

// Normalised so a URL pasted with /rest/v1/ on the end still works.
const supabaseUrl = normalizeProjectUrl(import.meta.env.VITE_SUPABASE_URL)
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/**
 * Supabase is optional at this stage.
 *
 * When both environment variables are present (copy .env.example to .env and
 * fill them in), this exports a real client. Until then it exports null so the
 * app keeps running without credentials.
 */
export const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null

if (!supabase && import.meta.env.DEV) {
  console.info(
    '[ShelfConnect] Supabase is not configured yet. Add VITE_SUPABASE_URL and ' +
      'VITE_SUPABASE_ANON_KEY to a .env file to enable it.',
  )
}
