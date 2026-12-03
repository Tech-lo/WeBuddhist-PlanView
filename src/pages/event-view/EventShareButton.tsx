import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Share2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { pageShareUrl } from '@/lib/share-url'
import { track } from '@/lib/track'

/**
 * Put `text` on the clipboard, by whichever route this document is allowed.
 *
 * The async Clipboard API is a policy-controlled feature whose default
 * allowlist is `self`, so in a cross-origin iframe it is refused unless the
 * host wrote `allow="clipboard-write"`. `execCommand('copy')` is deprecated
 * and worse in every other way, but it is gated on user activation rather
 * than on permissions policy, which makes it the one copy an embedded page
 * can do on its own. Tried second, so a host that does grant the policy gets
 * the modern path.
 */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Refused by policy, or not a secure context: fall through.
  }
  try {
    const field = document.createElement('textarea')
    field.value = text
    field.setAttribute('readonly', '')
    // Off-screen but focusable; `position: fixed` keeps the page from
    // scrolling to it.
    field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none'
    document.body.appendChild(field)

    // iOS Safari ignores `select()` on a readonly textarea and copies
    // nothing, so the selection is made over a contenteditable range
    // instead. Harmless everywhere else, which is why there is one path.
    field.contentEditable = 'true'
    field.readOnly = false
    const range = document.createRange()
    range.selectNodeContents(field)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    field.setSelectionRange(0, text.length)

    const copied = document.execCommand('copy')
    selection?.removeAllRanges()
    document.body.removeChild(field)
    return copied
  } catch {
    return false
  }
}

/**
 * A floating share control, bottom right.
 *
 * It shares the page the viewer is actually on — the embedding site when this
 * view is in an iframe (see `pageShareUrl`).
 *
 * Three routes, in order, because an embedded page may be allowed none of
 * them: the system share sheet (needs the host's `allow="web-share"`), the
 * clipboard (see `copyText`), and failing both, the link itself shown in a
 * field for the viewer to copy by hand. The last one is what makes the button
 * do something on a host that grants no permissions at all.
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
  /** The link, shown only when neither sharing nor copying was allowed. */
  const [manualUrl, setManualUrl] = useState<string | null>(null)
  const fieldRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  useEffect(() => {
    if (!manualUrl) return
    // Selected on sight, so a long press offers Copy straight away.
    fieldRef.current?.focus()
    fieldRef.current?.select()
  }, [manualUrl])

  const share = async () => {
    const url = pageShareUrl()
    setManualUrl(null)

    try {
      if (navigator.share) {
        await navigator.share(title ? { url, title } : { url })
        track('event_share', { event_id: eventId, method: 'share_sheet' })
        return
      }
<<<<<<< HEAD
=======
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
        track('event_share', { event_id: eventId, method: 'copy_link' })
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
>>>>>>> be56aab1e9ed0d50ade4b06b98930b88f4bf68b8
    } catch (e) {
      // Dismissing the sheet is not a failure; anything else falls through to
      // the clipboard.
      if ((e as Error).name === 'AbortError') return
<<<<<<< HEAD
=======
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
>>>>>>> be56aab1e9ed0d50ade4b06b98930b88f4bf68b8
    }

    if (await copyText(url)) {
      setCopied(true)
      return
    }
    setManualUrl(url)
  }

  return (
    <div className="absolute right-4 bottom-20 z-50 flex flex-col items-end gap-2 lg:bottom-6">
      {manualUrl && (
        <div className="flex w-[min(20rem,calc(100vw-2rem))] items-center gap-2 rounded-xl border border-[#f0e4d2] bg-white p-2 shadow-[0_4px_16px_rgba(16,37,68,0.12)]">
          <input
            ref={fieldRef}
            readOnly
            value={manualUrl}
            aria-label={t('eventView.copyLinkHint')}
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 rounded-lg bg-[#fbfbfb] px-2 py-1.5 text-xs text-[#222222] outline-none"
          />
          <button
            type="button"
            onClick={() => setManualUrl(null)}
            aria-label={t('common.close')}
            className="shrink-0 rounded-lg p-1 text-[#6b6560] hover:bg-[#fff4e3] hover:text-[#222222]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={share}
        aria-label={t('eventView.share')}
        title={copied ? t('eventView.linkCopied') : t('eventView.share')}
        className={cn(
          'flex h-12 w-12 items-center justify-center',
          'rounded-full border border-[#f0e4d2] bg-white text-[#222222]',
          'shadow-[0_4px_16px_rgba(16,37,68,0.12)]',
          'transition-colors hover:bg-[#fff4e3] active:translate-y-px',
        )}
      >
        {copied ? <Check className="h-5 w-5" /> : <Share2 className="h-5 w-5" />}
        <span className="sr-only" aria-live="polite">
          {copied ? t('eventView.linkCopied') : ''}
        </span>
      </button>
    </div>
  )
}

export default EventShareButton
