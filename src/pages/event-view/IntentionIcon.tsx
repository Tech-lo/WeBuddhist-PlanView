import type { ComponentType } from 'react'
import { Coins, Cross, Heart, Shield, Sparkles } from 'lucide-react'

import { AnjaliIcon } from './AnjaliIcon'
import { intentionMatchKeys, type IntentionTextSource } from './intentions'

type IconProps = { className?: string; strokeWidth?: number }

/**
 * A butter lamp: flame, wick, cup, stem and foot, drawn to lucide's grid
 * (24 × 24, round caps and joins, stroke in `currentColor`) so it sits with
 * the lucide icons beside it. Lucide has no lamp of this kind, and a bare
 * flame reads as fire rather than as an offering for the dead.
 */
function ButterLampIcon({ className, strokeWidth = 2 }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2.5c1.7 2 2.6 3.5 2.6 5a2.6 2.6 0 0 1-5.2 0c0-1.5.9-3 2.6-5z" />
      <path d="M12 10.1v2.4" />
      <path d="M5 12.5h14c0 3.3-3.1 6-7 6s-7-2.7-7-6z" />
      <path d="M12 18.5V21" />
      <path d="M8.5 21h7" />
    </svg>
  )
}

/**
 * Each of the six intentions' icons, keyed in the loose form
 * `intentionMatchKeys` gives (so Blessings is `blessing`).
 *
 * Kept here, not in the catalog: Studio edits an intention's name and
 * colour, and its icon follows from which of the six it is.
 */
const ICONS: Record<string, ComponentType<IconProps>> = {
  metta: Heart,
  health: Cross,
  protection: Shield,
  prosperity: Coins,
  // The same joined hands the requests are made with, and the app shows.
  blessing: AnjaliIcon,
  deceased: ButterLampIcon,
}

/**
 * An intention's icon, drawn in `currentColor`.
 *
 * Found by slug, then by English label, so a row Studio spelled its own way
 * still gets its icon. An intention that is none of the six (one Studio made
 * up for a space) gets a generic sparkle rather than borrowing one of theirs.
 */
export function IntentionIcon({
  intention,
  className,
  strokeWidth = 1.75,
}: {
  intention: IntentionTextSource | null | undefined
  className?: string
  strokeWidth?: number
}) {
  const key = intentionMatchKeys(intention).find((k) => k in ICONS)
  const Icon = key ? ICONS[key] : Sparkles
  return <Icon className={className} strokeWidth={strokeWidth} />
}
