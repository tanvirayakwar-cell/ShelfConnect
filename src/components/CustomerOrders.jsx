import { useCallback, useEffect, useState } from 'react'
import { Alert, Spinner } from './FormBits.jsx'
import { formatPrice } from '../services/products.js'
import {
  formatOrderDate,
  friendlyOrderError,
  listOrdersForCustomer,
  statusMeaning,
  statusTone,
} from '../services/orders.js'

/**
 * A customer's own order history.
 *
 * Rows come straight from the `orders` table filtered to this customer, and the
 * RLS policy on `orders` enforces the same thing in the database. An empty list
 * is shown as an empty list.
 */
export default function CustomerOrders({ customerId }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    if (!customerId) {
      setLoading(false)
      return () => {}
    }

    let active = true
    setLoading(true)

    listOrdersForCustomer(customerId)
      .then((rows) => {
        if (!active) return
        setOrders(rows)
        setError('')
      })
      .catch((loadError) => {
        if (!active) return
        setError(friendlyOrderError(loadError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [customerId])

  useEffect(load, [load])

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">My orders</h2>
          <p className="mt-1 text-sm text-slate-600">
            Every order you have placed, and where each one has got to.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!loading && !error && orders.length > 0 && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {orders.length} {orders.length === 1 ? 'order' : 'orders'}
            </span>
          )}
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 disabled:opacity-60"
          >
            {loading ? <Spinner className="size-3.5" /> : (
              <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-3-6.7M21 3v6h-6" />
              </svg>
            )}
            Refresh
          </button>
        </div>
      </div>

      <div className="mt-6">
        {loading && orders.length === 0 && (
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-600">
            <Spinner className="size-4 text-violet-600" />
            Loading your orders…
          </div>
        )}

        {!loading && error && <Alert>{error}</Alert>}

        {!loading && !error && orders.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm ring-1 ring-slate-200">
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8h12l-1 12H7L6 8z" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" />
              </svg>
            </span>
            <h3 className="mt-4 text-base font-semibold text-slate-900">No orders yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              Open a shop from the marketplace and place your first order. It will
              appear here with its status.
            </p>
          </div>
        )}

        {!loading && orders.length > 0 && (
          <ul className="space-y-4">
            {orders.map((order) => (
              <li
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900">
                      {order.shopName || 'Shop'}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatOrderDate(order.createdAt)}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ring-1 ${statusTone(order.status)}`}
                  >
                    {order.status}
                  </span>
                </div>

                {order.items.length > 0 && (
                  <ul className="mt-4 divide-y divide-slate-100 border-y border-slate-100">
                    {order.items.map((item) => (
                      <li
                        key={item.id ?? `${order.id}-${item.productId}`}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {item.productName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.quantity} × {formatPrice(item.unitPrice)}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-slate-900">
                          {formatPrice(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3">
                  <p className="text-xs leading-relaxed text-slate-500">
                    {statusMeaning(order.status)}
                  </p>
                  <p className="text-lg font-bold tracking-tight text-slate-900">
                    {formatPrice(order.total)}
                  </p>
                </div>

                {order.deliveryAddress && (
                  <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                    <span className="font-semibold text-slate-700">Deliver to: </span>
                    {order.deliveryAddress}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
