import { useState } from 'react'
import AuthLayout from '../components/AuthLayout.jsx'
import { Alert, Field, SubmitButton } from '../components/FormBits.jsx'
import { useAuth } from '../components/AuthProvider.jsx'
import { friendlyError, updatePassword } from '../services/auth.js'

/**
 * Where the recovery email lands.
 *
 * Opening the link signs the user in with a short-lived session, which is what
 * gives updateUser() the right to change the password. If there is no session
 * the link was already used or has expired, so the form is replaced by an
 * explanation rather than an input that cannot succeed.
 */
export default function ResetPassword({ hasSession, onResetComplete, onRequestNewLink }) {
  const { configured } = useAuth()
  const [values, setValues] = useState({ password: '', confirmPassword: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  function validate() {
    const next = {}
    if (!values.password) next.password = 'Choose a new password.'
    else if (values.password.length < 8) next.password = 'Use at least 8 characters.'

    if (!values.confirmPassword) next.confirmPassword = 'Repeat your new password.'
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
      await updatePassword(values.password)
      setDone(true)
    } catch (updateError) {
      setError(friendlyError(updateError))
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <AuthLayout
        eyebrow="Password updated"
        title="Your new password is set"
        description="You are signed in with the password you just chose."
        footer={
          <button
            type="button"
            onClick={onResetComplete}
            className="font-semibold text-violet-700 underline-offset-4 hover:underline"
          >
            Continue to ShelfConnect
          </button>
        }
      >
        <Alert tone="success">
          Your password has been changed. Use it the next time you sign in.
        </Alert>
      </AuthLayout>
    )
  }

  if (!hasSession) {
    return (
      <AuthLayout
        eyebrow="Link not valid"
        title="This reset link has expired"
        description="Recovery links can only be used once, and they expire after a short time."
        footer={
          <button
            type="button"
            onClick={onRequestNewLink}
            className="font-semibold text-violet-700 underline-offset-4 hover:underline"
          >
            Request a new link
          </button>
        }
      >
        <Alert tone="error">
          Open the most recent reset email, or request a fresh link to choose a
          new password.
        </Alert>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      eyebrow="Almost done"
      title="Choose a new password"
      description="Pick something you have not used on this account before."
      footer={
        <button
          type="button"
          onClick={onRequestNewLink}
          className="text-sm font-medium text-slate-500 underline-offset-4 hover:text-slate-700 hover:underline"
        >
          Need a new link instead?
        </button>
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
          id="reset-password"
          label="New password"
          type="password"
          name="new-password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={values.password}
          error={fieldErrors.password}
          onChange={(event) => update('password', event.target.value)}
        />

        <Field
          id="reset-confirm"
          label="Confirm new password"
          type="password"
          name="confirm-password"
          autoComplete="new-password"
          placeholder="Repeat your new password"
          value={values.confirmPassword}
          error={fieldErrors.confirmPassword}
          onChange={(event) => update('confirmPassword', event.target.value)}
        />

        <SubmitButton type="submit" loading={submitting} loadingLabel="Saving password…">
          Save new password
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
