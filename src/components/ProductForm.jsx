import { useState } from 'react'
import { Alert, Field, SubmitButton, TextArea } from './FormBits.jsx'
import PriceSuggestPanel from './PriceSuggestPanel.jsx'
import { friendlyProductError, validateProduct } from '../services/products.js'

const EMPTY = { name: '', description: '', category: '', price: '', stock: '' }

const MAX = { name: 120, description: 1000, category: 60 }

/**
 * Add / edit form for a single product.
 *
 * The owning shop is never a field: it is passed in by the dashboard from the
 * shopkeeper's real shop row, so the browser cannot choose which shop a product
 * belongs to.
 */
export default function ProductForm({ mode = 'create', product, onSubmit, onCancel, catalogue = [] }) {
  const isEdit = mode === 'edit'

  const [values, setValues] = useState(() =>
    isEdit && product
      ? {
          name: product.name ?? '',
          description: product.description ?? '',
          category: product.category ?? '',
          price: product.price === null || product.price === undefined ? '' : String(product.price),
          stock: product.stock === null || product.stock === undefined ? '' : String(product.stock),
        }
      : EMPTY,
  )
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // Opened on demand from the "Suggest price with AI" button below.
  const [showSuggest, setShowSuggest] = useState(false)

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const nextErrors = validateProduct(values)
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      await onSubmit(values)
      if (!isEdit) {
        // The add form stays on screen, so reset it for the next product.
        setValues(EMPTY)
        setSubmitting(false)
        setShowSuggest(false)
      }
      // On edit the parent closes the form, so the button is left in its busy
      // state rather than flickering back to "Save changes" as it unmounts.
    } catch (submitError) {
      setError(friendlyProductError(submitError))
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {isEdit ? 'Edit product' : 'Add a product'}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {isEdit
              ? 'Change any detail and save. Customers see the update immediately.'
              : 'These details are what customers browse in your shop.'}
          </p>
        </div>
        <span className="hidden shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-blue-700 ring-1 ring-blue-100 sm:inline">
          {isEdit ? 'Editing' : 'New'}
        </span>
      </div>

      {error && (
        <div className="mt-5">
          <Alert>{error}</Alert>
        </div>
      )}

      <div className="mt-5 space-y-5">
        <Field
          id="product-name"
          label="Product name"
          name="productName"
          placeholder="Sourdough loaf"
          maxLength={MAX.name}
          value={values.name}
          error={fieldErrors.name}
          onChange={(event) => update('name', event.target.value)}
        />

        <TextArea
          id="product-description"
          label="Description"
          name="productDescription"
          rows={3}
          placeholder="What is it, and what makes it worth buying?"
          hint="Optional."
          maxLength={MAX.description}
          value={values.description}
          error={fieldErrors.description}
          onChange={(event) => update('description', event.target.value)}
        />

        <Field
          id="product-category"
          label="Category"
          name="productCategory"
          placeholder="Bakery"
          hint="Groups your products, for example Bakery, Produce or Dairy."
          maxLength={MAX.category}
          value={values.category}
          error={fieldErrors.category}
          onChange={(event) => update('category', event.target.value)}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            id="product-price"
            label="Price"
            type="number"
            name="productPrice"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder="4.50"
            hint="Must be greater than zero."
            value={values.price}
            error={fieldErrors.price}
            onChange={(event) => update('price', event.target.value)}
          />

          <Field
            id="product-stock"
            label="Stock available"
            type="number"
            name="productStock"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="12"
            hint="Cannot be negative. 0 means out of stock."
            value={values.stock}
            error={fieldErrors.stock}
            onChange={(event) => update('stock', event.target.value)}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShowSuggest((current) => !current)}
          aria-expanded={showSuggest}
          aria-controls="price-suggest-panel"
          className="inline-flex items-center gap-1.5 rounded-full border border-violet-300 bg-white px-4 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
        >
          <span aria-hidden="true">✦</span>
          {showSuggest ? 'Hide price suggestions' : 'Suggest price with AI'}
        </button>
        <span className="text-xs text-slate-500">
          Three estimates for the price field, based on what you typed above.
        </span>
      </div>

      {showSuggest && (
        <div id="price-suggest-panel">
          <PriceSuggestPanel
            values={values}
            catalogue={catalogue}
            productId={isEdit && product ? product.id : null}
            onApply={(price) => update('price', String(price))}
          />
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SubmitButton
          type="submit"
          loading={submitting}
          loadingLabel={isEdit ? 'Saving…' : 'Adding…'}
        >
          {isEdit ? 'Save changes' : 'Add product'}
        </SubmitButton>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="inline-flex w-full items-center justify-center rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 disabled:opacity-60 sm:w-auto"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
