import { useTranslation } from 'react-i18next'
import { Download, HandHeart, Info, Newspaper } from 'lucide-react'
import { cn } from '@/lib/utils'
import { APP_OPEN_URL } from '@/lib/app-store'
import { useWordedT } from './request-wording'

export type EventTab = 'requests' | 'about' | 'posts'

/**
 * The mobile tab bar: the event's requests, what it is about, and the space's
 * posts are each a pane on a narrow screen, switched from a bar fixed to the
 * bottom of the viewport. Requests lead, being what someone who came to join
 * in is here to do. Posts appear only when the space has some (`showPosts`).
 * The last slot is not a pane but a way out to the app:
 * `webuddhist.com/open` opens it when it is installed and picks the store
 * otherwise.
 *
 * Styled after the WeBuddhist web app's own phone tab bar (`AppBottomNav` in
 * WeBuddhist), so an embedded event page reads as part of the same product.
 * Its palette, by the names that app gives them: Ink `#222222` for the pane
 * you are on, Faded Grey `#6b6560` for the other, a Rice Paper border
 * `#f0e4d2` over a near-opaque ground. No accent colour of its own — the
 * active tab reads by weight and darkness, not hue. The hexes are written
 * out because Tailwind only emits classes it can see in the source.
 *
 * It sits in the shell's own flow, not `position: fixed`: embedded in an
 * iframe, fixed anchors to the iframe's box, so a bar fixed to the bottom of
 * a content-height page lands below the fold of the host page. `EventView`
 * bounds the shell and keeps this as its last row instead.
 *
 * Hidden from `lg` up, where all the panes are on screen and need no bar.
 */
function EventBottomNav({
  tab,
  onTabChange,
  showPosts = false,
}: {
  tab: EventTab
  onTabChange: (tab: EventTab) => void
  showPosts?: boolean
}) {
  const { t } = useTranslation()
  const wordedT = useWordedT()

  const itemClass = (active: boolean) =>
    cn(
      'flex h-full flex-1 flex-col items-center justify-center px-1 transition-colors',
      active ? 'text-[#222222]' : 'text-[#6b6560] hover:text-[#222222]',
    )

  // A tall line box: truncate clips to it, and Tibetan stacks vowels and
  // subjoined letters well above and below the line, so a tight one cuts
  // them off.
  const labelClass = (active: boolean) =>
    cn(
      'w-full truncate text-center text-[11px] leading-[2]',
      active && 'font-semibold',
    )

  return (
    <nav
      aria-label="Event"
      className={cn(
        'z-40 flex h-16 shrink-0 items-stretch',
        'border-t border-[#f0e4d2] bg-white/95 backdrop-blur',
        'shadow-[0_-4px_16px_rgba(16,37,68,0.06)] pb-[env(safe-area-inset-bottom)]',
        'lg:hidden',
      )}
    >
      <button
        type="button"
        onClick={() => onTabChange('requests')}
        aria-current={tab === 'requests' ? 'page' : undefined}
        className={itemClass(tab === 'requests')}
      >
        <HandHeart className="size-[22px]" />
        <span className={labelClass(tab === 'requests')}>
          {wordedT('eventView.tabs.requests')}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onTabChange('about')}
        aria-current={tab === 'about' ? 'page' : undefined}
        className={itemClass(tab === 'about')}
      >
        <Info className="size-[22px]" />
        <span className={labelClass(tab === 'about')}>
          {t('eventView.tabs.about')}
        </span>
      </button>

      {showPosts && (
        <button
          type="button"
          onClick={() => onTabChange('posts')}
          aria-current={tab === 'posts' ? 'page' : undefined}
          className={itemClass(tab === 'posts')}
        >
          <Newspaper className="size-[22px]" />
          <span className={labelClass(tab === 'posts')}>
            {t('eventView.tabs.posts')}
          </span>
        </button>
      )}

      <a
        href={APP_OPEN_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={itemClass(false)}
      >
        <Download className="size-[22px]" />
        <span className={labelClass(false)}>{t('eventView.tabs.getApp')}</span>
      </a>
    </nav>
  )
}

export default EventBottomNav
