import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { UserRound } from 'lucide-react'
import { Button } from '@/components/ui/atom/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/atom/dialog'
import { useAuth } from '@/auth/AuthContext'
import { GUEST_NAME_MAX_LENGTH } from '@/auth/identity'

/**
 * Asked before a first post or prayer: sign in with Google, or continue as a
 * guest under a display name. `onDone` runs once the viewer has an identity.
 */
export function IdentityDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone?: () => void
}) {
  const { t } = useTranslation()
  const { signIn, continueAsGuest } = useAuth()
  const [name, setName] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState<string>()

  const finish = () => {
    setError(undefined)
    // Before closing: closing without a choice drops the pending action.
    onDone?.()
    onOpenChange(false)
  }

  const handleSignIn = async () => {
    setSigningIn(true)
    setError(undefined)
    try {
      await signIn()
      finish()
    } catch (e) {
      const code = (e as { code?: string })?.code
      // Closing the popup is a choice, not an error.
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setError(t('identity.signInError'))
      }
    } finally {
      setSigningIn(false)
    }
  }

  const handleGuest = (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    continueAsGuest(name)
    finish()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('identity.title')}</DialogTitle>
          <DialogDescription>{t('identity.description')}</DialogDescription>
        </DialogHeader>

        <Button onClick={handleSignIn} disabled={signingIn}>
          {signingIn ? t('common.loading') : t('identity.signInGoogle')}
        </Button>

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
            className="h-9 rounded-md border border-[#ECECEC] px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button type="submit" variant="outline" disabled={!name.trim()}>
            <UserRound className="h-4 w-4" />
            {t('identity.continueAsGuest')}
          </Button>
          <p className="text-xs text-muted-foreground">{t('identity.guestHint')}</p>
        </form>

        {error && <p className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  )
}

export default IdentityDialog
