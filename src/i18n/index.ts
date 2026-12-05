import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

import en from './locales/en.json'
import hi from './locales/hi.json'
import zh from './locales/zh.json'
import bo from './locales/bo.json'

/** Locales this app ships UI translations for. */
export const SUPPORTED_LOCALES = ['en', 'hi', 'zh', 'bo'] as const
export type AppLocale = (typeof SUPPORTED_LOCALES)[number]

export const CONTENT_LANGUAGES = ['en', 'hi', 'zh', 'bo'] as const
export type ContentLanguage = (typeof CONTENT_LANGUAGES)[number]

/**
 * Every language the platform serves, in the backend's own order — mirrors
 * `languages.json` behind `GET /api/v1/languages`.
 *
 * A viewer may pick any of these as their interface language. Only
 * SUPPORTED_LOCALES have a UI bundle: for the rest, server-side content
 * (titles, descriptions, prayer requests) comes back localized while the
 * interface chrome falls back to English. Labels are the native names, so
 * each entry is readable whatever language the page is currently in.
 */
export const APP_LANGUAGES = [
  { code: 'en', nativeName: 'English' },
  { code: 'bo', nativeName: 'བོད་སྐད།' },
  { code: 'zh', nativeName: '中文' },
  { code: 'hi', nativeName: 'हिन्दी' },
  { code: 'ne', nativeName: 'नेपाली' },
  { code: 'zh-hans', nativeName: '简体中文' },
  { code: 'mn', nativeName: 'Монгол хэл' },
  { code: 'th', nativeName: 'ไทย' },
  { code: 'my', nativeName: 'မြန်မာ' },
  { code: 'vi', nativeName: 'Tiếng Việt' },
  { code: 'mr', nativeName: 'मराठी' },
] as const

export type AppLanguage = (typeof APP_LANGUAGES)[number]['code']

export const APP_LANGUAGE_CODES: readonly string[] = APP_LANGUAGES.map(
  (language) => language.code,
)

/** Where a viewer's own language pick is kept. */
export const LOCALE_PICK_KEY = 'webuddhist-lang-pick'

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  zh: { translation: zh },
  bo: { translation: bo },
}

/**
 * Hindi is the language a first-time visitor opens on, like the stream
 * (see `resolveVideoLanguage`), rather than whatever the browser reports.
 * Last in the detection order, so a `?lang=` link or an earlier pick wins.
 */
const detector = new LanguageDetector()
detector.addDetector({ name: 'defaultHindi', lookup: () => 'hi' })

i18n
  .use(detector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    // Every platform language is selectable; the ones without a bundle above
    // resolve their strings through `fallbackLng`.
    supportedLngs: [...APP_LANGUAGE_CODES],
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ['querystring', 'localStorage', 'defaultHindi'],
      lookupQuerystring: 'lang',
      // Nothing is cached automatically: the detected default (Hindi, or
      // whatever the browser said) must not be mistaken for a pick on the
      // next visit. Only `setLocale` writes the key, when the viewer picks.
      caches: [],
      lookupLocalStorage: LOCALE_PICK_KEY,
    },
  })

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
  document.documentElement.classList.toggle('tibetan-font', lng === 'bo')
})

document.documentElement.lang = i18n.language
document.documentElement.classList.toggle('tibetan-font', i18n.language === 'bo')

export default i18n
