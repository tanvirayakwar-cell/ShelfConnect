import { useCallback, useEffect, useState } from 'react'
import { Alert, Spinner } from './FormBits.jsx'
import { formatPrice } from '../services/products.js'
import {
  ORDER_STATUSES,
  formatOrderDate,
  friendlyOrderError,
  listOrdersForShop,
  setOrderStatus,
  statusTone,
} from '../services/orders.js'

/**
 * Incoming orders for one shop.
 *
 * Every row is filtered to `shopId`, which the dashboard passes from the
 * signed-in shopkeeper's own shop row, and the RLS policy on `orders` enforces
 * the same rule in the database.
 *
 * Status changes go through set_order_status(), which re-checks ownership,
 * refuses to revive a cancelled order, and puts the stock back when an order is
 * cancelled. The buttons here cannot bypass any of that.
 */
export default function ShopOrderManager({ shopId, onStockChanged }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [updatingId, setUpdatingId] = useState(null)
  const [filter, setFilter] = useState('All')

  const load = useCallback(() => {
    if (!shopId) {
      setLoading(false)
      return () => {}
    }

    let active = true
    setLoading(true)

    listOrdersForShop(shopId)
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
  }, [shopId])

  useEffect(load, [load])

  async function handleStatusChange(order, nextStatus) {
    if (updatingId) return

    setUpdatingId(order.id)
    setError('')
    setNotice('')
    try {
      const updated = await setOrderStatus(order.id, nextStatus)
      // set_order_status returns the bare orders row, without its embedded
      // items, so only the status is merged back. Spreading the whole result
      // would blank out the product list on this card.
      setOrders((current) =>
        current.map((item) =>
          item.id === order.id
            ? { ...item, status: updated?.status ?? nextStatus, total: updated?.total ?? item.total }
            : item,
        ),
      )
      setNotice(`Order marked ${nextStatus}.`)
      // Cancelling puts stock back on the shelf, so the product list is stale.
      if (nextStatus === 'Cancelled') onStockChanged?.()
    } catch (updateError) {
      setError(friendlyOrderError(updateError))
    } finally {
      setUpdatingId(null)
    }
  }

  const counts = ORDER_STATUSES.reduce((acc, status) => {
    acc[status] = orders.filter((order) => order.status === status).length
    return acc
  }, {})

  const visible = filter === 'All' ? orders : orders.filter((order) => order.status === filter)
  const filters = ['All', ...ORDER_STATUSES]

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Orders</h2>
          <p className="mt-1 text-sm text-slate-600">
            Orders placed with your shop. Accept, complete or cancel them here.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!loading && orders.length > 0 && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {orders.length} {orders.length === 1 ? 'order' : 'orders'}
              {counts.Pending > 0 && ` · ${counts.Pending} pending`}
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

      {notice && (
        <div className="mt-4">
          <Alert tone="success">{notice}</Alert>
        </div>
      )}

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {!loading && orders.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {filters.map((name) => {
            const active = filter === name
            const count = name === 'All' ? orders.length : counts[name]
            return (
              <button
                key={name}
                type="button"
                onClick={() => setFilter(name)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {name}
                <span
                  className={`rounded-full px-1.5 text-[10px] ${
                    active ? 'bg-white/20' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div className="mt-6">
        {loading && orders.length === 0 && (
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-600">
            <Spinner className="size-4 text-violet-600" />
            Loading orders…
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm ring-1 ring-slate-200">
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h10" />
                <circle cx="19" cy="17" r="2" />
              </svg>
            </span>
            <h3 className="mt-4 text-base font-semibold text-slate-900">No orders yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              When a customer orders one of your products it will appear here
              straight away. Nothing is shown because no order has been placed.
            </p>
          </div>
        )}

        {!loading && orders.length > 0 && visible.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
            <p className="text-sm text-slate-600">
              No orders with the status <span className="font-semibold">{filter}</span>.
            </p>
          </div>
        )}

        {visible.length > 0 && (
          <ul className="space-y-4">
            {visible.map((order) => {
              const busy = updatingId === order.id
              const locked = order.status === 'Cancelled'

              return (
                <li
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {order.customerName}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ring-1 ${statusTone(order.status)}`}
                        >
                          {order.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatOrderDate(order.createdAt)}
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="font-mono text-[11px]">
                          #{String(order.id).slice(0, 8)}
                        </span>
                      </p>
                    </div>

                    <p className="shrink-0 text-lg font-bold tracking-tight text-slate-900">
                      {formatPrice(order.total)}
                    </p>
                  </div>

                  <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-600 sm:grid-cols-2">
                    <p>
                      <span className="font-semibold text-slate-700">Email: </span>
                      {order.customerEmail || 'Not provided'}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-700">Phone: </span>
                      {order.customerPhone || 'Not provided'}
                    </p>
                    {order.deliveryAddress && (
                      <p className="sm:col-span-2">
                        <span className="font-semibold text-slate-700">Deliver to: </span>
                        {order.deliveryAddress}
                      </p>
                    )}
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
                              {item.category && ` · ${item.category}`}
                            </p>
                          </div>
                          <span className="shrink-0 text-sm font-semibold text-slate-900">
                            {formatPrice(item.lineTotal)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Set status
                    </p>

                    {locked ? (
                      <p className="mt-2 rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                        This order was cancelled and the stock was returned to your
                        shelf. A cancelled order cannot be reopened.
                      </p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {ORDER_STATUSES.map((status) => {
                          const current = order.status === status
                          return (
                            <button
                              key={status}
                              type="button"
                              onClick={() => handleStatusChange(order, status)}
                              disabled={busy || current}
                              aria-pressed={current}
                              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 disabled:cursor-not-allowed ${
                                current
                                  ? 'bg-slate-900 text-white shadow-sm'
                                  : status === 'Cancelled'
                                    ? 'border border-slate-300 bg-white text-red-600 hover:border-red-200 hover:bg-red-50 disabled:opacity-60'
                                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60'
                              }`}
                            >
                              {busy && !current && <Spinner className="size-3" />}
                              {status}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
