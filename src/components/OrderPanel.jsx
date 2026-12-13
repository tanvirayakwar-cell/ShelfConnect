import { useState } from 'react'
import { Spinner } from './FormBits.jsx'
import { formatPrice } from '../services/products.js'
import { friendlyOrderError, placeOrder } from '../services/orders.js'

/**
 * The buy controls on one product card.
 *
 * Quantity is clamped to what is actually on the shelf, the total is derived
 * from the product's own price rather than typed by the customer, and the
 * button cannot be pressed twice while a request is in flight - which is what
 * stops a double click from producing two orders.
 *
 * The real guarantee is in the database: place_order() locks the product row,
 * re-checks the stock and writes the order and the stock decrement in one
 * transaction. Nothing here can talk it into overselling.
 */
export default function OrderPanel({ product, deliveryAddress, onPlaced }) {
  const max = Math.max(0, Math.floor(Number(product.stock) || 0))
  const [quantity, setQuantity] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const unitPrice = product.price === null ? null : Number(product.price)
  const total = unitPrice === null ? null : unitPrice * quantity

  function step(delta) {
    setError('')
    setQuantity((current) => {
      const next = current + delta
      if (next < 1) return 1
      if (next > max) return max
      return next
    })
  }

  function handleQuantityChange(event) {
    const raw = event.target.value
    setError('')
    if (raw === '') {
      setQuantity('')
      return
    }
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) return
    setQuantity(Math.min(Math.max(Math.floor(parsed), 1), max))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    const amount = Number(quantity)
    if (!Number.isInteger(amount) || amount < 1) {
      setError('Choose a quantity of at least 1.')
      return
    }
    if (amount > max) {
      setError(`Only ${max} left in stock.`)
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const order = await placeOrder({
        productId: product.id,
        quantity: amount,
        deliveryAddress,
      })
      onPlaced?.({
        order,
        productName: product.name,
        quantity: amount,
        total: total,
      })
    } catch (orderError) {
      setError(friendlyOrderError(orderError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 border-t border-slate-100 pt-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Quantity
        </span>

        <div className="flex items-center gap-1 rounded-full border border-slate-300 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={submitting || quantity <= 1}
            aria-label="Decrease quantity"
            className="grid size-7 place-items-center rounded-full text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M5 12h14" />
            </svg>
          </button>

          <label className="sr-only" htmlFor={`quantity-${product.id}`}>
            Quantity of {product.name || 'product'}
          </label>
          <input
            id={`quantity-${product.id}`}
            type="number"
            inputMode="numeric"
            min="1"
            max={max}
            step="1"
            value={quantity}
            onChange={handleQuantityChange}
            disabled={submitting}
            className="w-11 appearance-none border-0 bg-transparent p-0 text-center text-sm font-semibold text-slate-900 outline-none focus:ring-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />

          <button
            type="button"
            onClick={() => step(1)}
            disabled={submitting || quantity >= max}
            aria-label="Increase quantity"
            className="grid size-7 place-items-center rounded-full text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-3">
        <span className="text-xs text-slate-500">Total</span>
        <span className="text-base font-bold tracking-tight text-slate-900">
          {formatPrice(total)}
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium leading-relaxed text-red-800">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || max < 1}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-linear-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:shadow-xl hover:shadow-violet-600/30 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting && <Spinner className="size-4" />}
        {submitting ? 'Placing order…' : 'Place order'}
      </button>
    </form>
  )
}
