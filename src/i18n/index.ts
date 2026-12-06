import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

import en from './locales/en.json'
import bo from './locales/bo.json'
import zh from './locales/zh.json'
import hi from './locales/hi.json'
import ne from './locales/ne.json'
import zhHans from './locales/zh-hans.json'
import mn from './locales/mn.json'
import th from './locales/th.json'
import my from './locales/my.json'
import vi from './locales/vi.json'
import mr from './locales/mr.json'
import si from './locales/si.json'
import bn from './locales/bn.json'

/**
 * The languages the plan pages ask the backend for plan content in (see
 * `parseAppLocale`). Not the list of interface translations: every platform
 * language in APP_LANGUAGES has a UI bundle below.
 */
export const SUPPORTED_LOCALES = ['en', 'hi', 'zh', 'bo'] as const
export type AppLocale = (typeof SUPPORTED_LOCALES)[number]

export const CONTENT_LANGUAGES = ['en', 'hi', 'zh', 'bo'] as const
export type ContentLanguage = (typeof CONTENT_LANGUAGES)[number]

/**
 * Every language the platform serves, in the backend's own order — mirrors
 * `languages.json` behind `GET /api/v1/languages`.
 *
 * A viewer may pick any of these as their interface language, and each one
 * has its own UI bundle (`resources` below), so the whole page is in it.
 * Labels are the native names, so each entry is readable whatever language
 * the page is currently in. A language the backend adds needs an entry here
 * and a bundle in `locales/`.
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
  { code: 'si', nativeName: 'සිංහල' },
  { code: 'bn', nativeName: 'বাংলা' },
] as const

export type AppLanguage = (typeof APP_LANGUAGES)[number]['code']

export const APP_LANGUAGE_CODES: readonly string[] = APP_LANGUAGES.map(
  (language) => language.code,
)

/** Where a viewer's own language pick is kept. */
export const LOCALE_PICK_KEY = 'webuddhist-lang-pick'

const resources: Record<AppLanguage, { translation: typeof en }> = {
  en: { translation: en },
  bo: { translation: bo },
  zh: { translation: zh },
  hi: { translation: hi },
  ne: { translation: ne },
  'zh-hans': { translation: zhHans },
  mn: { translation: mn },
  th: { translation: th },
  my: { translation: my },
  vi: { translation: vi },
  mr: { translation: mr },
  si: { translation: si },
  bn: { translation: bn },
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
    // Every platform language is selectable and has a bundle above; a key
    // missing from one still resolves through `fallbackLng`.
    supportedLngs: [...APP_LANGUAGE_CODES],
    // 'zh-hans' is a language of its own here, not Chinese with a script
    // subtag to drop: keep i18next from reading it as 'zh' (Traditional).
    load: 'currentOnly',
    lowerCaseLng: true,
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
