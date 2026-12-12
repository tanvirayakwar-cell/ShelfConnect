import { useState } from 'react'
import AuthLayout from '../components/AuthLayout.jsx'
import { Alert, Field, SubmitButton } from '../components/FormBits.jsx'
import { useAuth } from '../components/AuthProvider.jsx'
import { ROLES, friendlyError, signUp } from '../services/auth.js'

const ROLE_OPTIONS = [
  {
    value: ROLES.CUSTOMER,
    title: 'I am a customer',
    description: 'Find what local shops have in stock and reserve it.',
  },
  {
    value: ROLES.SHOPKEEPER,
    title: 'I run a shop',
    description: 'Manage your inventory, pricing and customer requests.',
  },
]

/**
 * Registration for both account types. The choice is stored as `role` on the
 * new profile row, and that value is what routes the account to the customer
 * marketplace or the shopkeeper dashboard from then on.
 */
export default function Register({ initialRole = ROLES.CUSTOMER, onSwitchToLogin, onBackToLanding }) {
  const { configured } = useAuth()
  const [values, setValues] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  })
  const [role, setRole] = useState(
    initialRole === ROLES.SHOPKEEPER ? ROLES.SHOPKEEPER : ROLES.CUSTOMER,
  )
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  function validate() {
    const next = {}
    if (!values.fullName.trim()) next.fullName = 'Enter your full name.'

    const email = values.email.trim()
    if (!email) next.email = 'Enter your email address.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = 'That does not look like a valid email address.'
    }

    if (values.phone.trim() && !/^[\d\s+()-]{6,20}$/.test(values.phone.trim())) {
      next.phone = 'Use digits, spaces, brackets or a leading +.'
    }

    if (!values.password) next.password = 'Choose a password.'
    else if (values.password.length < 8) next.password = 'Use at least 8 characters.'

    if (!values.confirmPassword) next.confirmPassword = 'Repeat your password.'
    else if (values.confirmPassword !== values.password) {
      next.confirmPassword = 'The two passwords do not match.'
    }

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
      const result = await signUp({ ...values, role })
      if (result.needsEmailConfirmation) {
        // No session yet: the profile row is created automatically the first
        // time they sign in after confirming, so show the check-your-inbox step.
        setPendingEmail(values.email.trim())
        setSubmitting(false)
      }
      // With a session, App redirects to the marketplace or dashboard.
    } catch (signUpError) {
      setError(friendlyError(signUpError))
      setSubmitting(false)
    }
  }

  if (pendingEmail) {
    return (
      <AuthLayout
        eyebrow="One more step"
        title="Confirm your email address"
        description="Your account has been created but is not active until the address is confirmed."
        footer={
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="font-semibold text-violet-700 underline-offset-4 hover:underline"
          >
            Go to sign in
          </button>
        }
      >
        <Alert tone="info">
          We sent a confirmation link to <strong>{pendingEmail}</strong>. Open it,
          then come back and sign in. Your {role} profile is created automatically
          at that point.
        </Alert>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      eyebrow="Create your account"
      title="Join ShelfConnect"
      description="Choose how you will use ShelfConnect. You can always create the other kind of account separately."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            Already have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="font-semibold text-violet-700 underline-offset-4 hover:underline"
            >
              Sign in
            </button>
          </p>
          <button
            type="button"
            onClick={onBackToLanding}
            className="text-sm font-medium text-slate-500 underline-offset-4 hover:text-slate-700 hover:underline"
          >
            Back to home
          </button>
        </div>
      }
    >
      {!configured && (
        <div className="mb-5">
          <Alert tone="info">
            Supabase is not configured yet. Add <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> to your <code>.env</code> file and
            restart the dev server.
          </Alert>
        </div>
      )}

      {error && (
        <div className="mb-5">
          <Alert>{error}</Alert>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <fieldset>
          <legend className="text-sm font-medium text-slate-800">Account type</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => {
              const selected = role === option.value
              return (
                <label
                  key={option.value}
                  className={`cursor-pointer rounded-xl border p-3.5 transition ${
                    selected
                      ? 'border-violet-400 bg-violet-50/70 ring-2 ring-violet-200'
                      : 'border-slate-300 bg-white hover:border-slate-400'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="role"
                      value={option.value}
                      checked={selected}
                      onChange={() => setRole(option.value)}
                      className="size-4 accent-violet-600"
                    />
                    <span className="text-sm font-semibold text-slate-900">{option.title}</span>
                  </span>
                  <span className="mt-1 block pl-6 text-xs leading-relaxed text-slate-600">
                    {option.description}
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <Field
          id="register-name"
          label="Full name"
          name="name"
          autoComplete="name"
          placeholder="Asha Patel"
          value={values.fullName}
          error={fieldErrors.fullName}
          onChange={(event) => update('fullName', event.target.value)}
        />

        <Field
          id="register-email"
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={values.email}
          error={fieldErrors.email}
          onChange={(event) => update('email', event.target.value)}
        />

        <Field
          id="register-phone"
          label="Phone number"
          type="tel"
          name="phone"
          autoComplete="tel"
          placeholder="Optional"
          hint="Optional. Useful for shopkeepers so customers can reach the shop."
          value={values.phone}
          error={fieldErrors.phone}
          onChange={(event) => update('phone', event.target.value)}
        />

        <Field
          id="register-password"
          label="Password"
          type="password"
          name="new-password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={values.password}
          error={fieldErrors.password}
          onChange={(event) => update('password', event.target.value)}
        />

        <Field
          id="register-confirm"
          label="Confirm password"
          type="password"
          name="confirm-password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={values.confirmPassword}
          error={fieldErrors.confirmPassword}
          onChange={(event) => update('confirmPassword', event.target.value)}
        />

        <SubmitButton type="submit" loading={submitting} loadingLabel="Creating account…">
          Create {role === ROLES.SHOPKEEPER ? 'shopkeeper' : 'customer'} account
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
