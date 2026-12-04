/**
 * Flowers falling after a prayer: petals drift down the whole screen while
 * the mantra climbs it (`floating-mantra.ts`), the way flowers are strewn
 * over a ceremony.
 *
 * It is drawn in one fixed layer of its own, outside React, because it has
 * nothing to do with what is on the page and must not make it render. Every
 * petal moves on `transform` and `opacity` alone, through the Web Animations
 * API, so the whole shower runs on the compositor and a long ceremony on a
 * cheap phone does not stutter under it.
 *
 * Three things keep it cheap however hard the page is tapped:
 *
 * - a shower starts at most every `MIN_GAP_MS`, so a burst of prayers is one
 *   shower rather than one each - the first tap is answered at once, which a
 *   trailing debounce would not do;
 * - `MAX_LIVE` is a hard ceiling on petals in the air, counted across
 *   overlapping showers, so nothing can pile up;
 * - the layer exists only while something is falling, and a tab nobody is
 *   looking at, or a viewer who has asked for less movement, gets none.
 */

/** Petal colours, warm and close to the event page's own palette. */
const PALETTE = ['#F3C9BC', '#EFD9B4', '#E7A98F', '#F7E2CF', '#D98C6A']

const FALL_MIN_MS = 3200
const FALL_MAX_MS = 5000
/** Spread over the start, so they fall as a scatter and not as a wall. */
const STAGGER_MS = 900
/** How often a shower may begin. */
const MIN_GAP_MS = 900
/** Petals in the air at once, across every shower. */
const MAX_LIVE = 48
/** One petal per this many pixels of width, up to `MAX_PER_SHOWER`. */
const PX_PER_PETAL = 38
const MAX_PER_SHOWER = 18
/** Keyframes per petal: enough for the sway to read as a curve. */
const STEPS = 8

let lastShower = 0
let live = 0
let layer: HTMLDivElement | null = null

const rand = (min: number, max: number) => min + Math.random() * (max - min)

/** The one fixed layer every petal falls in, made when the first one does. */
function petalLayer(): HTMLDivElement {
  if (layer?.isConnected) return layer
  const el = document.createElement('div')
  el.setAttribute('aria-hidden', 'true')
  Object.assign(el.style, {
    position: 'fixed',
    inset: '0',
    // Under the mantra (9999), over the page: the words it is offered with
    // should never be read through a petal.
    zIndex: '9998',
    pointerEvents: 'none',
    overflow: 'hidden',
  } satisfies Partial<CSSStyleDeclaration>)
  document.body.appendChild(el)
  layer = el
  return el
}

/**
 * Lets a shower fall.
 *
 * @param accent the request's intention colour, mixed in among the petals so
 * the flowers carry something of what was prayed for.
 */
export function showFallingFlowers(accent?: string | null): void {
  if (typeof document === 'undefined') return
  if (document.visibilityState === 'hidden') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

  const now = Date.now()
  if (now - lastShower < MIN_GAP_MS) return

  const vw = window.innerWidth
  const vh = window.innerHeight
  const count = Math.min(
    Math.round(vw / PX_PER_PETAL),
    MAX_PER_SHOWER,
    MAX_LIVE - live,
  )
  if (count < 1) return
  lastShower = now

  const colours = accent?.trim() ? [accent.trim(), ...PALETTE] : PALETTE

  // Built away from the document and put in once: one layout for the shower
  // rather than one per petal.
  const batch = document.createDocumentFragment()
  const petals: HTMLSpanElement[] = []
  for (let i = 0; i < count; i++) {
    const petal = document.createElement('span')
    const height = rand(9, 16)
    Object.assign(petal.style, {
      position: 'absolute',
      top: '0',
      left: '0',
      width: `${(height * 1.45).toFixed(1)}px`,
      height: `${height.toFixed(1)}px`,
      // A leaf, drawn in two corners: a petal with no image to load.
      borderRadius: '60% 0 60% 0',
      background: colours[i % colours.length],
      opacity: '0',
      willChange: 'transform, opacity',
    } satisfies Partial<CSSStyleDeclaration>)
    batch.appendChild(petal)
    petals.push(petal)
  }
  petalLayer().appendChild(batch)

  petals.forEach((petal, i) => {
    const from = rand(-20, vw)
    const drift = rand(-70, 70)
    const sway = rand(16, 46)
    const turns = rand(1, 2.4)
    const phase = rand(0, Math.PI * 2)
    const spin = rand(-260, 260)
    const duration = rand(FALL_MIN_MS, FALL_MAX_MS)
    const delay = (i / count) * STAGGER_MS + rand(0, 140)

    const frames: Keyframe[] = []
    for (let s = 0; s <= STEPS; s++) {
      const t = s / STEPS
      const x = from + drift * t + Math.sin(t * Math.PI * turns + phase) * sway
      const y = -30 + (vh + 60) * t
      frames.push({
        offset: t,
        transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(spin * t).toFixed(1)}deg)`,
        // In at once, out over the last fifth, so none of them lands.
        opacity: t === 0 ? 0 : t > 0.8 ? (1 - t) / 0.2 : 1,
      })
    }

    const animation = petal.animate(frames, {
      duration,
      delay,
      easing: 'linear',
      fill: 'forwards',
    })

    live++
    let swept = false
    const sweep = () => {
      if (swept) return
      swept = true
      petal.remove()
      live--
      if (live === 0) {
        layer?.remove()
        layer = null
      }
    }
    animation.onfinish = sweep
    animation.oncancel = sweep
    // A tab put aside mid-fall can hold its animations open indefinitely;
    // nothing of this may outlive the ceremony.
    setTimeout(sweep, delay + duration + 1500)
  })
}
