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

