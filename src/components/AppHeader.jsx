import { useState } from 'react'
import Logo from './Logo.jsx'
import { useAuth } from './AuthProvider.jsx'
import { signOut } from '../services/auth.js'

/**
 * Header for signed-in screens: wordmark, who is signed in, and Logout.
 * Logout is a real Supabase sign-out - there is no local-only pretend version.
 */
export default function AppHeader({ subtitle }) {
  const { user, profile } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')

  const displayName = profile?.full_name || user?.email || 'Signed in'
  const initial = displayName.trim().charAt(0).toUpperCase()

  async function handleSignOut() {
    setSigningOut(true)
    setError('')
    try {
      await signOut()
      // No navigation needed: the session change sends App back to the landing page.
    } catch (signOutError) {
      setError(signOutError.message || 'Could not sign out. Please try again.')
      setSigningOut(false)
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-3">
          <Logo href={null} size="sm" />
          {subtitle && (
            <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:inline">
              {subtitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2.5 sm:flex">
            <span className="grid size-8 place-items-center rounded-full bg-linear-to-br from-blue-600 to-violet-600 text-xs font-bold text-white">
              {initial}
            </span>
            <div className="leading-tight">
              <p className="max-w-[12rem] truncate text-sm font-semibold text-slate-900">
                {displayName}
              </p>
              {profile?.role && (
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {profile.role}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingOut ? 'Signing out…' : 'Logout'}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="border-t border-red-100 bg-red-50 px-5 py-2 text-xs font-medium text-red-700 sm:px-8">
          {error}
        </p>
      )}
    </header>
  )
}
