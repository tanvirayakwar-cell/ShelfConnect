/**
 * Read-only Supabase connectivity checks.
 *
 * Nothing here reads, writes or creates application data. It only asks the
 * project's public endpoints whether the URL resolves and whether the key is
 * accepted. No credential value is ever returned, printed or logged - callers
 * only ever see the project host and a key *type*.
 *
 * Works in the browser (via Vite's import.meta.env) and in plain Node (the
 * env fallback below stays empty there, so callers pass values explicitly).
 */

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}

const API_SUFFIX = /\/(rest|auth|storage|realtime|functions)\/v1\/?$/i

/**
 * Supabase expects the bare project URL: https://<ref>.supabase.co
 * A URL copied from the REST docs often ends in /rest/v1/ - strip that so the
 * client stops building paths like /rest/v1/auth/v1/token.
 */
export function normalizeProjectUrl(raw) {
  if (typeof raw !== 'string') return ''
  return raw.trim().replace(/\/+$/, '').replace(API_SUFFIX, '')
}

/** Identify a key without revealing any of its characters. */
export function describeKey(key) {
  if (!key) return 'missing'
  if (/placeholder|your[-_]?key|your[-_]?anon|changeme|example|xxxx|replace[-_]?me/i.test(key)) {
    return 'placeholder'
  }
  if (key.startsWith('sb_publishable_')) return 'publishable'
  if (key.startsWith('sb_secret_')) return 'secret'
  if (/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return 'legacy-anon-jwt'
  return 'unrecognised'
}

/** Static checks on the values, no network involved. */
export function validateConfig({ url, key }) {
  const problems = []
  let host = null

  if (!url) problems.push('VITE_SUPABASE_URL is empty or undefined.')
  if (!key) problems.push('VITE_SUPABASE_ANON_KEY is empty or undefined.')

  const normalized = normalizeProjectUrl(url)

  if (normalized) {
    try {
      const parsed = new URL(normalized)
      host = parsed.host
      if (parsed.protocol !== 'https:') {
        problems.push('Project URL should use https://')
      }
      const trimmed = typeof url === 'string' ? url.trim().replace(/\/+$/, '') : ''
      if (trimmed && trimmed !== normalized) {
        problems.push(
          `Project URL ends with an API path. Supabase expects the bare project URL (${normalized}), not ${trimmed}.`,
        )
      }
    } catch {
      problems.push('Project URL is not a valid URL.')
    }
  }

  const keyType = describeKey(key)
  if (keyType === 'placeholder') {
    problems.push('The key looks like a placeholder, not a real Supabase key.')
  }
  if (keyType === 'secret') {
    problems.push(
      'That looks like a secret / service_role key. Only the publishable (anon) key may be used in the browser.',
    )
  }

  return { host, keyType, problems, normalized }
}

/**
 * Probe the project over the network.
 * Returns a plain, credential-free report.
 */
export async function checkSupabaseConnection({
  url = env.VITE_SUPABASE_URL,
  key = env.VITE_SUPABASE_ANON_KEY,
  timeoutMs = 5000,
} = {}) {
  const { host, keyType, problems, normalized } = validateConfig({ url, key })

  const report = {
    configured: Boolean(normalized && key),
    host,
    keyType,
    problems: [...problems],
    endpoints: [],
    ok: false,
    summary: '',
  }

  if (!report.configured) {
    report.summary = 'Not configured - supabaseClient.js will export null and the app still runs.'
    return report
  }

  // Supabase's gateway requires the apikey header on every request, including
  // the health endpoint, so both probes send it. Neither reads or writes data.
  const authHeaders = { apikey: key, Authorization: `Bearer ${key}` }
  const probes = [
    {
      name: 'auth health',
      url: `${normalized}/auth/v1/health`,
      headers: authHeaders,
      // 200 means the project exists and the gateway accepted the key.
      accepted: (status) => status === 200,
    },
    {
      name: 'rest api',
      // A table name that does not exist. A PGRST205 "table not found" reply
      // proves the key was accepted by PostgREST without touching real data,
      // and without creating anything. The REST spec root at /rest/v1/ is not
      // usable here because it only answers to a secret key.
      url: `${normalized}/rest/v1/_shelfconnect_connection_probe?select=*&limit=1`,
      headers: authHeaders,
      accepted: (status, body) => status === 200 || (status === 404 && /PGRST205/.test(body)),
    },
  ]

  for (const probe of probes) {
    const started = Date.now()
    try {
      const response = await fetch(probe.url, {
        method: 'GET',
        headers: probe.headers,
        signal: AbortSignal.timeout(timeoutMs),
      })
      let detail = ''
      try {
        // Supabase error bodies never echo the key; keep it short anyway.
        detail = (await response.text()).replace(/\s+/g, ' ').trim().slice(0, 160)
      } catch {
        detail = ''
      }
      const ok = probe.accepted(response.status, detail)
      report.endpoints.push({
        name: probe.name,
        status: response.status,
        ok,
        ms: Date.now() - started,
        detail: ok ? '' : detail,
      })
      if (response.status === 401 || response.status === 403) {
        report.problems.push(`${probe.name}: key rejected (HTTP ${response.status}).`)
      } else if (!ok) {
        report.problems.push(`${probe.name}: unexpected reply (HTTP ${response.status}).`)
      }
    } catch (error) {
      report.endpoints.push({
        name: probe.name,
        status: null,
        ok: false,
        ms: Date.now() - started,
        error: error.name,
      })
      report.problems.push(`${probe.name}: unreachable (${error.name}).`)
    }
  }

  const health = report.endpoints.find((endpoint) => endpoint.name === 'auth health')
  const rest = report.endpoints.find((endpoint) => endpoint.name === 'rest api')

  report.ok = Boolean(health?.ok && rest?.ok)
  report.summary = report.ok
    ? `Connected to ${host} - publishable key accepted by both auth and REST.`
    : `Connection check failed for ${host ?? 'the configured URL'}.`

  return report
}
