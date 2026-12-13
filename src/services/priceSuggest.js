import { formatPrice } from './products.js'

/**
 * Price suggestions for the Add/Edit Product form.
 *
 * ── WHAT THIS IS, AND WHAT IT IS NOT ────────────────────────────────────────
 * There is NO AI service configured for this project. `node
 * scripts/check-env-keys.mjs` reports only VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY, and no provider SDK is installed. So the numbers here
 * come from a fixed, readable rule of thumb — not from a language model, and
 * not from market research. Nothing in this file invents competitor prices or
 * claims to know what a product "really" sells for elsewhere.
 *
 * The rules are deliberately simple and visible:
 *   1. Anchor the price on something the shopkeeper actually knows: their own
 *      cost price, the prices already on their own shelves, or the product's
 *      current price when editing.
 *   2. Apply three fixed multipliers for Budget / Recommended / Premium.
 *   3. Round to 2 decimal places and keep the three tiers strictly increasing.
 *
 * `requestAiSuggestions` below will happily use a real model instead, but only
 * if this deployment adds a server-side endpoint at `/api/suggest-price`. No
 * such endpoint exists here, so every call currently falls through to the rules
 * above. If one is added, its key belongs in that server-side function's
 * environment — never in a VITE_ variable, which Vite inlines into this bundle.
 */

export const TIER_ORDER = ['budget', 'recommended', 'premium']

const TIER_LABELS = { budget: 'Budget', recommended: 'Recommended', premium: 'Premium' }

/** Multipliers on a COST price. These are ordinary retail markups. */
const COST_MULTIPLIERS = { budget: 1.25, recommended: 1.6, premium: 2.1 }

/** Multipliers on a KNOWN SELLING price (own catalogue or current price). */
const ANCHOR_MULTIPLIERS = { budget: 0.85, recommended: 1, premium: 1.2 }

/** A small, documented nudge when the description signals a premium product. */
const PREMIUM_NUDGE = 1.1

/**
 * Keywords only. This is a string match, not an understanding of the product,
 * and the UI says so.
 */
const PREMIUM_WORDS = [
  'organic',
  'artisan',
  'artisanal',
  'handmade',
  'hand-made',
  'premium',
  'luxury',
  'specialty',
  'speciality',
  'imported',
  'single-origin',
  'sourdough',
  'fresh',
  'local',
  'gift',
]

function roundMoney(value) {
  const rounded = Math.round(Number(value) * 100) / 100
  if (!Number.isFinite(rounded)) return null
  return rounded < 0.01 ? 0.01 : rounded
}

function median(numbers) {
  if (numbers.length === 0) return null
  const sorted = [...numbers].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle]
}

function usablePrices(products, excludeId) {
  return (products ?? [])
    .filter((product) => product && product.id !== excludeId)
    .map((product) => Number(product.price))
    .filter((price) => Number.isFinite(price) && price > 0)
}

function findPremiumSignal(name, description) {
  const text = `${name ?? ''} ${description ?? ''}`.toLowerCase()
  if (!text.trim()) return null
  return PREMIUM_WORDS.find((word) => new RegExp(`(^|[^a-z])${word}([^a-z]|$)`, 'i').test(text)) ?? null
}

/**
 * Pick the best thing to price against, in order of how much it actually tells
 * us. Returns null when there is genuinely nothing to anchor on — in that case
 * any number would be invented, so no suggestions are produced at all.
 */
function buildAnchor({ costPrice, category, catalogue, excludeId, currentPrice }) {
  const cost = Number(costPrice)
  if (Number.isFinite(cost) && cost > 0) {
    return { kind: 'cost', value: cost, label: 'your cost price' }
  }

  const prices = usablePrices(catalogue, excludeId)
  const wanted = String(category ?? '').trim().toLowerCase()

  if (wanted) {
    const sameCategory = (catalogue ?? []).filter(
      (product) =>
        product &&
        product.id !== excludeId &&
        String(product.category ?? '').trim().toLowerCase() === wanted &&
        Number.isFinite(Number(product.price)) &&
        Number(product.price) > 0,
    )
    const categoryMedian = median(sameCategory.map((product) => Number(product.price)))
    if (categoryMedian !== null) {
      return {
        kind: 'category',
        value: categoryMedian,
        count: sameCategory.length,
        category: String(category).trim(),
        label: `the median of ${sameCategory.length} other ${
          sameCategory.length === 1 ? 'product' : 'products'
        } in ${String(category).trim()} (${formatPrice(categoryMedian)})`,
      }
    }
  }

  const catalogueMedian = median(prices)
  if (catalogueMedian !== null) {
    return {
      kind: 'catalogue',
      value: catalogueMedian,
      count: prices.length,
      label: `the median of the ${prices.length} ${
        prices.length === 1 ? 'product' : 'products'
      } in your shop (${formatPrice(catalogueMedian)})`,
    }
  }

  const current = Number(currentPrice)
  if (Number.isFinite(current) && current > 0) {
    return {
      kind: 'current',
      value: current,
      label: `this product's current price (${formatPrice(current)})`,
    }
  }

  return null
}

function explainTier(key, anchor, multiplier, premiumWord) {
  const percent = Math.round((multiplier - 1) * 100)

  if (anchor.kind === 'cost') {
    if (key === 'budget') {
      return `${percent}% above your cost price. A thin margin — useful for moving stock quickly or matching a cheaper competitor.`
    }
    if (key === 'recommended') {
      return `${percent}% above your cost price. A normal retail margin that leaves room for waste, card fees and the occasional discount.`
    }
    const base = `${percent}% above your cost price. This only holds up if the product is visibly better than the alternatives on the same shelf.`
    return premiumWord
      ? `${base} The description says "${premiumWord}", which usually supports a higher price.`
      : base
  }

  if (key === 'budget') {
    return `About 15% below ${anchor.label}. It reads as the value option next to the rest of your shelf.`
  }
  if (key === 'recommended') {
    return `Level with ${anchor.label}. Customers already pay this for similar items in your shop.`
  }
  const base = `About 20% above ${anchor.label}. Sets it apart as the better option, if the product justifies it.`
  return premiumWord
    ? `${base} The description says "${premiumWord}", which usually supports a higher price.`
    : base
}

/**
 * Produce the three suggestions.
 *
 * Returns `{ ok: false, reason: 'no-anchor' }` when neither a cost price nor any
 * other product exists to work from. That is a deliberate refusal: inventing a
 * number from nothing would be worse than asking for one input.
 */
export function suggestPrices({
  name = '',
  category = '',
  description = '',
  costPrice = '',
  catalogue = [],
  excludeId = null,
  currentPrice = null,
} = {}) {
  const anchor = buildAnchor({ costPrice, category, catalogue, excludeId, currentPrice })
  if (!anchor) return { ok: false, reason: 'no-anchor' }

  const baseMultipliers = anchor.kind === 'cost' ? COST_MULTIPLIERS : ANCHOR_MULTIPLIERS
  const premiumWord = findPremiumSignal(name, description)

  const tiers = TIER_ORDER.map((key) => {
    let multiplier = baseMultipliers[key]
    if (key === 'premium' && premiumWord) multiplier *= PREMIUM_NUDGE
    return {
      key,
      label: TIER_LABELS[key],
      price: roundMoney(anchor.value * multiplier),
      explanation: explainTier(key, anchor, multiplier, premiumWord),
    }
  })

  // Rounding can collapse two tiers into the same number for very cheap items.
  // Keep them strictly increasing so "Budget / Recommended / Premium" means
  // something rather than three identical buttons.
  for (let index = 1; index < tiers.length; index += 1) {
    const previous = tiers[index - 1].price
    if (tiers[index].price <= previous) {
      tiers[index].price = roundMoney(previous + 0.01)
    }
  }

  const caveats = [
    'These are estimates from a fixed rule of thumb, not market research, and not a guaranteed selling price.',
    `Nothing here has checked what competitors charge for "${String(name).trim() || 'this product'}".`,
  ]

  return {
    ok: true,
    engine: 'local',
    anchor: { kind: anchor.kind, value: anchor.value, label: anchor.label },
    tiers,
  }
}

/**
 * Ask the optional server-side AI endpoint for suggestions.
 *
 * The browser sends product details only; the API key stays on the server. If
 * the endpoint is missing (plain `vite dev`, a static host, or a deployment
 * without a key) every failure path returns null so the caller can fall back to
 * `suggestPrices` without showing the shopkeeper a scary error.
 */
let aiReportedUnavailable = false

export function aiIsKnownUnavailable() {
  return aiReportedUnavailable
}

export async function requestAiSuggestions(payload, { timeoutMs = 12000 } = {}) {
  if (typeof window === 'undefined' || aiReportedUnavailable) return null

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch('/api/suggest-price', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    if (!response.ok) {
      aiReportedUnavailable = true
      return null
    }

    const contentType = response.headers.get('content-type') ?? ''
    // A static host answers unknown paths with index.html, which is not JSON.
    if (!contentType.includes('application/json')) {
      aiReportedUnavailable = true
      return null
    }

    const data = await response.json()
    const validated = validateAiResult(data)
    if (!validated) {
      aiReportedUnavailable = true
      return null
    }
    return validated
  } catch {
    aiReportedUnavailable = true
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Accept an AI answer only if it is exactly the shape the UI renders. A model
 * that returns prose, four tiers, or a negative price is rejected wholesale
 * rather than half-displayed.
 */
function validateAiResult(data) {
  if (!data || typeof data !== 'object') return null
  if (!Array.isArray(data.tiers) || data.tiers.length !== TIER_ORDER.length) return null

  const byKey = new Map(data.tiers.map((tier) => [tier?.key, tier]))
  const tiers = []

  for (const key of TIER_ORDER) {
    const tier = byKey.get(key)
    if (!tier) return null
    const price = Number(tier.price)
    if (!Number.isFinite(price) || price <= 0) return null
    const explanation = typeof tier.explanation === 'string' ? tier.explanation.trim() : ''
    if (!explanation) return null
    tiers.push({ key, label: TIER_LABELS[key], price: roundMoney(price), explanation })
  }

  return {
    ok: true,
    engine: 'ai',
    model: typeof data.model === 'string' ? data.model : null,
    anchor: data.anchor && typeof data.anchor === 'object' ? data.anchor : null,
    tiers,
  }
}
