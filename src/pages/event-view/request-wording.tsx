import { createContext, useContext, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * How this page words a request made to the people gathered at an event.
 *
 * A space in the Pali tradition (Theravada) asks for blessings — "Bless",
 * "Blessing requests" — where Chinese (Mahayana) and Tibetan (Vajrayana)
 * spaces ask for prayers. The wording is the space's, not the viewer's: a
 * Theravada event reads as blessings in every interface language.
 */
export type RequestWording = 'prayer' | 'blessing'

/**
 * Tradition codes (as `GET /traditions` serves them) whose spaces ask for
 * blessings. `pali` is the platform's Theravada path; `theravada` covers a
 * space put on a custom tradition named for it. Every other tradition,
 * known or custom, keeps the prayer wording.
 */
const BLESSING_TRADITIONS = new Set(['pali', 'theravada'])

/** The wording a space's tradition calls for; prayer when it has none. */
export function wordingForTradition(
  code: string | null | undefined,
): RequestWording {
  const normalized = (code ?? '').trim().toLowerCase().replace(/[-\s]/g, '_')
  return BLESSING_TRADITIONS.has(normalized) ? 'blessing' : 'prayer'
}

const RequestWordingContext = createContext<RequestWording>('prayer')

export const RequestWordingProvider = RequestWordingContext.Provider

/** Only the keys and options this page's strings use. */
export type WordedT = (key: string, options?: Record<string, unknown>) => string

/**
 * `t`, bound to the space's wording: in a blessing space every key resolves
 * its `_blessing` variant, and keys without one (`submit`, `anonymous`, …)
 * fall back to their single form, so only the words that change need a
 * translation of their own.
 */
export function useWordedT(): WordedT {
  const { t } = useTranslation()
  const wording = useContext(RequestWordingContext)
  return useMemo<WordedT>(() => {
    if (wording === 'prayer') return (key, options) => t(key, options ?? {})
    return (key, options) => t(key, { context: 'blessing', ...options })
  }, [t, wording])
}
