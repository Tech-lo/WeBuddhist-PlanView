import { useTranslation } from 'react-i18next'
import { Smartphone } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWordedT } from './request-wording'

export type EventTab = 'paritta' | 'live' | 'app'

/**
 * Añjali — palms together. Lucide has no such icon, and this bar asks for the
 * gesture the requests are made with, so it is drawn here: two mirrored palms
 * meeting on the centre line, fingertips up.
 */
function AnjaliIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 3.5c-1.6 2-2.7 4-3.3 6.1-.5 1.8-.6 3.3-.4 4.7.1.9.4 1.7.8 2.4l2.9 3.8" />
      <path d="M12 3.5c1.6 2 2.7 4 3.3 6.1.5 1.8.6 3.3.4 4.7-.1.9-.4 1.7-.8 2.4l-2.9 3.8" />
      <path d="M8.1 14.3 6 16.4c-.5.5-.6 1.3-.2 1.9l1.8 2.4M15.9 14.3l2.1 2.1c.5.5.6 1.3.2 1.9l-1.8 2.4" />
    </svg>
  )
}

/**
 * The bar along the foot of the page: the requests, the stream, and the way
 * into the app. The stream sits in the middle on a raised disc carrying the
 * space's own mark, the way a live room is the thing you come back to.
 *
 * Taken from the ceremony design: a dark warm ground (`#362a26`), labels in a
 * muted tan, the tab you are on in white under a pale indicator along the top
 * edge. It sits in the shell's own flow, not `position: fixed` — embedded in
 * an iframe, fixed anchors to the frame rather than the screen (`EventView`
 * bounds the shell and keeps this as its last row).
 *
 * Hidden from `lg` up, where every pane is on screen at once.
 */
/** The pale bar along the top edge of the tab you are on. */
function Indicator({ on }: { on: boolean }) {
  if (!on) return null
  return (
    <span
      aria-hidden="true"
      className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-[#ffe5d6]"
    />
  )
}

function EventBottomNav({
  tab,
  onTabChange,
  avatarUrl,
  spaceName,
}: {
  tab: EventTab
  onTabChange: (tab: EventTab) => void
  avatarUrl?: string | null
  spaceName?: string | null
}) {
  const { t } = useTranslation()
  const wordedT = useWordedT()

  const itemClass = (active: boolean) =>
    cn(
      'relative flex h-full flex-1 flex-col items-center justify-end gap-1 px-1 pb-2 pt-3',
      'transition-colors',
      active ? 'text-white' : 'text-[#b4a9a2] hover:text-white',
    )

  const labelClass = (active: boolean) =>
    cn(
      // A tall line box: Tibetan stacks vowels and subjoined letters well
      // above and below the line, and a tight one clips them.
      'w-full truncate text-center text-[11px] leading-[1.9]',
      active && 'font-semibold',
    )

  return (
    <nav
      aria-label="Event"
      className="z-40 flex h-16 shrink-0 items-stretch bg-[#362a26] pb-[env(safe-area-inset-bottom)]"
    >
      <button
        type="button"
        onClick={() => onTabChange('paritta')}
        aria-current={tab === 'paritta' ? 'page' : undefined}
        className={itemClass(tab === 'paritta')}
      >
        <Indicator on={tab === 'paritta'} />
        <AnjaliIcon className="size-[22px]" />
        <span className={labelClass(tab === 'paritta')}>
          {wordedT('eventView.tabs.requests')}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onTabChange('live')}
        aria-current={tab === 'live' ? 'page' : undefined}
        className={itemClass(tab === 'live')}
      >
        <Indicator on={tab === 'live'} />
        {/* Raised clear of the bar, with a collar in the bar's own colour so
            it reads as cut out of it rather than laid on top. */}
        <span className="absolute -top-5 left-1/2 flex size-14 -translate-x-1/2 items-center justify-center overflow-hidden rounded-full bg-[#f34645] ring-[5px] ring-[#362a26]">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={spaceName ?? ''}
              className="size-full object-cover"
            />
          ) : (
            <span className="size-5 rounded-full bg-white/90" aria-hidden="true" />
          )}
        </span>
        <span className={labelClass(tab === 'live')}>
          {t('eventView.tabs.live')}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onTabChange('app')}
        aria-current={tab === 'app' ? 'page' : undefined}
        className={itemClass(tab === 'app')}
      >
        <Indicator on={tab === 'app'} />
        <Smartphone className="size-[22px]" />
        <span className={labelClass(tab === 'app')}>
          {t('eventView.tabs.inApp')}
        </span>
      </button>
    </nav>
  )
}

export default EventBottomNav
