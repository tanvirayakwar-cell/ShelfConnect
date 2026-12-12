/**
 * Runs the Supabase connectivity check from the terminal, without Vite.
 *
 *   npm run test:supabase
 *
 * Reads .env directly, prints a report that contains no credential values,
 * and exits non-zero when the connection does not work.
 *
 * Output is written synchronously so a hang can never swallow the report.
 */

import fs from 'node:fs'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import {
  checkSupabaseConnection,
  validateConfig,
} from '../src/services/supabaseConnection.js'

const say = (message = '') => fs.writeSync(1, message + '\n')

function parseEnv(text) {
  const values = {}
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const name = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    values[name] = value
  }
  return values
}

async function main() {
  if (!existsSync('.env')) {
    say('No .env file found. Copy .env.example to .env and fill in your project values.')
    return 1
  }

  const env = parseEnv(await readFile('.env', 'utf8'))
  const url = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_ANON_KEY

  say('ShelfConnect - Supabase connection check')
  say('========================================')
  say(`VITE_SUPABASE_URL      : ${url ? 'present' : 'MISSING'}`)
  say(`VITE_SUPABASE_ANON_KEY : ${key ? 'present' : 'MISSING'}`)
  say('')

  // --- 1. Static checks (no network) -------------------------------------
  const config = validateConfig({ url, key })
  say('1. Configuration')
  say(`   project host : ${config.host ?? 'not determined'}`)
  say(`   key type     : ${config.keyType}`)
  say(`   client uses  : ${config.normalized || '(nothing - supabase = null)'}`)

  if (config.problems.length > 0) {
    for (const problem of config.problems) say(`   PROBLEM      : ${problem}`)
  } else {
    say('   PROBLEM      : none')
  }
  say('')

  // --- 2. Network probes -------------------------------------------------
  say('2. Live connectivity')
  const report = await checkSupabaseConnection({ url, key })

  if (report.endpoints.length === 0) {
    say('   skipped - configuration is incomplete.')
    say('')
    say(`Result: ${report.summary}`)
    return 1
  }

  for (const endpoint of report.endpoints) {
    const status = endpoint.status === null ? endpoint.error : `HTTP ${endpoint.status}`
    say(`   ${endpoint.ok ? 'PASS' : 'FAIL'}  ${endpoint.name.padEnd(12)} ${status}  (${endpoint.ms} ms)`)
    if (endpoint.detail) say(`         server said: ${endpoint.detail}`)
  }

  const networkProblems = report.problems.filter((problem) => !config.problems.includes(problem))
  if (networkProblems.length > 0) {
    say('')
    for (const problem of networkProblems) say(`   PROBLEM      : ${problem}`)
  }

  say('')
  say(`Result: ${report.summary}`)

  const unreachable = report.endpoints.every((endpoint) => endpoint.status === null)
  if (unreachable) {
    say('Note: no probe reached the network at all. That is an egress/firewall')
    say('      issue on this machine, not proof that the credentials are wrong.')
  }

  return report.ok ? 0 : 1
}

process.exitCode = await main()
