import { useState } from 'react'
import AuthLayout from '../components/AuthLayout.jsx'
import { Alert, Field, SubmitButton } from '../components/FormBits.jsx'
import { useAuth } from '../components/AuthProvider.jsx'
import { friendlyError, sendPasswordResetEmail } from '../services/auth.js'

/**
 * Asks for an email address and has Supabase send a recovery link.
 *
 * The success message never says whether the address is registered: Supabase
 * deliberately does not reveal that, and saying so here would turn this screen
 * into a way to discover which emails have accounts.
 */
export default function ForgotPassword({ onBackToLogin, onBackToLanding }) {
  const { configured } = useAuth()
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sentTo, setSentTo] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const trimmed = email.trim()
    if (!trimmed) {
      setFieldError('Enter the email address for your account.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFieldError('That does not look like a valid email address.')
      return
    }
    setFieldError('')

    setSubmitting(true)
    try {
      await sendPasswordResetEmail(trimmed)
      setSentTo(trimmed)
    } catch (sendError) {
      setError(friendlyError(sendError))
    } finally {
      setSubmitting(false)
    }
  }

  if (sentTo) {
    return (
      <AuthLayout
        eyebrow="Check your inbox"
        title="Reset link sent"
        description="Follow the link in the email to choose a new password."
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToLogin}
              className="font-semibold text-violet-700 underline-offset-4 hover:underline"
            >
              Back to sign in
            </button>
            <button
              type="button"
              onClick={() => setSentTo('')}
              className="text-sm font-medium text-slate-500 underline-offset-4 hover:text-slate-700 hover:underline"
            >
              Use a different email
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <Alert tone="success">
            If <strong>{sentTo}</strong> belongs to a ShelfConnect account, a
            password reset email is on its way. The link expires after a short
            time and can only be used once.
          </Alert>
          <Alert tone="info">
            Nothing arrived? Check the spam folder, and make sure the address
            matches the one you signed up with.
          </Alert>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Forgot your password?"
      description="Enter the email address you registered with and we will send you a link to set a new password."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToLogin}
            className="font-semibold text-violet-700 underline-offset-4 hover:underline"
          >
            Back to sign in
          </button>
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
          id="forgot-email"
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          error={fieldError}
          onChange={(event) => {
            setEmail(event.target.value)
            setFieldError('')
          }}
        />

        <SubmitButton type="submit" loading={submitting} loadingLabel="Sending link…">
          Send reset link
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
