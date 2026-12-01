/**
 * The mantra that floats up from the Pray button on each prayer, as in the
 * app (group_chat/.../floating_prayer_text.dart): a pill in the request's
 * intention colour that pops in, sways, climbs to the top of the screen and
 * fades out.
 */

/** Fallback by UI language when the event has no mantra of its own:
 * Avalokiteshvara's six syllables, as the app uses. The event's own wins. */
export function fallbackMantra(language: string): string {
  switch (language.split('-')[0]) {
    case 'hi':
    case 'ne':
      return 'ॐ मणि पद्मे हूँ'
    case 'mn':
      return 'Ум мани бадмэ хум'
    case 'bo':
      return 'ཨོཾ་མ་ཎི་པདྨེ་ཧཱུྃ།'
    case 'zh':
      return '嗡 嘛呢 叭咪 吽'
    default:
      return 'Om Mani Padme Hum'
  }
}

/** Neutral accent when a request has no intention (the app's grey800). */
const DEFAULT_ACCENT = '#3D3D3A'
const DURATION_MS = 4000
const TOP_MARGIN = 24
const MIN_RISE = 160
const SWAY = 14
const STEPS = 48

function parseHex(hex: string | null | undefined): [number, number, number] | null {
  const raw = hex?.trim().replace(/^#/, '') ?? ''
  if (!/^([0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw)) return null
  // #AARRGGBB, as the app accepts: the colour is the last six digits.
  const rgb = raw.slice(-6)
  return [0, 2, 4].map((i) => parseInt(rgb.slice(i, i + 2), 16)) as [number, number, number]
}

function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

const easeOutQuad = (t: number) => 1 - (1 - t) * (1 - t)
const easeIn = (t: number) => t * t * t
const easeOutBack = (t: number) => {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2
}

const TIBETAN = /[ༀ-࿿]/

export function showFloatingMantra({
  origin,
  text,
  accent,
}: {
  /** Viewport point it rises from: the centre of the tapped button. */
  origin: { x: number; y: number }
  text: string
  /** The request's intention colour; the neutral accent when unset. */
  accent?: string | null
}): void {
  if (typeof document === 'undefined') return
  const rgb = parseHex(accent) ?? parseHex(DEFAULT_ACCENT)!
  const fill = `rgb(${rgb.join(',')})`
  const lum = luminance(rgb)

  const pill = document.createElement('div')
  pill.textContent = text
  pill.setAttribute('aria-hidden', 'true')
  if (TIBETAN.test(text)) pill.classList.add('tibetan-font')
  Object.assign(pill.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    zIndex: '9999',
    pointerEvents: 'none',
    whiteSpace: 'nowrap',
    padding: '8px 14px',
    borderRadius: '9999px',
    fontSize: '15px',
    fontWeight: '600',
    lineHeight: '1.3',
    background: fill,
    color: lum > 0.5 ? '#3D3D3A' : '#FFFFFF',
    // A hairline only when the fill would vanish into the white page.
    border: `1px solid ${lum > 0.85 ? '#E0E0E0' : fill}`,
    boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
    willChange: 'transform, opacity',
  } satisfies Partial<CSSStyleDeclaration>)
  document.body.appendChild(pill)

  // Keep it on screen at the edges, as the app's alignment does: the pill's
  // own fractional point lands on the tap's fractional point.
  const vw = window.innerWidth
  const vh = window.innerHeight
  const { width, height } = pill.getBoundingClientRect()
  const fx = Math.min(Math.max(origin.x / vw, 0), 1)
  const fy = Math.min(Math.max(origin.y / vh, 0), 1)
  const left = origin.x - width * fx
  const top = origin.y - height * fy
  // It climbs all the way to the top, so a tap low down travels farther.
  const totalRise = Math.max(MIN_RISE, origin.y - TOP_MARGIN)

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const keyframes: Keyframe[] = []
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS
    const rise = reduced ? 0 : easeOutQuad(t) * totalRise
    const sway = reduced ? 0 : Math.sin(t * Math.PI * 3) * SWAY * (1 - t)
    const scale = reduced ? 1 : 0.7 + easeOutBack(Math.min(1, t * 3)) * 0.4
    const opacity = t < 0.6 ? 1 : easeIn((1 - t) / 0.4)
    keyframes.push({
      transform: `translate(${left + sway}px, ${top - rise}px) scale(${scale})`,
      opacity,
    })
  }

  const animation = pill.animate(keyframes, {
    duration: DURATION_MS,
    easing: 'linear',
    fill: 'forwards',
  })
  const remove = () => pill.remove()
  animation.onfinish = remove
  animation.oncancel = remove
}
