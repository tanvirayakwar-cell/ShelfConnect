import { useEffect, useState } from 'react'
import AppHeader from '../components/AppHeader.jsx'
import CreateShopForm from '../components/CreateShopForm.jsx'
import ProductManager from '../components/ProductManager.jsx'
import ShopOrderManager from '../components/ShopOrderManager.jsx'
import { Alert, Spinner } from '../components/FormBits.jsx'
import { useAuth } from '../components/AuthProvider.jsx'
import { friendlyShopError, getShopForOwner } from '../services/shops.js'

/**
 * Where a shopkeeper lands after signing in.
 *
 * Everything shown here comes from real rows: `profiles` for the account and
 * `shops` for the shop. Nothing is invented, and tools that are not built yet
 * are still labelled as such.
 */
export default function ShopkeeperDashboard() {
  const { profile, user } = useAuth()

  // profiles.id is the auth user's id, and it is what shops.owner_id references.
  const ownerId = profile?.id ?? user?.id ?? null

  const [shop, setShop] = useState(null)
  const [loadingShop, setLoadingShop] = useState(true)
  const [shopError, setShopError] = useState('')
  const [notice, setNotice] = useState('')
  // Bumped when an order is cancelled: that puts stock back, so the product
  // list on this page would otherwise be out of date.
  const [productsKey, setProductsKey] = useState(0)

  useEffect(() => {
    if (!ownerId) {
      setLoadingShop(false)
      return
    }

    let active = true
    setLoadingShop(true)

    getShopForOwner(ownerId)
      .then((row) => {
        if (!active) return
        setShop(row)
        setShopError('')
      })
      .catch((error) => {
        if (!active) return
        setShopError(friendlyShopError(error))
      })
      .finally(() => {
        if (active) setLoadingShop(false)
      })

    return () => {
      active = false
    }
  }, [ownerId])

  const displayName = profile?.full_name || user?.email || 'Shopkeeper'
  const joined = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null

  const shopCreated = shop?.created_at
    ? new Date(shop.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null

  const upcoming = [
    {
      title: 'AI price suggestions',
      body: 'Suggested price bands based on local demand and comparable items.',
      accent: 'border-t-orange-500',
    },
  ]

  function handleCreated(createdShop, { alreadyExisted } = {}) {
    setShop(createdShop)
    setShopError('')
    setNotice(
      alreadyExisted
        ? 'You already had a shop saved, so here it is.'
        : 'Your shop is saved. Customers can now find it in the marketplace.',
    )
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased">
      <AppHeader subtitle="Shopkeeper" />

      <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-blue-600 via-violet-600 to-orange-500 px-6 py-10 text-white shadow-xl shadow-violet-600/25 sm:px-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-white/15 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
              Shopkeeper dashboard
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              {displayName}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/90">
              {shop
                ? `Your shop, ${shop.shop_name}, is on ShelfConnect. Add products, then accept and track the orders that come in.`
                : 'Set up your shop profile to get started. It takes one short form, and it is the first real step towards selling on ShelfConnect.'}
            </p>
          </div>
        </div>

        {notice && (
          <div className="mt-6">
            <Alert tone="success">{notice}</Alert>
          </div>
        )}

        <div className="mt-10 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          {/* Real profile data */}
          <section className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">Your profile</h2>
            <p className="mt-1 text-sm text-slate-600">
              Saved in the <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">profiles</code>{' '}
              table.
            </p>

            <dl className="mt-5 space-y-4">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Full name
                </dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">
                  {profile?.full_name || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Email
                </dt>
                <dd className="mt-0.5 break-all text-sm font-medium text-slate-900">
                  {profile?.email || user?.email || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Phone
                </dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">
                  {profile?.phone || 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Account type
                </dt>
                <dd className="mt-0.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold capitalize text-violet-700 ring-1 ring-violet-100">
                    {profile?.role || 'shopkeeper'}
                  </span>
                </dd>
              </div>
              {joined && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Member since
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">{joined}</dd>
                </div>
              )}
            </dl>
          </section>

          {/* Shop: loading, error, saved details, or the create form */}
          <div className="space-y-4">
            {shopError && <Alert>{shopError}</Alert>}

            {loadingShop ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="flex items-center gap-2 text-sm font-medium text-slate-500">
                  <Spinner className="size-4 text-violet-600" />
                  Checking for your shop…
                </p>
              </section>
            ) : shop ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Your shop</h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Saved in the{' '}
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">shops</code> table.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-100">
                    Saved
                  </span>
                </div>

                <h3 className="mt-5 text-xl font-bold tracking-tight text-slate-900">
                  {shop.shop_name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {shop.description || 'No description added.'}
                </p>

                <dl className="mt-5 space-y-4 border-t border-slate-100 pt-5">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Phone
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium text-slate-900">{shop.phone}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Address
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium text-slate-900">{shop.address}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      City
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium text-slate-900">{shop.city}</dd>
                  </div>
                  {shopCreated && (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Created
                      </dt>
                      <dd className="mt-0.5 text-sm font-medium text-slate-900">{shopCreated}</dd>
                    </div>
                  )}
                </dl>

                <p className="mt-5 rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-500">
                  One shop per account. Editing these details is not built yet.
                </p>
              </section>
            ) : ownerId ? (
              <CreateShopForm ownerId={ownerId} onCreated={handleCreated} />
            ) : (
              <Alert tone="info">
                Your profile could not be loaded, so a shop cannot be linked to it
                yet. Try signing out and back in.
              </Alert>
            )}
          </div>
        </div>

        {/* Products and orders only make sense once the shop exists. */}
        {!loadingShop && shop && (
          <>
            <ProductManager key={productsKey} shopId={shop.id} />
            <ShopOrderManager
              shopId={shop.id}
              onStockChanged={() => setProductsKey((current) => current + 1)}
            />
          </>
        )}

        {/* Honest roadmap */}
        <section className="mt-10">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Shop tools</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Not built yet
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {upcoming.map((item) => (
              <article
                key={item.title}
                className={`rounded-2xl border border-slate-200 border-t-4 bg-white p-5 shadow-sm ${item.accent}`}
              >
                <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.body}</p>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Coming next
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
