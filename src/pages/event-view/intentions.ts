import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import INTENTION_STRINGS from '@/i18n/intentions.json'

/**
 * The six intentions of the Paritta spec, in display order, with the card
 * background each one gets when its request is selected. Values are the
 * mocks' own (sample.md, "Suggestion: subtle gradients"): one colour family
 * per intention, a gentle drift, dark text kept readable.
 *
 * Keyed by catalog slug. These six are the live set for a Theravada space;
 * the catalog is editable in Studio, so anything unknown falls back to Metta
 * rather than rendering an unselected-looking card.
 */
export const INTENTION_GRADIENTS: Record<string, string> = {
  metta: 'linear-gradient(115deg,#fbe1dc 0%,#f9d2cd 55%,#f6c3c1 100%)',
  health: 'linear-gradient(115deg,#def4e4 0%,#d0eedb 55%,#c6e9d8 100%)',
  protection: 'linear-gradient(115deg,#d6e4fb 0%,#e1e6fd 55%,#e9e1fa 100%)',
  prosperity: 'linear-gradient(115deg,#fdf3cf 0%,#fdeab5 55%,#fbdf9f 100%)',
  blessings: 'linear-gradient(115deg,#fde9d6 0%,#fbdcc0 55%,#f9cfa6 100%)',
  deceased: 'linear-gradient(115deg,#f4f2ef 0%,#eceae6 55%,#e2dfda 100%)',
}

/**
 * Older catalog slugs, shown as the intention that replaced them.
 *
 * sample.md, "General": a request tagged Abundance reads as Prosperity, and
 * one with no intention at all reads as Metta. The rest map the pre-Paritta
 * five onto their nearest of the six, so a space that has not been switched
 * over still colours its cards instead of falling through to Metta.
 */
const INTENTION_SLUG_ALIASES: Record<string, string> = {
  abundance: 'prosperity',
  gratitude: 'prosperity',
  healing: 'health',
  love: 'metta',
  compassion: 'metta',
  peace: 'deceased',
  dedication: 'deceased',
}

/** No intention on a request reads as Metta, per sample.md. */
const DEFAULT_INTENTION_SLUG = 'metta'

export function canonicalIntentionSlug(slug: string | null | undefined): string {
  const normalized = (slug ?? '').trim().toLowerCase()
  if (!normalized) return DEFAULT_INTENTION_SLUG
  const aliased = INTENTION_SLUG_ALIASES[normalized] ?? normalized
  return aliased in INTENTION_GRADIENTS ? aliased : DEFAULT_INTENTION_SLUG
}

/** The card background for a selected request. Unselected cards stay white. */
export function intentionGradient(slug: string | null | undefined): string {
  return INTENTION_GRADIENTS[canonicalIntentionSlug(slug)]
}

/** The body ink, used where an intention's own colour cannot hold text. */
const INK = '#3D3D3A'

/**
 * The colour to set an intention's name in.
 *
 * Its catalog colour, except where that is too pale to read: Deceased is
 * white or near-white, which on a pale pill is no text at all. Those fall
 * back to the body ink, so the label stays legible.
 */
export function intentionTextColor(color: string | null | undefined): string {
  const match = /^#?([0-9a-f]{6})$/i.exec((color ?? '').trim())
  if (!match) return INK
  const value = parseInt(match[1], 16)
  const r = (value >> 16) & 0xff
  const g = (value >> 8) & 0xff
  const b = value & 0xff
  // Rec. 709 luma. Only white and near-white clear this bar.
  const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return luma > 0.75 ? INK : `#${match[1]}`
}


/**
 * The catalog's own wording for an intention, as `GET /api/v1/intentions`
 * serves it.
 */
export interface IntentionTextSource {
  slug?: string | null
  label?: string | null
  description?: string | null
}

export interface IntentionText {
  label: string
  description: string
}

/**
 * The intention names and hints in every language the platform serves.
 *
 * The catalog is one row per intention with a single English label, so the
 * API has no translation to give: `intentions.json` carries them until it
 * does, keyed by catalog slug then by language code. It covers the six of
 * the Paritta spec, the five they replaced and the three slugs before those,
 * so a space on either catalog is named in the viewer's own language.
 *
 * A language with no entry falls back to its base subtag ("zh-hans" to "zh")
 * and then to English. An intention the table does not know at all — one
 * Studio invented for a space — is shown as Studio wrote it.
 */
const STRINGS = INTENTION_STRINGS as Record<
  string,
  Record<string, IntentionText>
>

/**
 * The form a slug or an English label is matched on: letters and digits,
 * lower case, with a trailing plural "s" dropped.
 *
 * The catalog is edited in Studio, so a row's slug and label are typed by
 * hand and need not be the spec's own spelling — the live catalog has
 * "Blessing" where the spec says "Blessings". Matching on this form rather
 * than the exact string keeps those rows named in the viewer's language
 * instead of silently falling back to English. A label written in another
 * script normalizes to "", which matches nothing.
 */
function matchKey(value: string | null | undefined): string {
  const normalized = (value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
  return normalized.endsWith('s') ? normalized.slice(0, -1) : normalized
}

/**
 * Every intention keyed by both its slug and its English label, so a row
 * whose slug Studio spelled differently is still found by its name (and the
 * other way round). No two entries share a key.
 */
const BY_MATCH_KEY = new Map<string, Record<string, IntentionText>>()
for (const [slug, entry] of Object.entries(STRINGS)) {
  for (const key of [matchKey(slug), matchKey(entry.en.label)]) {
    if (key && !BY_MATCH_KEY.has(key)) BY_MATCH_KEY.set(key, entry)
  }
}

function entryFor(intention: IntentionTextSource | null | undefined) {
  return (
    BY_MATCH_KEY.get(matchKey(intention?.slug)) ??
    BY_MATCH_KEY.get(matchKey(intention?.label))
  )
}

/** Slugs already reported, so the warning below is one per intention. */
const warned = new Set<string>()

function inLanguage(
  entry: Record<string, IntentionText>,
  language: string | null | undefined,
): IntentionText {
  const code = (language ?? '').trim().toLowerCase()
  return entry[code] ?? entry[code.split('-')[0]] ?? entry.en
}

/**
 * An intention's name and hint in `language`, falling back to the catalog's
 * own wording when the table has no entry for it.
 *
 * A miss is only ever a catalog row this table has never heard of, and in
 * development it says so: an intention left in English on a Marathi page is
 * hard to spot and easy to leave broken, so it is named in the console with
 * the key to add to `intentions.json`.
 */
export function intentionText(
  intention: IntentionTextSource | null | undefined,
  language: string | null | undefined,
): IntentionText {
  const label = (intention?.label ?? '').trim()
  const description = (intention?.description ?? '').trim()
  const entry = entryFor(intention)
  if (!entry) {
    const slug = (intention?.slug ?? '').trim()
    if (import.meta.env.DEV && slug && !warned.has(slug)) {
      warned.add(slug)
      console.warn(
        `[intentions] no translation for "${slug}" (${label}); add it to src/i18n/intentions.json`,
      )
    }
    return { label, description }
  }

  const translated = inLanguage(entry, language)
  return {
    label: translated.label,
    description: translated.description || description,
  }
}

/** `intentionText`, bound to the interface language. */
export function useIntentionText() {
  const { i18n } = useTranslation()
  const { language } = i18n
  return useCallback(
    (intention: IntentionTextSource | null | undefined) =>
      intentionText(intention, language),
    [language],
  )
}
