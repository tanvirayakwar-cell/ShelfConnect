import { useEffect, useState } from 'react'
import { Alert, Spinner } from './FormBits.jsx'
import ProductForm from './ProductForm.jsx'
import {
  createProduct,
  deleteProduct,
  formatPrice,
  friendlyProductError,
  isAvailable,
  listProductsForShop,
  updateProduct,
} from '../services/products.js'

/**
 * Product management for one shop.
 *
 * Every call is scoped to `shopId`, which the dashboard passes from the
 * signed-in shopkeeper's own shop row. Row Level Security on `products` is the
 * real boundary - the guards here only keep the UI honest.
 */
export default function ProductManager({ shopId }) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // null = closed, 'create' = add form, otherwise the product being edited.
  const [formMode, setFormMode] = useState(null)
  const [editing, setEditing] = useState(null)
  const [confirmingId, setConfirmingId] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    if (!shopId) {
      setLoading(false)
      return
    }

    setLoading(true)
    listProductsForShop(shopId)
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
  }, [shopId])

  async function handleCreate(values) {
    const created = await createProduct({ shopId, ...values })
    setProducts((current) => [created, ...current])
    setError('')
    setNotice(`${created.name} was added to your shop.`)
  }

  async function handleUpdate(values) {
    const updated = await updateProduct(editing.id, values)
    setProducts((current) => current.map((item) => (item.id === updated.id ? updated : item)))
    setError('')
    setNotice(`${updated.name} was updated.`)
    setFormMode(null)
    setEditing(null)
  }

  async function handleDelete(product) {
    setDeleting(true)
    try {
      await deleteProduct(product.id)
      setProducts((current) => current.filter((item) => item.id !== product.id))
      setNotice(`${product.name} was removed.`)
      setError('')
      setConfirmingId(null)
    } catch (deleteError) {
      setError(friendlyProductError(deleteError))
    } finally {
      setDeleting(false)
    }
  }

  function startEdit(product) {
    setEditing(product)
    setFormMode('edit')
    setConfirmingId(null)
    setNotice('')
  }

  function startCreate() {
    setEditing(null)
    setFormMode('create')
    setConfirmingId(null)
    setNotice('')
  }

  function cancelForm() {
    setFormMode(null)
    setEditing(null)
  }

  const outOfStock = products.filter((product) => !isAvailable(product)).length

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Products</h2>
          <p className="mt-1 text-sm text-slate-600">
            Everything you list here is what customers browse in your shop.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!loading && products.length > 0 && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {products.length} {products.length === 1 ? 'product' : 'products'}
              {outOfStock > 0 && ` · ${outOfStock} out of stock`}
            </span>
          )}

          {formMode !== 'create' && (
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex items-center gap-1.5 rounded-full bg-linear-to-r from-blue-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
            >
              <span aria-hidden="true">+</span>
              Add product
            </button>
          )}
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

      {formMode === 'create' && (
        <div className="mt-6">
          <ProductForm mode="create" catalogue={products} onSubmit={handleCreate} onCancel={cancelForm} />
        </div>
      )}

      {formMode === 'edit' && editing && (
        <div className="mt-6">
          <ProductForm
            key={editing.id}
            mode="edit"
            product={editing}
            catalogue={products}
            onSubmit={handleUpdate}
            onCancel={cancelForm}
          />
        </div>
      )}

      <div className="mt-6">
        {loading && (
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-600">
            <Spinner className="size-4 text-violet-600" />
            Loading your products…
          </div>
        )}

        {!loading && !error && products.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm ring-1 ring-slate-200">
              <svg
                viewBox="0 0 24 24"
                className="size-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 7h18M3 12h18M3 17h18" />
                <path d="M7 7v10M12 7v10M17 7v10" opacity="0.35" />
              </svg>
            </span>
            <h3 className="mt-4 text-base font-semibold text-slate-900">No products yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              Add your first product and it will appear in your shop straight away.
              Nothing is shown here because your product list is genuinely empty.
            </p>
            <button
              type="button"
              onClick={startCreate}
              className="mt-5 inline-flex items-center rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
            >
              Add your first product
            </button>
          </div>
        )}

        {!loading && products.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2">
            {products.map((product) => {
              const available = isAvailable(product)
              const isConfirming = confirmingId === product.id

              return (
                <li
                  key={product.id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold text-slate-900">
                        {product.name || 'Untitled product'}
                      </h3>
                      {product.category && (
                        <span className="mt-1.5 inline-flex rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-violet-700 ring-1 ring-violet-100">
                          {product.category}
                        </span>
                      )}
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ring-1 ${
                        available
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-100'
                          : 'bg-orange-50 text-orange-700 ring-orange-100'
                      }`}
                    >
                      {available ? `${product.stock} in stock` : 'Out of stock'}
                    </span>
                  </div>

                  <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600">
                    {product.description || 'No description added.'}
                  </p>

                  <p className="mt-4 text-lg font-bold tracking-tight text-slate-900">
                    {formatPrice(product.price)}
                  </p>

                  {isConfirming ? (
                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5">
                      <p className="text-xs font-medium leading-relaxed text-red-800">
                        Delete {product.name || 'this product'}? This cannot be undone.
                      </p>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          disabled={deleting}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-red-200 disabled:opacity-60"
                        >
                          {deleting && <Spinner className="size-3.5" />}
                          {deleting ? 'Deleting…' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingId(null)}
                          disabled={deleting}
                          className="inline-flex flex-1 items-center justify-center rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                        >
                          Keep it
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() => startEdit(product)}
                        className="inline-flex flex-1 items-center justify-center rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingId(product.id)
                          setNotice('')
                        }}
                        className="inline-flex flex-1 items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 transition hover:border-red-200 hover:bg-red-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-red-100"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        Product photos are not available yet — Supabase Storage has not been
        verified for this project, so uploads are deliberately left out rather
        than faked.
      </p>
    </section>
  )
}
