import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LANG_QUERY_PARAM, parseAppLanguage } from './locale-utils'
import { APP_LANGUAGE_CODES, LOCALE_PICK_KEY, type AppLanguage } from './index'

/** The interface language, and a setter that records it in `?lang=`. */
export function useLocale() {
  const { i18n } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()

  const current = (parseAppLanguage(i18n.language) ??
    parseAppLanguage(searchParams.get(LANG_QUERY_PARAM)) ??
    'en') as AppLanguage

  const setLocale = useCallback(
    (lng: AppLanguage) => {
      if (!APP_LANGUAGE_CODES.includes(lng)) return

      void i18n.changeLanguage(lng)
      try {
        localStorage.setItem(LOCALE_PICK_KEY, lng)
      } catch {
        // Storage blocked: the pick still holds for this visit.
      }

      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set(LANG_QUERY_PARAM, lng)
          return next
        },
        { replace: true },
      )
    },
    [i18n, setSearchParams],
  )

  return { current, setLocale }
}
