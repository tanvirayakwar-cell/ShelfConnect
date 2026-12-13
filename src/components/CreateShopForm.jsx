import { useState } from 'react'
import { Alert, Field, SubmitButton, TextArea } from './FormBits.jsx'
import { createShop, friendlyShopError } from '../services/shops.js'

const EMPTY = {
  shopName: '',
  description: '',
  phone: '',
  address: '',
  city: '',
}

const MAX = {
  shopName: 80,
  description: 500,
  phone: 20,
  address: 160,
  city: 80,
}

/**
 * "Create Your Shop" form.
 *
 * Owner is never a field: the shop is attached to the signed-in profile by
 * `createShop`, so the browser cannot choose which account a shop belongs to.
 */
export default function CreateShopForm({ ownerId, onCreated }) {
  const [values, setValues] = useState(EMPTY)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  function validate() {
    const next = {}

    const shopName = values.shopName.trim()
    if (!shopName) next.shopName = 'Enter your shop name.'
    else if (shopName.length < 2) next.shopName = 'Use at least 2 characters.'
    else if (shopName.length > MAX.shopName) next.shopName = `Keep it under ${MAX.shopName} characters.`

    if (values.description.trim().length > MAX.description) {
      next.description = `Keep the description under ${MAX.description} characters.`
    }

    const phone = values.phone.trim()
    if (!phone) next.phone = 'Enter a phone number customers can call.'
    else if (!/^[\d\s+()-]{6,20}$/.test(phone)) {
      next.phone = 'Use digits, spaces, brackets or a leading +.'
    }

    const address = values.address.trim()
    if (!address) next.address = 'Enter the shop address.'

    const city = values.city.trim()
    if (!city) next.city = 'Enter the city your shop is in.'

    return next
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const nextErrors = validate()
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      const { shop, alreadyExisted } = await createShop({ ownerId, ...values })
      onCreated(shop, { alreadyExisted })
      // No setSubmitting(false) on success: this form is replaced by the shop
      // details, so the button must not flip back to "Create shop" mid-render.
    } catch (createError) {
      setError(friendlyShopError(createError))
      setSubmitting(false)
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Create your shop</h2>
          <p className="mt-1 text-sm text-slate-600">
            These details are what customers will see when they find you on ShelfConnect.
          </p>
        </div>
        <span className="hidden shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-blue-700 ring-1 ring-blue-100 sm:inline">
          Step 1
        </span>
      </div>

      {error && (
        <div className="mt-5">
          <Alert>{error}</Alert>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
        <Field
          id="shop-name"
          label="Shop name"
          name="shopName"
          autoComplete="organization"
          placeholder="Patel's Corner Store"
          maxLength={MAX.shopName}
          value={values.shopName}
          error={fieldErrors.shopName}
          onChange={(event) => update('shopName', event.target.value)}
        />

        <TextArea
          id="shop-description"
          label="Description"
          name="description"
          rows={4}
          placeholder="What do you sell? Anything that makes your shop worth a visit."
          hint="Optional, but it helps customers decide to visit."
          maxLength={MAX.description}
          value={values.description}
          error={fieldErrors.description}
          onChange={(event) => update('description', event.target.value)}
        />

        <Field
          id="shop-phone"
          label="Phone number"
          type="tel"
          name="shopPhone"
          autoComplete="tel"
          placeholder="+1 555 0100"
          maxLength={MAX.phone}
          value={values.phone}
          error={fieldErrors.phone}
          onChange={(event) => update('phone', event.target.value)}
        />

        <Field
          id="shop-address"
          label="Address"
          name="shopAddress"
          autoComplete="street-address"
          placeholder="24 Market Street"
          maxLength={MAX.address}
          value={values.address}
          error={fieldErrors.address}
          onChange={(event) => update('address', event.target.value)}
        />

        <Field
          id="shop-city"
          label="City"
          name="shopCity"
          autoComplete="address-level2"
          placeholder="Springfield"
          maxLength={MAX.city}
          value={values.city}
          error={fieldErrors.city}
          onChange={(event) => update('city', event.target.value)}
        />

        <SubmitButton type="submit" loading={submitting} loadingLabel="Creating your shop…">
          Create shop
        </SubmitButton>

        <p className="text-xs leading-relaxed text-slate-500">
          Saved to the <code className="rounded bg-slate-100 px-1.5 py-0.5">shops</code>{' '}
          table and linked to your account. You can create one shop per account.
        </p>
      </form>
    </section>
  )
}
