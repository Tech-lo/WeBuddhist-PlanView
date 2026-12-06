import { useEffect, useRef } from 'react'

/**
 * Loads the next page of a list as the viewer scrolls near its end, in place
 * of a "Load more" button.
 *
 * Returns a ref for an invisible marker laid over the last stretch of the
 * list (PrayerRequests makes it the bottom 600px): when any of it comes into
 * view, the next page is fetched, so the next cards are usually in before
 * the viewer reaches the end. It is watched against the viewport rather than a
 * particular scroll box, so it works whichever ancestor scrolls — the
 * requests panel on a wide screen, the tab's pane on a phone — since the
 * browser clips the marker to every scrolling ancestor on the way.
 *
 * The observer is made afresh whenever a fetch settles or the list grows. A
 * new observer always reports where the marker is now, so a page that still
 * leaves the end on screen (a tall window, a short page) asks for the next
 * one straight away, and one that pushes the end out of view stops there.
 */
export function useLoadMoreOnScroll({
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  itemCount,
}: {
  hasNextPage: boolean
  isFetchingNextPage: boolean
  fetchNextPage: () => unknown
  /** How many items are loaded; a change re-checks the marker. */
  itemCount: number
}) {
  const markerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const marker = markerRef.current
    if (!marker || !hasNextPage || isFetchingNextPage) return
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect()
        void fetchNextPage()
      }
    })
    observer.observe(marker)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, itemCount])

  return markerRef
}
