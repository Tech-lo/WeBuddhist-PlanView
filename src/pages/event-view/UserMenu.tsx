import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/atom/popover'
import { useAuth } from '@/auth/AuthContext'
import { cn } from '@/lib/utils'

function initials(name: string | null | undefined): string {
  if (!name) return '?'
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

/**
 * The viewer's avatar, laid over the top right of the hero image. Tapping it
 * opens a small menu with who they are signed in as and the way to sign out.
 * Nothing renders until there is an identity (signed in or guest).
 */
export default function UserMenu({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { user, hasIdentity, displayName, signOut } = useAuth()
  if (!hasIdentity || !displayName) return null

  return (
    <div className={cn('absolute right-3 top-3 z-10', className)}>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={displayName}
            className="flex size-9 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[#6b6560] text-xs font-semibold text-white shadow-md"
          >
            {user?.photoURL ? (
              <img src={user.photoURL} alt="" className="size-full object-cover" />
            ) : (
              initials(displayName)
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-56 gap-2">
          <div className="flex flex-col gap-0.5 px-1">
            <span className="truncate text-sm font-medium text-[#3D3D3A]">{displayName}</span>
            <span className="text-xs text-muted-foreground">
              {user
                ? t('identity.signedInAs', { name: displayName })
                : t('identity.guestAs', { name: displayName })}
            </span>
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            className="flex items-center gap-2 rounded-md px-1 py-1.5 text-sm text-[#3D3D3A] hover:bg-muted"
          >
            <LogOut className="size-4" />
            {t('identity.signOut')}
          </button>
        </PopoverContent>
      </Popover>
    </div>
  )
}
