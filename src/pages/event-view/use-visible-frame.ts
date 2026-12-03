import { useEffect, useState } from 'react'

/** The slice of this frame the viewer can actually see, in frame coordinates. */
export type VisibleFrame = { top: number; height: number }

/**
 * Only an embed in a frame taller than the device's screen needs correcting.
 *
 * A frame that fits on the screen already shows its own bottom edge, and a
 * page standing on its own is bounded by the window. Checking first means a
 * well-built embed never gets the tracking below, so there is nothing to go
 * wrong there.
 */
function framedTallerThanScreen(): boolean {
  let framed: boolean
  try {
    framed = window.self !== window.top
  } catch {
    // A cross-origin parent can make even the comparison throw; that it threw
    // means there is one.
    framed = true
  }
  if (!framed) return false
  const screenHeight = window.screen?.availHeight ?? 0
  return screenHeight > 0 && window.innerHeight > screenHeight
}

/**
 * Every half percent of the frame's height, so that a scroll of any speed
 * crosses one between frames and the callback runs with a fresh measurement.
 * The thresholds only decide *when* we are told; each entry carries the exact
 * rect, so this does not quantise the result.
 */
const THRESHOLDS = Array.from({ length: 201 }, (_, i) => i / 200)

/**
 * Below this, the frame is on its way off the screen rather than being read.
 * Squeezing the app into the last sliver would look broken, so the last good
 * slice is kept and the app slides away with the frame.
 */
const MIN_TRACKED_HEIGHT = 320

/**
 * Where, inside this frame, the viewer's screen currently is.
 *
 * A host that gives the iframe a flat height taller than the screen leaves
 * most of this page off screen with no way to scroll it: the host page
 * scrolls, sliding the frame past, and nothing inside the frame hears about
 * it. `position: fixed` is fixed to the frame, not to the screen, so anything
 * pinned to the bottom lands below the fold.
 *
 * `IntersectionObserver` is the one thing that sees across that boundary:
 * with no root of its own it reports the target clipped to the top-level
 * viewport, through every frame between, even cross-origin — the mechanism
 * ad viewability is built on. Pass `ref` an element fixed to the whole frame
 * (`fixed inset-0`), never one whose position depends on the result: moving
 * the thing being measured would feed back on itself.
 *
 * Returns `null` while there is nothing to correct, so the caller keeps its
 * ordinary layout. A browser that declines to clip reports the whole frame as
 * visible, which yields exactly that ordinary layout too.
 */
export function useVisibleFrame(
  ref: React.RefObject<HTMLElement | null>,
): VisibleFrame | null {
  const [visible, setVisible] = useState<VisibleFrame | null>(null)

  useEffect(() => {
    const target = ref.current
    if (!target) return
    if (!framedTallerThanScreen()) return
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]
        if (!entry) return
        const frame = entry.boundingClientRect
        const slice = entry.intersectionRect

        // Gone from the screen, or nearly: keep the app where it last was and
        // let the frame carry it off.
        if (!entry.isIntersecting || slice.height < MIN_TRACKED_HEIGHT) return

        // The whole frame is on the screen: ordinary layout serves. Already
        // null, and React keeps the render it has.
        if (slice.height >= frame.height - 1) {
          setVisible(null)
          return
        }

        const next = { top: Math.max(0, slice.top), height: slice.height }
        // Returning the current object keeps React from re-rendering: without
        // that, sub-pixel churn costs a render on every frame of a scroll for
        // no visible difference.
        setVisible((current) =>
          current &&
          Math.abs(current.top - next.top) < 1 &&
          Math.abs(current.height - next.height) < 1
            ? current
            : next,
        )
      },
      { threshold: THRESHOLDS },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [ref])

  return visible
}
