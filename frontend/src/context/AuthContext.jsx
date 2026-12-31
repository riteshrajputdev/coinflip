import { createContext, useContext, useMemo, useState } from 'react'

const AuthContext = createContext(null)
const STORAGE_KEY = 'coinflip-app-session'
const LEGACY_PREVIEW_KEY = 'coinflip-preview-user'

function readSession() {
  const saved = window.sessionStorage.getItem(STORAGE_KEY)
  if (saved) {
    try {
      const session = JSON.parse(saved)
      if (session?.token && session.user?.id && !session.isPreview) return session
    } catch {
      // Invalid stored session is discarded below.
    }
  }

  window.sessionStorage.removeItem(STORAGE_KEY)
  window.sessionStorage.removeItem(LEGACY_PREVIEW_KEY)
  return null
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession)
  const [notice, setNotice] = useState('')
  const username = session?.user?.username || ''

  const value = useMemo(
    () => ({
      username,
      user: session?.user || null,
      token: session?.token || null,
      notice,
      setAuthenticated(user, token) {
        const authenticatedSession = { user, token }
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(authenticatedSession))
        window.sessionStorage.removeItem(LEGACY_PREVIEW_KEY)
        setSession(authenticatedSession)
      },
      updateBalance(balance) {
        setSession((current) => {
          if (!current?.user) return current
          const updated = { ...current, user: { ...current.user, balance } }
          window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
          return updated
        })
      },
      signOut() {
        window.sessionStorage.removeItem(STORAGE_KEY)
        window.sessionStorage.removeItem(LEGACY_PREVIEW_KEY)
        setSession(null)
      },
      notify(message) {
        setNotice(message)
        window.setTimeout(() => setNotice(''), 3200)
      },
    }),
    [username, session, notice],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return context
}
