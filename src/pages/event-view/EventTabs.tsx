import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { SHOW_GET_APP } from '@/lib/app-store'
import { useWordedT } from './request-wording'

/** The panes a phone switches between under the pinned player. */
export type EventTab = 'paritta' | 'details' | 'app'

/** The design's maroon: the tab you are on, and the bar under it. */
const ACTIVE = '#87152b'

/**
 * The tabs under the pinned live player: the requests (worded by the space's
 * tradition, "Paritta requests" or "Prayer requests") and the event's
 * details, plus the way into the app when that is switched on.
 *
 * The player stays where it is above them, so switching tabs never stops
 * the ceremony: only what is under the tabs changes.
 *
 * Phones only. From `lg` up every pane is on screen at once, so the shell
 * hides this.
 */
function EventTabs({
  tab,
  onTabChange,
  className,
}: {
  tab: EventTab
  onTabChange: (tab: EventTab) => void
  className?: string
}) {
  const { t } = useTranslation()
  const wordedT = useWordedT()

  const tabs: { id: EventTab; label: string }[] = [
    { id: 'paritta', label: wordedT('prayerRequests.title') },
    { id: 'details', label: t('eventView.tabs.details') },
    ...(SHOW_GET_APP ? [{ id: 'app' as const, label: t('eventView.tabs.inApp') }] : []),
  ]

  return (
    <div
      role="tablist"
      aria-label="Event"
      className={cn('flex shrink-0 border-b border-[#e8e2d9] bg-[#fefcfa]', className)}
    >
      {tabs.map(({ id, label }) => {
        const on = id === tab
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onTabChange(id)}
            style={on ? { color: ACTIVE } : undefined}
            className={cn(
              // A tall line box: Tibetan stacks vowels and subjoined letters
              // well above and below the line, and a tight one clips them.
              'relative min-w-0 flex-1 truncate px-3 pb-3 pt-2.5 text-center text-[15px] leading-[1.7] transition-colors',
              on ? 'font-semibold' : 'text-[#222222] hover:text-[#6b6560]',
            )}
          >
            {label}
            {on && (
              <span
                aria-hidden="true"
                style={{ backgroundColor: ACTIVE }}
                className="absolute inset-x-[10%] bottom-0 h-[3px] rounded-t-full"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

export default EventTabs
