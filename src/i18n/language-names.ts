import { APP_LANGUAGES } from './index'

const NATIVE_NAMES: Record<string, string> = Object.fromEntries(
  APP_LANGUAGES.map((language) => [language.code, language.nativeName]),
)

/**
 * A language's name in its own script ("मराठी", "မြန်မာ"), so a viewer can
 * find their language whatever the page is currently set to.
 *
 * Platform languages use the name the backend publishes; anything else — a
 * video in a language outside that list — falls back to `Intl.DisplayNames`,
 * then to the bare code.
 */
export function nativeLanguageName(code: string): string {
  const normalized = code.toLowerCase()
  const known = NATIVE_NAMES[normalized]
  if (known) return known

  try {
    const name = new Intl.DisplayNames([normalized], { type: 'language' }).of(
      normalized,
    )
    if (name && name.toLowerCase() !== normalized) {
      return name.charAt(0).toLocaleUpperCase(normalized) + name.slice(1)
    }
  } catch {
    // Not a valid BCP 47 tag.
  }
  return code.toUpperCase()
}
