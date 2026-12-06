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
 * A floating share control: bottom right on a phone, bottom left from `lg`
 * up, where the right of the shell is the requests column and a button
 * floating there would sit over the chant bar at the foot of it.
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
 * It always sits above the bottom bar, never over it: rendered as the last
 * child of the shell's bottom stack and anchored to the top of it with
 * `bottom-full`, so it clears whatever that stack happens to be — the nav
 * alone, the nav with the "Chant for N requests" bar above it, and the nav
 * plus whatever the device's safe-area inset adds. A fixed offset from the
 * shell's foot cannot cover all three, which is how it ended up on top of
 * the nav.
 *
 * Colours follow the device's setting (`os-dark:`), inverted against it:
 * white on Ink in light mode, Ink on white with a Rice Paper border in dark
 * mode. No accent colour, the confirmation included.
 *
 * Positioned against the stack (`absolute`), not the frame (`fixed`): in an
 * oversized embed the shell follows the part of the frame on screen, and a
 * frame-fixed button would be left behind at the bottom of the frame, out of
 * sight.
 */
function EventShareButton({
  eventId,
  title,
}: {
  eventId?: string
  title?: string
}) {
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
        track('event_share', { wb_event_id: eventId, method: 'share_sheet', surface: 'event_page' })
        return
      }
    } catch (e) {
      // Dismissing the sheet is not a failure; anything else falls through to
      // the clipboard.
      if ((e as Error).name === 'AbortError') return
    }

    // A share sheet that was unavailable or refused: fall back to the
    // clipboard, then to showing the link, so the tap still does something.
    if (await copyText(url)) {
      track('event_share', { wb_event_id: eventId, method: 'copy_link', surface: 'event_page' })
      setCopied(true)
      return
    }
    setManualUrl(url)
  }

  return (
    <div
      // `bottom-full`: the foot of this column is the top edge of the bottom
      // stack, so the button rides whatever height that stack has, and the
      // margin is the only gap to keep.
      // The panel that may open above the button hangs from the same edge
      // the button is on, so the side is set once here and both follow.
      className="absolute bottom-full right-4 mb-4 z-50 flex flex-col items-end gap-2 lg:right-auto lg:left-4 lg:items-start"
    >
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
          'flex h-14 w-14 items-center justify-center rounded-full border',
          'shadow-[0_4px_16px_rgba(16,37,68,0.12)]',
          'transition-colors active:translate-y-px',
          // Set against the device's own setting: Ink with a white icon in
          // light mode, white with an Ink icon in dark mode.
          'border-[#222222] bg-[#222222] text-white hover:bg-[#3a3a3a]',
          'os-dark:border-[#f0e4d2] os-dark:bg-white os-dark:text-[#222222] os-dark:hover:bg-[#fff4e3]',
        )}
      >
        {copied ? <Check className="h-7 w-7" /> : <Share2 className="h-7 w-7" />}
        <span className="sr-only" aria-live="polite">
          {copied ? t('eventView.linkCopied') : ''}
        </span>
      </button>
    </div>
  )
}

export default EventShareButton
