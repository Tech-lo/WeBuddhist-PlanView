/**
 * Where this page is being shown: on its own, or inside another site
 * (e.g. lbdfi.org/live). Worked out once at load and sent with every
 * Analytics event, so traffic can be split by the site that embeds us.
 */

function detectEmbedded(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.self !== window.top
  } catch {
    // A cross-origin parent can block the check: that is still an embed.
    return true
  }
}

function hostnameOf(url: string | undefined): string | undefined {
  if (!url) return undefined
  try {
    return new URL(url).hostname.replace(/^www\./, '') || undefined
  } catch {
    return undefined
  }
}

/**
 * The embedding site's hostname, without `www.`.
 *
 * `ancestorOrigins` is the parent's origin whatever its referrer policy, but
 * Firefox lacks it. `document.referrer` covers Firefox; it is our own address
 * after a full reload inside the frame, which says nothing about the parent.
 */
function detectEmbedHost(): string {
  const ancestor = hostnameOf(window.location.ancestorOrigins?.[0])
  if (ancestor) return ancestor

  const referrer = hostnameOf(document.referrer)
  const own = hostnameOf(window.location.href)
  if (referrer && referrer !== own) return referrer

  return 'unknown'
}

const isEmbedded = detectEmbedded()

/** Parameters added to every Analytics event. */
export const embedEventParams: { is_embedded: boolean; embed_host: string } = {
  is_embedded: isEmbedded,
  // 'none' rather than leaving it out: GA shows a missing value as
  // "(not set)", which reads like a tracking fault.
  embed_host: isEmbedded ? detectEmbedHost() : 'none',
}
