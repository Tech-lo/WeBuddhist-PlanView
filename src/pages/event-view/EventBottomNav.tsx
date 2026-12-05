import { useTranslation } from 'react-i18next'
import { Radio, Smartphone } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SHOW_GET_APP } from '@/lib/app-store'
import { useWordedT } from './request-wording'

export type EventTab = 'paritta' | 'live' | 'app'

/**
 * Añjali — palms together, the gesture the requests are made with.
 *
 * The same drawing the mobile app shows (Phosphor Icons' `hands-praying`,
 * regular weight, MIT): the app uses the Phosphor font, which the web has no
 * dependency on, so the glyph is inlined here and the two stay in step.
 *
 * Phosphor's outline weight is a filled shape, not a stroke, so this takes
 * `currentColor` as its fill and carries no stroke of its own.
 */
export function AnjaliIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden="true"
      className={className}
    >
      <path d="M21.25 16.83 18.12 13.7 14.97 3.34Q14.8 2.75 14.31 2.38Q13.81 2.0 13.19 2.0Q12.84 2.0 12.54 2.12Q12.24 2.24 12.0 2.43Q11.76 2.24 11.46 2.12Q11.16 2.0 10.81 2.0Q10.19 2.0 9.69 2.38Q9.2 2.75 9.03 3.31V3.34L5.88 13.7L2.75 16.83Q2.56 17.02 2.45 17.27Q2.34 17.52 2.34 17.8Q2.34 18.08 2.45 18.34Q2.56 18.59 2.75 18.77L5.56 21.59Q5.75 21.78 6.0 21.89Q6.25 22.0 6.55 22.0Q6.83 22.0 7.08 21.89Q7.32 21.78 7.52 21.59L11.68 17.43Q11.76 17.34 11.84 17.26Q11.91 17.17 12.0 17.06Q12.09 17.17 12.16 17.26Q12.24 17.34 12.32 17.43L16.48 21.59Q16.68 21.78 16.92 21.89Q17.17 22.0 17.45 22.0Q17.75 22.0 18.0 21.89Q18.25 21.78 18.44 21.59L21.25 18.79Q21.44 18.59 21.55 18.35Q21.66 18.1 21.66 17.8Q21.66 17.52 21.55 17.27Q21.44 17.02 21.25 16.83ZM6.55 20.62 3.72 17.8 4.82 16.72 7.65 19.52ZM11.31 15.0Q11.31 15.0 11.31 15.0Q11.31 15.0 11.31 15.0Q11.31 15.43 11.15 15.8Q10.99 16.18 10.71 16.46L8.62 18.55L5.79 15.73L6.98 14.56Q7.02 14.5 7.06 14.42Q7.11 14.35 7.15 14.28V14.26L10.34 3.72Q10.38 3.57 10.51 3.47Q10.64 3.36 10.81 3.36Q11.01 3.36 11.16 3.51Q11.31 3.66 11.31 3.88Q11.31 3.88 11.31 3.88Q11.31 3.88 11.31 3.88ZM13.29 16.46Q13.01 16.18 12.85 15.8Q12.69 15.43 12.69 15.0Q12.69 15.0 12.69 15.0Q12.69 15.0 12.69 15.0V3.88Q12.69 3.66 12.84 3.52Q12.99 3.38 13.19 3.38Q13.36 3.38 13.49 3.48Q13.62 3.57 13.66 3.72L16.85 14.26Q16.87 14.35 16.92 14.42Q16.98 14.5 17.02 14.56L18.27 15.79L15.41 18.55ZM17.45 20.62 16.38 19.54 19.26 16.78 20.28 17.8Z" />
    </svg>
  )
}

/** The bar along the top edge of the tab you are on. */
function Indicator({ on }: { on: boolean }) {
  if (!on) return null
  return (
    <span
      aria-hidden="true"
      className="absolute inset-x-4 top-0 h-[3px] rounded-b-full bg-[#f34645] os-dark:bg-[#ff8a87]"
    />
  )
}

/**
 * The bar along the foot of the page: the requests, the stream, and the way
 * into the app, in that order. The stream is still the tab the page opens
 * on, even though its button is no longer first.
 *
 * Taken from the ceremony design, and following the device's own light or
 * dark setting (`os-dark:`, keyed to `prefers-color-scheme`; the app's `dark`
 * class variant is never set on this page). In the dark it is the design's
 * warm near-black `#362a26` with tan labels, the tab you are on in white
 * under a pale `#ffe5d6` indicator. In the light that ground reads as a slab
 * laid across the page, so it becomes WeBuddhist's own navbar tint `#fffaf2`
 * over a Rice Paper border, with Ink for the tab you are on and Faded Grey
 * for the rest.
 *
 * It sits in the shell's own flow, not `position: fixed` — embedded in an
 * iframe, fixed anchors to the frame rather than the screen (`EventView`
 * bounds the shell and keeps this as its last row).
 *
 * Hidden from `lg` up, where every pane is on screen at once.
 */
function EventBottomNav({
  tab,
  onTabChange,
  live = false,
}: {
  tab: EventTab
  onTabChange: (tab: EventTab) => void
  /** The event has a stream: the Live tab blinks red so it reads as on air. */
  live?: boolean
}) {
  const { t } = useTranslation()
  const wordedT = useWordedT()

  const itemClass = (active: boolean) =>
    cn(
      'relative flex h-full flex-1 flex-col items-center justify-end gap-1 px-1 pb-2 pt-3',
      'transition-colors',
      active
        ? 'text-[#f34645] os-dark:text-[#ff8a87]'
        : 'text-[#8a847e] hover:text-[#222222] os-dark:text-[#b4a9a2] os-dark:hover:text-white',
    )

  const labelClass = (active: boolean) =>
    cn(
      // A tall line box: Tibetan stacks vowels and subjoined letters well
      // above and below the line, and a tight one clips them.
      'w-full truncate text-center text-[11px] leading-[1.9]',
      active && 'font-bold',
    )

  /** The tab's icon sits in a tinted pill when it is the one you are on. */
  const pillClass = (active: boolean) =>
    cn(
      'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
      active ? 'bg-[#f34645]/12 os-dark:bg-[#ff8a87]/20' : 'bg-transparent',
    )

  return (
    <nav
      aria-label="Event"
      className={cn(
        // Phones only. From `lg` up the requests, the stream and the way
        // into the app are all on screen at once, so a bar for switching
        // between them switches nothing.
        'lg:hidden',
        'z-40 flex h-16 shrink-0 items-stretch pb-[env(safe-area-inset-bottom)]',
        'border-t border-[#f0e4d2] bg-[#fffaf2]',
        'os-dark:border-transparent os-dark:bg-[#362a26]',
      )}
    >
      <button
        type="button"
        onClick={() => onTabChange('paritta')}
        aria-current={tab === 'paritta' ? 'page' : undefined}
        className={itemClass(tab === 'paritta')}
      >
        <Indicator on={tab === 'paritta'} />
        <span className={pillClass(tab === 'paritta')}>
          <AnjaliIcon className="size-[22px]" />
        </span>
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
        <span className={pillClass(tab === 'live')}>
          <Radio className="size-[22px]" aria-hidden="true" />
        </span>
        <span className={cn(labelClass(tab === 'live'), 'flex items-center justify-center gap-1.5')}>
          {live && (
            <span className="relative flex size-2 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#f34645] opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-[#f34645]" />
            </span>
          )}
          <span className="truncate">{t('eventView.tabs.live')}</span>
        </span>
      </button>

      {SHOW_GET_APP && (
        <button
          type="button"
          onClick={() => onTabChange('app')}
          aria-current={tab === 'app' ? 'page' : undefined}
          className={itemClass(tab === 'app')}
        >
          <Indicator on={tab === 'app'} />
          <span className={pillClass(tab === 'app')}>
            <Smartphone className="size-[22px]" />
          </span>
          <span className={labelClass(tab === 'app')}>
            {t('eventView.tabs.inApp')}
          </span>
        </button>
      )}
    </nav>
  )
}

export default EventBottomNav
