/**
 * Prints the NAMES of the variables configured in .env — never their values.
 *
 * This exists so the price-suggestion feature can be honest about whether an AI
 * service is actually configured, without any secret ever reaching a terminal,
 * a log, or the browser bundle.
 */
import { readFileSync, existsSync } from 'node:fs'

const FILES = ['.env', '.env.local', '.env.example']

for (const file of FILES) {
  if (!existsSync(file)) {
    console.log(`${file}: (missing)`)
    continue
  }

  const names = []
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(trimmed)
    if (!match) continue
    const value = trimmed.slice(trimmed.indexOf('=') + 1).trim()
    // Only ever report whether a value is present, never the value itself.
    names.push(`${match[1]} ${value ? '(set)' : '(empty)'}`)
  }

  console.log(`${file}:`)
  if (names.length === 0) console.log('  (no variables)')
  for (const name of names) console.log(`  ${name}`)
}

const AI_HINTS = ['OPENAI', 'ANTHROPIC', 'GEMINI', 'GOOGLE_AI', 'MISTRAL', 'GROQ', 'TOGETHER', 'COHERE', 'HUGGINGFACE', 'AI_', 'LLM', 'OXLO']
const configured = []

for (const file of FILES) {
  if (!existsSync(file)) continue
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(trimmed)
    if (!match) continue
    if (!match[2].trim()) continue
    if (AI_HINTS.some((hint) => match[1].toUpperCase().includes(hint))) configured.push(`${file}:${match[1]}`)
  }
}

console.log('')
console.log('AI provider keys with a value:')
if (configured.length === 0) console.log('  NONE')
for (const item of configured) console.log(`  ${item}`)
