import {
  APP_LANGUAGE_CODES,
  LOCALE_PICK_KEY,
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

/**
 * The language the viewer picked on an earlier visit, or null if they never
 * picked one. Only `setLocale` writes it, so a detected default is never
 * mistaken for a pick.
 */
export function readLocalePick(): AppLanguage | null {
  try {
    return parseAppLanguage(localStorage.getItem(LOCALE_PICK_KEY))
  } catch {
    // Storage blocked: no pick survives between visits.
    return null
  }
}

export function withLangParam(path: string, lang: string): string {
  const url = new URL(path, window.location.origin)
  url.searchParams.set(LANG_QUERY_PARAM, lang)
  return `${url.pathname}${url.search}${url.hash}`
}
