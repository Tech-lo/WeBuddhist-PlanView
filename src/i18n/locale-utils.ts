import {
  APP_LANGUAGE_CODES,
  SUPPORTED_LOCALES,
  type AppLanguage,
  type AppLocale,
} from './index'

export const LANG_QUERY_PARAM = 'lang'

/** A locale this app has a UI bundle for, or null. Region subtags are dropped. */
export function parseAppLocale(value: string | null | undefined): AppLocale | null {
  if (!value) return null
  const normalized = value.toLowerCase().split('-')[0]
  return SUPPORTED_LOCALES.includes(normalized as AppLocale)
    ? (normalized as AppLocale)
    : null
}

/**
 * Any language the platform serves, or null. Unlike `parseAppLocale` this
 * keeps a full code ("zh-hans" stays Simplified Chinese rather than
 * collapsing to Traditional), and only falls back to the base subtag when
 * the full code is not one we serve.
 */
export function parseAppLanguage(
  value: string | null | undefined,
): AppLanguage | null {
  if (!value) return null
  const normalized = value.toLowerCase()
  if (APP_LANGUAGE_CODES.includes(normalized)) return normalized as AppLanguage

  const base = normalized.split('-')[0]
  return APP_LANGUAGE_CODES.includes(base) ? (base as AppLanguage) : null
}

export function withLangParam(path: string, lang: string): string {
  const url = new URL(path, window.location.origin)
  url.searchParams.set(LANG_QUERY_PARAM, lang)
  return `${url.pathname}${url.search}${url.hash}`
}
