import { useState } from 'react'
import AuthLayout from '../components/AuthLayout.jsx'
import { Alert, Field, SubmitButton } from '../components/FormBits.jsx'
import { useAuth } from '../components/AuthProvider.jsx'
import { friendlyError, signIn } from '../services/auth.js'

/**
 * Shared sign-in screen for both customers and shopkeepers. The role is not
 * chosen here - it comes from the user's profile row, which is what decides
 * where they land after signing in.
 */
export default function Login({ onSwitchToRegister, onForgotPassword, onBackToLanding }) {
  const { configured } = useAuth()
  const [values, setValues] = useState({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  function validate() {
    const next = {}
    if (!values.email.trim()) next.email = 'Enter the email address for your account.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      next.email = 'That does not look like a valid email address.'
    }
    if (!values.password) next.password = 'Enter your password.'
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
      // On success the auth provider picks up the new session and App renders
      // the customer marketplace or the shopkeeper dashboard automatically.
      await signIn(values)
    } catch (signInError) {
      setError(friendlyError(signInError))
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to ShelfConnect"
      description="One account for shopping locally or running your shop."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            New here?{' '}
            <button
              type="button"
              onClick={onSwitchToRegister}
              className="font-semibold text-violet-700 underline-offset-4 hover:underline"
            >
              Create an account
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
        <Field
          id="login-email"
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
          id="login-password"
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={values.password}
          error={fieldErrors.password}
          onChange={(event) => update('password', event.target.value)}
        />

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onForgotPassword}
            className="text-sm font-semibold text-violet-700 underline-offset-4 hover:underline"
          >
            Forgot password?
          </button>
        </div>

        <SubmitButton type="submit" loading={submitting} loadingLabel="Signing in…">
          Sign in
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
