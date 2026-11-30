import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  onAuthStateChanged,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import type { ConfirmationResult, User } from 'firebase/auth'
import { isAxiosError } from 'axios'
import api from '@/lib/api'
import { auth } from '@/firebase'
import {
  GUEST_NAME_MAX_LENGTH,
  NameRequiredError,
  loadGuestIdentity,
  saveGuestName,
  getOrCreateGuestKey,
} from './identity'
import type { GuestIdentity } from './identity'

interface AuthContextValue {
  /** The Firebase user, once signed in and known to the backend. */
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
  /** Texts a code to `phoneNumber` (E.164, e.g. +919876543210). The
   * invisible reCAPTCHA renders into the element with id `recaptchaContainerId`. */
  sendPhoneCode: (phoneNumber: string, recaptchaContainerId: string) => Promise<ConfirmationResult>
  /** Checks the code; throws NameRequiredError for a new phone account. */
  confirmPhoneCode: (confirmation: ConfirmationResult, code: string) => Promise<void>
  /** Finishes a new phone account with the viewer's name. */
  completePhoneProfile: (firstName: string, lastName: string) => Promise<void>
  /** Drops a Firebase sign-in that never finished (e.g. the name step was closed). */
  cancelPendingSignIn: () => Promise<void>
  continueAsGuest: (name: string) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * Swap the fresh Firebase ID token at the backend once, which creates the
 * WeBuddhist account on a first sign-in. After that the Firebase ID token is
 * accepted as a bearer on its own (see lib/api). A new phone account needs a
 * first and last name, refused with 422 until they are given.
 */
async function exchangeWithBackend(user: User, firstName?: string, lastName?: string) {
  const firebaseToken = await user.getIdToken()
  try {
    await api.post('/api/v1/auth/firebase/exchange', {
      firebase_token: firebaseToken,
      ...(firstName ? { first_name: firstName } : {}),
      ...(lastName ? { last_name: lastName } : {}),
    })
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 422 && !firstName) {
      throw new NameRequiredError()
    }
    throw error
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [guest, setGuest] = useState<GuestIdentity | null>(() => loadGuestIdentity())
  const [ready, setReady] = useState(false)
  // Signed in to Firebase but not yet known to the backend (a new phone
  // account waiting for its name). Not exposed as `user` until it is.
  const [pendingUser, setPendingUser] = useState<User | null>(null)
  const [recaptcha, setRecaptcha] = useState<RecaptchaVerifier | null>(null)

  // While a sign-in runs, Firebase reports the new user before the backend
  // knows it; finishSignIn decides what `user` becomes, not the listener.
  const signingIn = useRef(false)

  useEffect(
    () =>
      onAuthStateChanged(auth, (next) => {
        // A restored sign-in finished its exchange the first time round.
        if (!signingIn.current) setUser(next)
        setReady(true)
      }),
    [],
  )

  const finishSignIn = useCallback(async (next: User, firstName?: string, lastName?: string) => {
    signingIn.current = true
    try {
      await exchangeWithBackend(next, firstName, lastName)
    } catch (error) {
      if (error instanceof NameRequiredError) {
        setPendingUser(next)
        // Hidden from `user` until the profile exists, or every post 401s.
        setUser(null)
        throw error
      }
      // The backend would refuse this token: do not keep a half sign-in.
      await firebaseSignOut(auth)
      setUser(null)
      throw error
    } finally {
      signingIn.current = false
    }
    setPendingUser(null)
    setUser(next)
  }, [])

  const signIn = useCallback(async () => {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    signingIn.current = true
    try {
      const result = await signInWithPopup(auth, provider)
      await finishSignIn(result.user)
    } finally {
      signingIn.current = false
    }
  }, [finishSignIn])

  const sendPhoneCode = useCallback(
    async (phoneNumber: string, recaptchaContainerId: string) => {
      // One verifier per attempt: a used or failed one cannot be reused.
      recaptcha?.clear()
      const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, { size: 'invisible' })
      setRecaptcha(verifier)
      try {
        return await signInWithPhoneNumber(auth, phoneNumber, verifier)
      } catch (error) {
        verifier.clear()
        setRecaptcha(null)
        throw error
      }
    },
    [recaptcha],
  )

  const confirmPhoneCode = useCallback(
    async (confirmation: ConfirmationResult, code: string) => {
      signingIn.current = true
      try {
        const result = await confirmation.confirm(code)
        recaptcha?.clear()
        setRecaptcha(null)
        await finishSignIn(result.user)
      } finally {
        signingIn.current = false
      }
    },
    [finishSignIn, recaptcha],
  )

  const completePhoneProfile = useCallback(
    async (firstName: string, lastName: string) => {
      const next = pendingUser ?? auth.currentUser
      if (!next) throw new Error('No phone sign-in to complete')
      await finishSignIn(next, firstName.trim(), lastName.trim())
    },
    [finishSignIn, pendingUser],
  )

  const cancelPendingSignIn = useCallback(async () => {
    if (!pendingUser) return
    setPendingUser(null)
    await firebaseSignOut(auth)
    setUser(null)
  }, [pendingUser])

  const continueAsGuest = useCallback((name: string) => {
    const trimmed = name.trim().slice(0, GUEST_NAME_MAX_LENGTH)
    if (!trimmed) return
    saveGuestName(trimmed)
    setGuest({ key: getOrCreateGuestKey(), name: trimmed })
  }, [])

  const signOut = useCallback(async () => {
    if (auth.currentUser) await firebaseSignOut(auth)
    setUser(null)
    setPendingUser(null)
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
      sendPhoneCode,
      confirmPhoneCode,
      completePhoneProfile,
      cancelPendingSignIn,
      continueAsGuest,
      signOut,
    }
  }, [
    user,
    guest,
    ready,
    signIn,
    sendPhoneCode,
    confirmPhoneCode,
    completePhoneProfile,
    cancelPendingSignIn,
    continueAsGuest,
    signOut,
  ])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
