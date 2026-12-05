import { useState } from 'react'
import { useParams } from 'react-router-dom'
import type { ConfirmationResult } from 'firebase/auth'
import { ArrowLeft, Phone, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/atom/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/atom/dialog'
import { useAuth } from '@/auth/AuthContext'
import { GUEST_NAME_MAX_LENGTH, NameRequiredError } from '@/auth/identity'
import { useWordedT } from './request-wording'
import { track } from '@/lib/track'

type Step = 'choose' | 'phone' | 'code' | 'name'

const RECAPTCHA_CONTAINER_ID = 'phone-sign-in-recaptcha'

const inputClassName =
  'h-9 rounded-md border border-[#ECECEC] px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring'

/** Digits with a leading +, as Firebase wants it (E.164). The number must
 * include its country code; the hint under the field says so. */
function toE164(raw: string): string {
  return `+${raw.replace(/\D/g, '')}`
}

function firebaseCode(error: unknown): string | undefined {
  return (error as { code?: string })?.code
}

/**
 * Asked before a first post or prayer: sign in with Google or a phone number,
 * or continue as a guest under a display name. `onDone` runs once the viewer
 * has an identity. With `allowGuest={false}` (liking, commenting) only a real
 * sign-in is offered, since the backend accepts those from accounts alone.
 */
export function IdentityDialog({
  open,
  onOpenChange,
  onDone,
  allowGuest = true,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone?: () => void
  allowGuest?: boolean
}) {
  const t = useWordedT()
  const {
    signIn,
    sendPhoneCode,
    confirmPhoneCode,
    completePhoneProfile,
    cancelPendingSignIn,
    continueAsGuest,
  } = useAuth()
  const [step, setStep] = useState<Step>('choose')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const reset = () => {
    setStep('choose')
    setCode('')
    setConfirmation(null)
    setError(undefined)
    setBusy(false)
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      // Closed half-way (e.g. at the name step): no half sign-in stays behind.
      void cancelPendingSignIn()
      reset()
    }
    onOpenChange(next)
  }

  const { eventId } = useParams<{ eventId: string }>()

  /** `method` is how the viewer got their identity, for Analytics. */
  const finish = (method: 'google' | 'phone' | 'guest') => {
    track('sign_in', { wb_event_id: eventId, method })
    reset()
    // Before closing: closing without a choice drops the pending action.
    onDone?.()
    onOpenChange(false)
  }

  const run = async (action: () => Promise<void>, onError: (error: unknown) => string | null) => {
    setBusy(true)
    setError(undefined)
    try {
      await action()
    } catch (e) {
      const message = onError(e)
      if (message) setError(message)
    } finally {
      setBusy(false)
    }
  }

  const handleGoogle = () =>
    run(
      async () => {
        await signIn()
        finish('google')
      },
      (e) => {
        const c = firebaseCode(e)
        // Closing the popup is a choice, not an error.
        if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return null
        return t('identity.signInError')
      },
    )

  const handleSendCode = (event: React.FormEvent) => {
    event.preventDefault()
    void run(
      async () => {
        setConfirmation(await sendPhoneCode(toE164(phone), RECAPTCHA_CONTAINER_ID))
        setStep('code')
      },
      (e) => {
        const c = firebaseCode(e)
        if (c === 'auth/invalid-phone-number' || c === 'auth/missing-phone-number') {
          return t('identity.phone.invalidNumber')
        }
        if (c === 'auth/too-many-requests' || c === 'auth/quota-exceeded') {
          return t('identity.phone.tooMany')
        }
        return t('identity.phone.sendError')
      },
    )
  }

  const handleVerify = (event: React.FormEvent) => {
    event.preventDefault()
    if (!confirmation) return
    void run(
      async () => {
        try {
          await confirmPhoneCode(confirmation, code.trim())
          finish('phone')
        } catch (e) {
          if (e instanceof NameRequiredError) {
            setStep('name')
            return
          }
          throw e
        }
      },
      (e) => {
        const c = firebaseCode(e)
        if (c === 'auth/invalid-verification-code' || c === 'auth/missing-verification-code') {
          return t('identity.phone.wrongCode')
        }
        if (c === 'auth/code-expired') return t('identity.phone.codeExpired')
        return t('identity.signInError')
      },
    )
  }

  const handleName = (event: React.FormEvent) => {
    event.preventDefault()
    void run(
      async () => {
        await completePhoneProfile(firstName, lastName)
        finish('phone')
      },
      () => t('identity.signInError'),
    )
  }

  const handleGuest = (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    continueAsGuest(name)
    finish('guest')
  }

  const backButton = (to: Step) => (
    <button
      type="button"
      onClick={() => {
        setError(undefined)
        setStep(to)
      }}
      className="flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-[#3D3D3A]"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      {t('identity.back')}
    </button>
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {step !== 'choose'
              ? t('identity.phone.title')
              : allowGuest
                ? t('identity.title')
                : t('identity.signInRequiredTitle')}
          </DialogTitle>
          <DialogDescription>
            {step === 'choose' &&
              (allowGuest ? t('identity.description') : t('identity.signInRequiredDescription'))}
            {step === 'phone' && t('identity.phone.description')}
            {step === 'code' && t('identity.phone.codeSent', { phone: toE164(phone) })}
            {step === 'name' && t('identity.phone.nameDescription')}
          </DialogDescription>
        </DialogHeader>

        {step === 'choose' && (
          <>
            <div className="flex flex-col gap-2">
              <Button onClick={handleGoogle} disabled={busy}>
                {busy ? t('common.loading') : t('identity.signInGoogle')}
              </Button>
              <Button variant="outline" onClick={() => setStep('phone')} disabled={busy}>
                <Phone className="h-4 w-4" />
                {t('identity.signInPhone')}
              </Button>
            </div>

            {allowGuest && (
              <>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="h-px flex-1 bg-[#ECECEC]" />
                  {t('identity.or')}
                  <span className="h-px flex-1 bg-[#ECECEC]" />
                </div>

                <form onSubmit={handleGuest} className="flex flex-col gap-2">
                  <label htmlFor="guest-name" className="text-sm font-medium text-[#3D3D3A]">
                    {t('identity.guestNameLabel')}
                  </label>
                  <input
                    id="guest-name"
                    value={name}
                    maxLength={GUEST_NAME_MAX_LENGTH}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('identity.guestNamePlaceholder')}
                    className={inputClassName}
                  />
                  <Button type="submit" variant="outline" disabled={!name.trim()}>
                    <UserRound className="h-4 w-4" />
                    {t('identity.continueAsGuest')}
                  </Button>
                  <p className="text-xs text-muted-foreground">{t('identity.guestHint')}</p>
                </form>
              </>
            )}
          </>
        )}

        {step === 'phone' && (
          <form onSubmit={handleSendCode} className="flex flex-col gap-2">
            {backButton('choose')}
            <label htmlFor="phone-number" className="text-sm font-medium text-[#3D3D3A]">
              {t('identity.phone.numberLabel')}
            </label>
            <input
              id="phone-number"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className={inputClassName}
            />
            <p className="text-xs text-muted-foreground">{t('identity.phone.numberHint')}</p>
            <Button type="submit" disabled={busy || phone.replace(/\D/g, '').length < 6}>
              {busy ? t('common.loading') : t('identity.phone.sendCode')}
            </Button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={handleVerify} className="flex flex-col gap-2">
            {backButton('phone')}
            <label htmlFor="phone-code" className="text-sm font-medium text-[#3D3D3A]">
              {t('identity.phone.codeLabel')}
            </label>
            <input
              id="phone-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className={`${inputClassName} tracking-[0.3em]`}
            />
            <Button type="submit" disabled={busy || code.length !== 6}>
              {busy ? t('common.loading') : t('identity.phone.verify')}
            </Button>
          </form>
        )}

        {step === 'name' && (
          <form onSubmit={handleName} className="flex flex-col gap-2">
            <label htmlFor="first-name" className="text-sm font-medium text-[#3D3D3A]">
              {t('identity.phone.firstName')}
            </label>
            <input
              id="first-name"
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className={inputClassName}
            />
            <label htmlFor="last-name" className="text-sm font-medium text-[#3D3D3A]">
              {t('identity.phone.lastName')}
            </label>
            <input
              id="last-name"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className={inputClassName}
            />
            <Button type="submit" disabled={busy || !firstName.trim() || !lastName.trim()}>
              {busy ? t('common.loading') : t('identity.phone.finish')}
            </Button>
          </form>
        )}

        {/* Firebase's invisible reCAPTCHA renders here for phone sign-in. */}
        <div id={RECAPTCHA_CONTAINER_ID} />

        {error && <p className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  )
}

export default IdentityDialog
