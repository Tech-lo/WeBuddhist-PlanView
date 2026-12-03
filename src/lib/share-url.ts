/**
 * The address to hand someone else for the page they are looking at.
 *
 * This view is meant to be embedded in a space's own site, and a viewer who
 * shares it should be sharing that site's page, not the bare iframe: a
 * recipient who opens the iframe URL gets the view stripped of everything
 * around it.
 *
 * The embedder's address is not readable across origins. `document.referrer`
 * carries it when the host allows it — same origin, or a referrer policy that
 * sends the full path — and `ancestorOrigins` otherwise gives the origin
 * alone, which still points at the right site. Failing both, this page's own
 * URL is better than nothing.
 */
export function pageShareUrl(): string {
  const ownUrl = window.location.href
  let embedded: boolean
  try {
    embedded = window.self !== window.top
  } catch {
    // A cross-origin parent can make even the comparison throw; that it threw
    // means there is one.
    embedded = true
  }
  if (!embedded) return ownUrl

  const referrer = document.referrer
  if (referrer) return referrer

  const ancestor = window.location.ancestorOrigins?.[0]
  if (ancestor) return ancestor

  // A host that sends no referrer at all, on a browser without
  // `ancestorOrigins` (Firefox).
  return ownUrl
}
