/**
 * Where to send someone who wants the WeBuddhist app.
 *
 * `APP_OPEN_URL` is the site's own landing page for that: it opens the app
 * when it is installed and otherwise sends the visitor to the right store, so
 * a download link needs no device detection of its own.
 */
export const APP_OPEN_URL = 'https://webuddhist.com/open'

/**
 * The stores directly, for a page that names both and lets the visitor
 * choose. Region-neutral links: each store redirects to the visitor's own
 * storefront, so one URL works everywhere.
 */
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=org.pecha.app'
export const APP_STORE_URL = 'https://apps.apple.com/app/webuddhist/id6745810914'
