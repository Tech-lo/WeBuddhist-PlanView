import { useEffect, useState } from 'react'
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
 * The share action and its state, for whoever offers it: the phone's Share
 * tab and the floating button on a wide screen. One instance serves both, so
 * the confirmation and the by-hand link panel are shown once.
 */
export function useEventShare(eventId?: string, title?: string) {
  const [copied, setCopied] = useState(false)
  /**
   * The viewer has shared at least once, so the button stops wiggling:
   * the nudge was there to get it found, and it has been.
   */
  const [found, setFound] = useState(false)
  /** The link, shown only when neither sharing nor copying was allowed. */
  const [manualUrl, setManualUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  const share = async () => {
    const url = pageShareUrl()
    setFound(true)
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

  return { share, copied, found, manualUrl, dismissManualUrl: () => setManualUrl(null) }
}

export type EventShare = ReturnType<typeof useEventShare>
