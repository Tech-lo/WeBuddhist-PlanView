import { useTranslation } from 'react-i18next'
import type { Locale } from 'date-fns/locale'
import { dateLocaleFor } from './date-locales'

/** The date-fns locale for the interface language (see `date-locales.ts`). */
export function useDateLocale(): Locale {
  const { i18n } = useTranslation()
  return dateLocaleFor(i18n.language)
}
