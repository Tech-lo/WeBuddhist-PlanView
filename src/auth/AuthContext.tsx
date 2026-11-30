import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { auth } from '@/firebase'
import {
  GUEST_NAME_MAX_LENGTH,
  loadGuestIdentity,
  saveGuestName,
  getOrCreateGuestKey,
} from './identity'
import type { GuestIdentity } from './identity'

interface AuthContextValue {
  /** The Firebase user, once signed in. */
  user: User | null
  /** Guest identity when the viewer chose guest mode (and is not signed in). */
  guest: GuestIdentity | null
  /** False until Firebase has restored (or not) a previous sign-in. */
  ready: boolean
  /** Signed in or a guest: allowed to post and pray. */
  hasIdentity: boolean
  /** Name shown for the current viewer. */
  displayName: string | null
  signIn: () => Promise<void>
  continueAsGuest: (name: string) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(auth.currentUser)
  const [guest, setGuest] = useState<GuestIdentity | null>(() => loadGuestIdentity())
  const [ready, setReady] = useState(false)

  useEffect(
    () =>
      onAuthStateChanged(auth, (next) => {
        setUser(next)
        setReady(true)
      }),
    [],
  )

  const signIn = useCallback(async () => {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    const result = await signInWithPopup(auth, provider)
    setUser(result.user)
  }, [])

  const continueAsGuest = useCallback((name: string) => {
    const trimmed = name.trim().slice(0, GUEST_NAME_MAX_LENGTH)
    if (!trimmed) return
    saveGuestName(trimmed)
    setGuest({ key: getOrCreateGuestKey(), name: trimmed })
  }, [])

  const signOut = useCallback(async () => {
    if (auth.currentUser) await firebaseSignOut(auth)
    setUser(null)
    // Signing out also leaves guest mode. The key stays, so the same browser
    // keeps its prayer counts if it comes back as a guest.
    saveGuestName(null)
    setGuest(null)
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    const activeGuest = user ? null : guest
    return {
      user,
      guest: activeGuest,
      ready,
      hasIdentity: !!user || !!activeGuest,
      displayName: user
        ? user.displayName || user.email || user.phoneNumber
        : activeGuest?.name ?? null,
      signIn,
      continueAsGuest,
      signOut,
    }
  }, [user, guest, ready, signIn, continueAsGuest, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
