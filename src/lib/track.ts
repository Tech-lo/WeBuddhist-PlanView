import { logEvent } from 'firebase/analytics'
import { analytics } from '@/firebase'

type Params = Record<string, string | number | boolean | undefined>

/**
 * Sends a Firebase Analytics event. Never throws: tracking must not break the page.
 *
 * `is_embedded` and `embed_host` are added to every event in `firebase.ts`.
 */
export function track(name: string, params: Params = {}) {
  if (!analytics) return
  try {
    logEvent(analytics, name, params)
  } catch {
    // Ignore: blocked by an ad blocker or not ready.
  }
}
