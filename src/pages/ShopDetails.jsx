import { useCallback, useEffect, useState } from 'react'
import { Alert, Spinner } from '../components/FormBits.jsx'
import { useAuth } from '../components/AuthProvider.jsx'
import OrderPanel from '../components/OrderPanel.jsx'
import {
  formatPrice,
  friendlyProductError,
  isAvailable,
  listProductsForShop,
} from '../services/products.js'

/**
 * A single shop as a customer sees it: the shop details plus its real product
 * list. Nothing is mocked - an empty shelf is shown as an empty shelf.
 */
export default function ShopDetails({ shop, onBack }) {
  const { profile, user } = useAuth()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Optional and reused for every order placed on this page. Left empty the
  // order is a pickup, which the delivery_address column allows.
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [confirmation, setConfirmation] = useState(null)

  const loadProducts = useCallback(() => {
    if (!shop?.id) {
      setLoading(false)
      return () => {}
    }

    let active = true
    setLoading(true)

    listProductsForShop(shop.id)
      .then((rows) => {
        if (!active) return
        setProducts(rows)
        setError('')
      })
      .catch((loadError) => {
        if (!active) return
        setError(friendlyProductError(loadError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [shop?.id])

  useEffect(loadProducts, [loadProducts])

  const canOrder = Boolean(profile?.id || user?.id)

  function handlePlaced({ order, productName, quantity, total }) {
    setConfirmation({
      status: order?.status ?? 'Pending',
      productName,
      quantity,
      total: order?.total ?? total,
    })
    // The order just took stock off the shelf, so it has to be re-read.
    loadProducts()
  }

  const location = [shop?.address, shop?.city].filter(Boolean).join(', ')
  const availableCount = products.filter(isAvailable).length

  return (
    <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 18l-6-6 6-6" />
        </svg>
        Back to marketplace
      </button>

      <header className="relative mt-6 overflow-hidden rounded-3xl bg-linear-to-br from-blue-600 via-violet-600 to-orange-500 px-6 py-10 text-white shadow-xl shadow-violet-600/25 sm:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-white/15 blur-2xl"
        />
        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
            Shop on ShelfConnect
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {shop?.shop_name || 'Unnamed shop'}
          </h1>
          {location && <p className="mt-2 text-sm text-white/90">{location}</p>}
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/90">
            {shop?.description || 'This shop has not added a description yet.'}
          </p>
          {shop?.phone && (
            <p className="mt-3 text-sm font-medium text-white/90">
              <span className="text-white/70">Phone </span>
              {shop.phone}
            </p>
          )}
        </div>
      </header>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">Products</h2>
            <p className="mt-1 text-sm text-slate-600">Read live from the products table.</p>
          </div>
          {!loading && !error && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {availableCount} available of {products.length}
            </span>
          )}
        </div>

        {confirmation && (
          <div className="mt-6">
            <Alert tone="success">
              <p className="font-semibold">
                Order placed: {confirmation.quantity} × {confirmation.productName}
              </p>
              <p className="mt-1">
                Total {formatPrice(confirmation.total)}, status {confirmation.status}.
                Follow it under “My orders” in the marketplace.
              </p>
            </Alert>
          </div>
        )}

        {canOrder && !loading && products.length > 0 && (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <label
              htmlFor="delivery-address"
              className="block text-sm font-medium text-slate-800"
            >
              Delivery address{' '}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="delivery-address"
              type="text"
              value={deliveryAddress}
              onChange={(event) => setDeliveryAddress(event.target.value)}
              maxLength={200}
              placeholder="Leave empty to collect from the shop"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Saved with every order you place on this page.
            </p>
          </div>
        )}

        <div className="mt-6">
          {loading && (
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-600">
              <Spinner className="size-4 text-violet-600" />
              Loading products…
            </div>
          )}

          {!loading && error && <Alert>Could not load products: {error}</Alert>}

          {!loading && !error && products.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
              <h3 className="text-base font-semibold text-slate-900">Nothing on the shelf yet</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                This shop has not listed any products. Check back once the
                shopkeeper adds their stock.
              </p>
            </div>
          )}

          {!loading && !error && products.length > 0 && (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => {
                const available = isAvailable(product)

                return (
                  <li
                    key={product.id}
                    className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition ${
                      available
                        ? 'border-slate-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg'
                        : 'border-slate-200/70 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold ring-1 ${
                          available
                            ? 'bg-blue-50 text-blue-600 ring-blue-100'
                            : 'bg-slate-100 text-slate-400 ring-slate-200'
                        }`}
                        aria-hidden="true"
                      >
                        {(product.name || '?').slice(0, 1).toUpperCase()}
                      </span>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ring-1 ${
                          available
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-100'
                            : 'bg-slate-100 text-slate-500 ring-slate-200'
                        }`}
                      >
                        {available ? `${product.stock} in stock` : 'Out of stock'}
                      </span>
                    </div>

                    <h3 className="mt-4 text-base font-semibold text-slate-900">
                      {product.name || 'Untitled product'}
                    </h3>

                    {product.category && (
                      <span className="mt-1.5 inline-flex w-fit rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-violet-700 ring-1 ring-violet-100">
                        {product.category}
                      </span>
                    )}

                    <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-600">
                      {product.description || 'No description added.'}
                    </p>

                    <p className="mt-4 text-lg font-bold tracking-tight text-slate-900">
                      {formatPrice(product.price)}
                    </p>

                    {!available ? (
                      <p className="mt-4 border-t border-slate-100 pt-4 text-xs font-medium text-slate-500">
                        Out of stock, so this cannot be ordered right now.
                      </p>
                    ) : canOrder ? (
                      <OrderPanel
                        key={`${product.id}-${product.stock}`}
                        product={product}
                        deliveryAddress={deliveryAddress}
                        onPlaced={handlePlaced}
                      />
                    ) : (
                      <p className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
                        Sign in as a customer to order this product.
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <p className="mt-6 text-xs leading-relaxed text-slate-500">
          Placing an order reserves the stock with the shop straight away. Stock
          is checked again inside the database, so the shelf can never go below
          zero and two customers cannot buy the same last unit.
        </p>
      </section>
    </main>
  )
}
