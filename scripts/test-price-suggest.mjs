/**
 * Checks the arithmetic of the price-suggestion estimator.
 *
 * `src/services/priceSuggest.js` is a browser module: its one import reaches
 * `products.js` -> `supabaseClient.js` -> `import.meta.env`, which plain Node
 * cannot evaluate. So this test copies the real source, swaps that single import
 * for a tiny stub, and imports the copy. Every other line under test is the
 * shipped code, byte for byte.
 *
 * Run with: node scripts/test-price-suggest.mjs
 */
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const SOURCE = 'src/services/priceSuggest.js'
const TEMP = 'scripts/_price-suggest-under-test.mjs'
const IMPORT_LINE = "import { formatPrice } from './products.js'"

const source = readFileSync(SOURCE, 'utf8')
if (!source.includes(IMPORT_LINE)) {
  console.error(`FAIL: ${SOURCE} no longer contains the expected import line:`)
  console.error(`  ${IMPORT_LINE}`)
  console.error('Update this test to match, otherwise it is not testing the real file.')
  process.exit(1)
}

const stub = 'const formatPrice = (value) => `$${Number(value).toFixed(2)}`'
writeFileSync(TEMP, source.replace(IMPORT_LINE, stub))

let failures = 0
let checks = 0

function check(label, condition, detail = '') {
  checks += 1
  if (condition) {
    console.log(`  PASS  ${label}`)
  } else {
    failures += 1
    console.log(`  FAIL  ${label}${detail ? `  -> ${detail}` : ''}`)
  }
}

function prices(result) {
  return result.tiers.map((tier) => tier.price)
}

function strictlyIncreasing(list) {
  return list.every((value, index) => index === 0 || value > list[index - 1])
}

try {
  const { suggestPrices, requestAiSuggestions } = await import(pathToFileURL(TEMP).href)

  console.log('ShelfConnect - price suggestion estimator')
  console.log('========================================')

  // ── 1. Cost-price anchor ──────────────────────────────────────────────────
  console.log('\ncost price 2.10')
  // "Plain loaf", not "Sourdough loaf": sourdough is one of the premium keywords,
  // so that name would also apply the 1.1x nudge and this case would be
  // measuring two rules at once. The keyword rule has its own case below.
  const cost = suggestPrices({ name: 'Plain loaf', category: 'Bakery', costPrice: '2.10' })
  check('ok is true', cost.ok === true)
  check('engine is the local rule set', cost.engine === 'local', cost.engine)
  check('anchor kind is cost', cost.anchor?.kind === 'cost', cost.anchor?.kind)
  check('three tiers', cost.tiers.length === 3, String(cost.tiers.length))
  check('tiers are Budget/Recommended/Premium', cost.tiers.map((t) => t.label).join('/') === 'Budget/Recommended/Premium')
  check('prices are 2.63 / 3.36 / 4.41', prices(cost).join(' / ') === '2.63 / 3.36 / 4.41', prices(cost).join(' / '))
  check('strictly increasing', strictlyIncreasing(prices(cost)))
  check('every tier is above cost', prices(cost).every((price) => price > 2.1))
  check('every tier has an explanation', cost.tiers.every((t) => typeof t.explanation === 'string' && t.explanation.length > 20))

  // ── 2. Catalogue anchor (no cost price) ───────────────────────────────────
  console.log('\nsame-category catalogue anchor, prices 10 and 20')
  const catalogue = [
    { id: 'a', category: 'Bakery', price: 10 },
    { id: 'b', category: 'Bakery', price: 20 },
  ]
  const fromCatalogue = suggestPrices({ name: 'Baguette', category: 'Bakery', catalogue })
  check('anchor kind is category', fromCatalogue.anchor?.kind === 'category', fromCatalogue.anchor?.kind)
  check('median 15 gives 12.75 / 15 / 18', prices(fromCatalogue).join(' / ') === '12.75 / 15 / 18', prices(fromCatalogue).join(' / '))
  check('explanation names the comparison', fromCatalogue.tiers[1].explanation.includes('Bakery'), fromCatalogue.tiers[1].explanation)

  // ── 3. The product being edited is not its own comparison ─────────────────
  console.log('\nexcludeId drops the edited product from the median')
  const withSelf = [
    { id: 'x', category: 'Bakery', price: 100 },
    { id: 'y', category: 'Bakery', price: 20 },
  ]
  const edited = suggestPrices({ name: 'Baguette', category: 'Bakery', catalogue: withSelf, excludeId: 'x' })
  check('median is 20, not 60', edited.anchor?.value === 20, String(edited.anchor?.value))
  check('prices are 17 / 20 / 24', prices(edited).join(' / ') === '17 / 20 / 24', prices(edited).join(' / '))

  // ── 4. Refusal instead of invention ───────────────────────────────────────
  console.log('\nnothing to anchor on')
  const empty = suggestPrices({ name: 'Mystery item', category: 'Bakery' })
  check('ok is false', empty.ok === false)
  check("reason is 'no-anchor'", empty.reason === 'no-anchor', empty.reason)
  check('no tiers are invented', empty.tiers === undefined)

  // ── 5. Rounding never collapses the tiers ─────────────────────────────────
  console.log('\nvery cheap item, cost 0.01')
  const tiny = suggestPrices({ name: 'Single sweet', category: 'Sweets', costPrice: '0.01' })
  check('still three tiers', tiny.tiers.length === 3)
  check('still strictly increasing', strictlyIncreasing(prices(tiny)), prices(tiny).join(' / '))
  check('no tier is below 0.01', prices(tiny).every((price) => price >= 0.01), prices(tiny).join(' / '))

  // ── 6. Premium keyword nudge ──────────────────────────────────────────────
  console.log('\npremium keyword in the description')
  const plain = suggestPrices({ name: 'Flour', category: 'Pantry', costPrice: '10' })
  const posh = suggestPrices({ name: 'Flour', category: 'Pantry', costPrice: '10', description: 'Organic stone ground' })
  check('premium tier is higher with the keyword', posh.tiers[2].price > plain.tiers[2].price, `${plain.tiers[2].price} -> ${posh.tiers[2].price}`)
  check('budget tier is unchanged', posh.tiers[0].price === plain.tiers[0].price)
  check('explanation mentions the keyword', posh.tiers[2].explanation.includes('organic'), posh.tiers[2].explanation)

  // ── 7. No AI claim without a server ───────────────────────────────────────
  console.log('\nAI path with no endpoint and no browser')
  const ai = await requestAiSuggestions({ name: 'Flour' })
  check('returns null instead of pretending', ai === null, JSON.stringify(ai))

  console.log('')
  console.log(`${checks - failures}/${checks} checks passed`)
  process.exitCode = failures === 0 ? 0 : 1
} finally {
  try {
    unlinkSync(TEMP)
  } catch {
    // Already gone; nothing to clean up.
  }
}
