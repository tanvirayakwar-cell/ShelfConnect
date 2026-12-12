import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../services/supabaseClient.js'
import { ensureProfile, friendlyError, isAuthConfigured } from '../services/auth.js'

/**
 * Holds the Supabase session and the matching row from `profiles`.
 *
 * `loading` stays true until both the session and its profile have been
 * resolved, so screens never flash the wrong destination while a shopkeeper's
 * role is still being fetched.
 */

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // True while a password-recovery link is in play.
  const [recovering, setRecovering] = useState(false)
  const sync = useCallback(async (nextSession) => {
    setSession(nextSession ?? null)

    if (!nextSession?.user) {
      setProfile(null)
      setError('')
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const row = await ensureProfile(nextSession.user)
      setProfile(row)
      setError('')
    } catch (profileError) {
      setProfile(null)
      setError(friendlyError(profileError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let active = true

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) {
        setError(friendlyError(sessionError))
        setLoading(false)
        return
      }
      void sync(data.session)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      // A recovery link signs the user in just long enough to choose a new
      // password, so flag it and let the app show that form.
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      // Deferred: awaiting Supabase calls inside this callback can deadlock the
      // client, because it is still holding its internal auth lock here.
      setTimeout(() => {
        if (active) void sync(nextSession)
      }, 0)
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [sync])

  const value = useMemo(() => {
    const user = session?.user ?? null
    const role = profile?.role ?? user?.user_metadata?.role ?? null

    return {
      session,
      user,
      profile,
      role,
      loading,
      error,
      recovering,
      configured: isAuthConfigured(),
      refreshProfile: () => sync(session),
      clearRecovery: () => setRecovering(false),
    }
  }, [session, profile, loading, error, recovering, sync])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
