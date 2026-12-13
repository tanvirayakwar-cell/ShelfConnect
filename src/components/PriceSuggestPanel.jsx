import { useState } from 'react'
import { Alert, Spinner } from './FormBits.jsx'
import { formatPrice } from '../services/products.js'
import {
  aiIsKnownUnavailable,
  requestAiSuggestions,
  suggestPrices,
} from '../services/priceSuggest.js'

/**
 * Price suggestion panel shown inside the Add/Edit Product form.
 *
 * It never writes to the database. It reads the details already typed into the
 * form, optionally a cost price, and fills the form's price field when the
 * shopkeeper picks a suggestion. Saving is still done by the form's own button,
 * so validation and RLS behave exactly as before.
 */
export default function PriceSuggestPanel({ values, catalogue = [], productId = null, onApply }) {
  const [costPrice, setCostPrice] = useState('')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [engineNote, setEngineNote] = useState('')
  const [appliedKey, setAppliedKey] = useState(null)

  const hasName = String(values.name ?? '').trim().length > 0

  async function handleSuggest() {
    setError('')
    setEngineNote('')
    setAppliedKey(null)

    if (!hasName) {
      setError('Add a product name first, so the suggestion is about something.')
      setResult(null)
      return
    }

    setRunning(true)
    setResult(null)

    const payload = {
      name: String(values.name ?? '').trim(),
      category: String(values.category ?? '').trim(),
      description: String(values.description ?? '').trim(),
      costPrice: String(costPrice ?? '').trim(),
      currency: 'USD',
    }

    // A real model first, if this deployment has one configured server-side.
    const aiResult = await requestAiSuggestions(payload)

    if (aiResult) {
      setResult(aiResult)
      setRunning(false)
      return
    }

    // Transparent fallback: the same details, priced by the built-in rules.
    const local = suggestPrices({
      name: payload.name,
      category: payload.category,
      description: payload.description,
      costPrice: payload.costPrice,
      catalogue,
      excludeId: productId,
      currentPrice: values.price,
    })

    if (!local.ok) {
      setError(
        'There is nothing to base a price on yet. Enter a cost price above, or add ' +
          'another product to your shop so there is a shelf price to compare with. ' +
          'Without either, any number would be invented.',
      )
      setRunning(false)
      return
    }

    setResult(local)
    setEngineNote(
      aiIsKnownUnavailable()
        ? 'No AI service is connected to this project, so these come from the built-in rule-based estimator.'
        : 'These come from the built-in rule-based estimator.',
    )
    setRunning(false)
  }

  function handleApply(tier) {
    onApply(tier.price)
    setAppliedKey(tier.key)
  }

  return (
    <section className="mt-5 rounded-2xl border border-violet-200 bg-violet-50/40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-slate-900">Price suggestions</h4>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-600">
            Uses the name, category and description already filled in above, plus a cost
            price if you have one.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200">
          Estimates only
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="sm:max-w-xs sm:flex-1">
          <label htmlFor="product-cost-price" className="block text-sm font-medium text-slate-800">
            Cost price <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="product-cost-price"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="2.10"
            value={costPrice}
            onChange={(event) => setCostPrice(event.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            What you pay for it. Used only for this calculation — it is not saved with
            the product.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSuggest}
          disabled={running}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-linear-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-60 sm:mb-6"
        >
          {running && <Spinner />}
          {running ? 'Calculating…' : 'Suggest prices'}
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {result && (
        <div className="mt-5">
          <p className="text-xs text-slate-600" aria-live="polite">
            {result.engine === 'ai'
              ? `Generated by ${result.model || 'the configured AI service'}, using the details above.`
              : engineNote}
          </p>

          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {result.tiers.map((tier) => {
              const isApplied = appliedKey === tier.key
              return (
                <li
                  key={tier.key}
                  className={`flex flex-col rounded-xl border bg-white p-4 shadow-sm transition ${
                    isApplied ? 'border-violet-400 ring-2 ring-violet-200' : 'border-slate-200'
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {tier.label}
                  </span>
                  <span className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                    {formatPrice(tier.price)}
                  </span>
                  <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600">
                    {tier.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleApply(tier)}
                    className={`mt-3 inline-flex items-center justify-center rounded-full px-4 py-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-4 ${
                      isApplied
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-200'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:ring-slate-200'
                    }`}
                  >
                    {isApplied ? 'Filled in ✓' : 'Use this price'}
                  </button>
                </li>
              )
            })}
          </ul>

          {appliedKey && (
            <p className="mt-3 text-xs font-medium text-emerald-700" aria-live="polite">
              The price field now holds{' '}
              {formatPrice(result.tiers.find((tier) => tier.key === appliedKey)?.price)}. You can
              still edit it before saving.
            </p>
          )}
        </div>
      )}

      <p className="mt-4 border-t border-violet-100 pt-3 text-[11px] leading-relaxed text-slate-500">
        These are estimates, not guaranteed market prices. They are not market research and
        nothing here has checked what competitors charge. Set the final price yourself.
      </p>

      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] font-semibold text-violet-700 hover:text-violet-800">
          How these numbers are calculated
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-slate-600">
          <li>
            With a cost price: Budget is 25% above cost, Recommended 60%, Premium 110%.
          </li>
          <li>
            Without one: the middle price of your own products in the same category (or of
            your whole shop) is the Recommended figure, with Budget 15% below and Premium
            20% above.
          </li>
          <li>
            A description containing words like &ldquo;organic&rdquo; or
            &ldquo;handmade&rdquo; nudges the Premium figure up 10%.
          </li>
          <li>
            No AI model is connected to this project, so this is a fixed rule set, not a
            model&rsquo;s opinion. It is the same calculation every time for the same
            inputs.
          </li>
        </ul>
      </details>
    </section>
  )
}
