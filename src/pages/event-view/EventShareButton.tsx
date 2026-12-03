import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Share2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { pageShareUrl } from '@/lib/share-url'
import { track } from '@/lib/track'

/**
 * A floating share control, bottom right.
 *
 * It shares the page the viewer is actually on — the embedding site when this
 * view is in an iframe (see `pageShareUrl`). Where the system share sheet
 * exists it opens that; everywhere else the link goes to the clipboard and
 * the icon confirms it.
 *
 * On narrow screens it sits above the bottom tab bar instead of on top of it.
 * Palette as the WeBuddhist web app has it: Ink on white, a Rice Paper border
 * and the same tint on hover — no accent colour, the confirmation included.
 *
 * Positioned against the shell (`absolute`), not the frame (`fixed`): in an
 * oversized embed the shell follows the part of the frame on screen, and a
 * frame-fixed button would be left behind at the bottom of the frame, out of
 * sight. The shell is `position: fixed`, so it is the containing block.
 */
function EventShareButton({ eventId, title }: { eventId?: string; title?: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  const share = async () => {
    const url = pageShareUrl()
    try {
      if (navigator.share) {
        await navigator.share(title ? { url, title } : { url })
        track('event_share', { event_id: eventId, method: 'share_sheet' })
        return
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
        track('event_share', { event_id: eventId, method: 'copy_link' })
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } catch (e) {
      // The viewer dismissing the share sheet is not a failure.
      if ((e as Error).name === 'AbortError') return
      // A share sheet that refused (permission, unsupported target): fall
      // back to the clipboard so the tap still does something.
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url)
          track('event_share', { event_id: eventId, method: 'copy_link' })
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }
      } catch {
        /* nothing left to try */
      }
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label={t('eventView.share')}
      title={copied ? t('eventView.linkCopied') : t('eventView.share')}
      className={cn(
        'absolute right-4 bottom-20 z-50 flex h-12 w-12 items-center justify-center',
        'rounded-full border border-[#f0e4d2] bg-white text-[#222222]',
        'shadow-[0_4px_16px_rgba(16,37,68,0.12)]',
        'transition-colors hover:bg-[#fff4e3] active:translate-y-px',
        'lg:bottom-6',
      )}
    >
      {copied ? <Check className="h-5 w-5" /> : <Share2 className="h-5 w-5" />}
      <span className="sr-only" aria-live="polite">
        {copied ? t('eventView.linkCopied') : ''}
      </span>
    </button>
  )
}

export default EventShareButton
