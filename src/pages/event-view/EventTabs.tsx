import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Share2, Smartphone } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SHOW_GET_APP } from '@/lib/app-store'
import { AnjaliIcon } from './AnjaliIcon'
import { useWordedT } from './request-wording'

/** The panes a phone switches between under the pinned player. */
export type EventTab = 'paritta' | 'details' | 'app'

/** The design's maroon: the tab you are on, and the bar under it. */
const ACTIVE = '#87152b'

/** One size for every tab's icon. Lucide's icons drawn at 1.5 rather than
 * their usual 2, so they sit at the weight of the añjali glyph beside them. */
const ICON = 'size-5 shrink-0'
const ICON_STROKE = 1.5

/**
 * The tabs under the pinned live player: the requests (worded by the space's
 * tradition, "Paritta requests" or "Prayer requests", under the añjali the
 * app draws for them) and Share, plus the way into the app (a phone) when
 * that is switched on.
 *
 * Share is not a pane: it shares the page and stays put, so the tab you are
 * on keeps its mark. The event's details are opened from the bar under the
 * player instead (see LiveVideo).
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
  onShare,
  shared,
  className,
}: {
  tab: EventTab
  onTabChange: (tab: EventTab) => void
  /** Share the page. */
  onShare: () => void
  /** The link was just copied, so the tab says so for a moment. */
  shared: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const wordedT = useWordedT()

  const tabs: { id: EventTab | 'share'; label: string; icon: ReactNode }[] = [
    {
      id: 'paritta',
      label: wordedT('prayerRequests.title'),
      icon: <AnjaliIcon className={ICON} />,
    },
    {
      id: 'share',
      label: shared ? t('eventView.linkCopied') : t('eventView.share'),
      icon: shared ? (
        <Check className={ICON} strokeWidth={ICON_STROKE} aria-hidden="true" />
      ) : (
        <Share2 className={ICON} strokeWidth={ICON_STROKE} aria-hidden="true" />
      ),
    },
    ...(SHOW_GET_APP
      ? [
          {
            id: 'app' as const,
            label: t('eventView.tabs.inApp'),
            icon: <Smartphone className={ICON} strokeWidth={ICON_STROKE} aria-hidden="true" />,
          },
        ]
      : []),
  ]

  return (
    <div
      role="tablist"
      aria-label="Event"
      className={cn('flex shrink-0 border-b border-[#e8e2d9] bg-[#fefcfa]', className)}
    >
      {tabs.map(({ id, label, icon }) => {
        const on = id !== 'share' && id === tab
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => (id === 'share' ? onShare() : onTabChange(id))}
            style={on ? { color: ACTIVE } : undefined}
            className={cn(
              // A tall line box: Tibetan stacks vowels and subjoined letters
              // well above and below the line, and a tight one clips them.
              'relative flex min-w-0 flex-1 items-center justify-center gap-2 px-3 pb-3 pt-2.5 text-[15px] leading-[1.7] transition-colors',
              on ? 'font-semibold' : 'text-[#222222] hover:text-[#6b6560]',
            )}
          >
            {icon}
            {/* The label gives way, not the icon: a long one is cut short
                with an ellipsis and the icon stays whole. */}
            <span className="min-w-0 truncate">{label}</span>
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
