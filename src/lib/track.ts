import { logEvent } from 'firebase/analytics'
import { analytics } from '@/firebase'

/** True when the page is shown inside another site, e.g. lbdfi.org/live. */
const isEmbedded = (() => {
  try {
    return typeof window !== 'undefined' && window.self !== window.top
  } catch {
    // A cross-origin parent can block the check: that is still an embed.
    return true
  }
})()

type Params = Record<string, string | number | boolean | undefined>

/** Sends a Firebase Analytics event. Never throws: tracking must not break the page. */
export function track(name: string, params: Params = {}) {
  if (!analytics) return
  try {
    logEvent(analytics, name, { ...params, is_embedded: isEmbedded })
  } catch {
    // Ignore: blocked by an ad blocker or not ready.
  }
}
