import { useEffect, useState } from 'react'
import AppHeader from '../components/AppHeader.jsx'
import { Alert, Spinner } from '../components/FormBits.jsx'
import { useAuth } from '../components/AuthProvider.jsx'
import { supabase } from '../services/supabaseClient.js'
import ShopDetails from './ShopDetails.jsx'
import CustomerOrders from '../components/CustomerOrders.jsx'

/**
 * Where a customer lands after signing in.
 *
 * The shop list is read straight from the `shops` table, so whatever is really
 * in the database is what appears. An empty list is shown as an honest empty
 * state rather than filled with sample shops.
 */
export default function CustomerMarketplace() {
  const { profile, user } = useAuth()
  const [shops, setShops] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // Which shop the customer has opened, or null to show the marketplace list.
  const [selectedShop, setSelectedShop] = useState(null)
  // Swaps the marketplace for the customer's own order history.
  const [showOrders, setShowOrders] = useState(false)

  const firstName = profile?.full_name?.trim().split(' ')[0] || 'there'
  // profiles.id is the auth user's id, and orders.customer_id references it.
  const customerId = profile?.id ?? user?.id ?? null

  useEffect(() => {
    let active = true

    async function loadShops() {
      if (!supabase) {
        setError('Supabase is not configured, so shops cannot be loaded.')
        setLoading(false)
        return
      }

      const { data, error: queryError } = await supabase
        .from('shops')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(12)

      if (!active) return
      if (queryError) setError(queryError.message)
      else setShops(data ?? [])
      setLoading(false)
    }

    void loadShops()
    return () => {
      active = false
    }
  }, [])

  if (selectedShop) {
    return (
      <div className="min-h-screen bg-white text-slate-900 antialiased">
        <AppHeader subtitle="Customer" />
        <ShopDetails shop={selectedShop} onBack={() => setSelectedShop(null)} />
      </div>
    )
  }

  if (showOrders) {
    return (
      <div className="min-h-screen bg-white text-slate-900 antialiased">
        <AppHeader subtitle="Customer" />
        <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <button
            type="button"
            onClick={() => setShowOrders(false)}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            Back to marketplace
          </button>

          <div className="mt-8">
            <CustomerOrders customerId={customerId} />
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased">
      <AppHeader subtitle="Customer" />

      <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-blue-600 via-violet-600 to-orange-500 px-6 py-10 text-white shadow-xl shadow-violet-600/25 sm:px-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-white/15 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
              Customer marketplace
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Welcome, {firstName}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/90">
              Browse what nearby shops have on the shelf, place an order in a few
              taps, and follow it from “My orders”.
            </p>

            <button
              type="button"
              onClick={() => setShowOrders(true)}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/40 backdrop-blur transition hover:bg-white/25 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/50"
            >
              My orders
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>

        <section className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                Shops on ShelfConnect
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Read live from the shops table.
              </p>
            </div>
            {!loading && !error && (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {shops.length} {shops.length === 1 ? 'shop' : 'shops'}
              </span>
            )}
          </div>

          <div className="mt-6">
            {loading && (
              <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-600">
                <Spinner className="size-4 text-violet-600" />
                Loading shops…
              </div>
            )}

            {!loading && error && <Alert>Could not load shops: {error}</Alert>}

            {!loading && !error && shops.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm ring-1 ring-slate-200">
                  <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 9h16l-1.2-4.2A2 2 0 0 0 16.9 3H7.1a2 2 0 0 0-1.9 1.8L4 9z" />
                    <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" />
                    <path d="M9 20v-6h6v6" />
                  </svg>
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  No shops are listed yet
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                  When a shopkeeper creates a shop profile, it will appear here
                  automatically. Nothing is being shown because the table is
                  currently empty.
                </p>
              </div>
            )}

            {!loading && !error && shops.length > 0 && (
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {shops.map((shop) => (
                  <li key={shop.id} className="h-full">
                    <button
                      type="button"
                      onClick={() => setSelectedShop(shop)}
                      className="flex h-full w-full flex-col rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"
                    >
                      <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
                        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M4 9h16l-1.2-4.2A2 2 0 0 0 16.9 3H7.1a2 2 0 0 0-1.9 1.8L4 9z" />
                          <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" />
                        </svg>
                      </span>
                      <h3 className="mt-4 text-base font-semibold text-slate-900">
                        {shop.shop_name || 'Unnamed shop'}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        {[shop.address, shop.city].filter(Boolean).join(', ') || 'No address recorded'}
                      </p>
                      {shop.description && (
                        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
                          {shop.description}
                        </p>
                      )}
                      {shop.phone && (
                        <p className="mt-2 text-sm text-slate-500">{shop.phone}</p>
                      )}
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue-600">
                        View shop
                        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M9 18l6-6-6-6" />
                        </svg>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
