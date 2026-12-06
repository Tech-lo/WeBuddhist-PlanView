/**
 * Safety net for a page that stops responding to touches.
 *
 * While a modal (a dialog, a select) is open, Radix sets `pointer-events:
 * none` on <body> and puts it back when the modal closes. If the modal is
 * removed from the page while still open (a re-render during sign-in, a
 * route change, a close racing an exit animation), the put-back is skipped
 * and <body> keeps `pointer-events: none`: every tap lands on nothing, the
 * page looks frozen, and it stays that way until a reload.
 *
 * This watches for that state. If <body> is blocked and no modal is on the
 * page to account for it, it is released. The short wait lets a modal's own
 * exit animation finish first.
 */
const MODAL_SELECTOR = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="listbox"]',
  '[role="menu"]',
  '[data-slot="dialog-content"]',
  '[data-radix-select-content]',
].join(',')

const SETTLE_MS = 400

export function guardAgainstStuckBody(): void {
  if (typeof document === 'undefined') return
  const body = document.body
  let timer: number | undefined

  const check = () => {
    timer = undefined
    if (body.style.pointerEvents !== 'none') return
    if (document.querySelector(MODAL_SELECTOR)) return
    body.style.pointerEvents = ''
  }

  const observer = new MutationObserver(() => {
    if (body.style.pointerEvents !== 'none') return
    window.clearTimeout(timer)
    timer = window.setTimeout(check, SETTLE_MS)
  })
  observer.observe(body, { attributes: true, attributeFilter: ['style'] })

  // A modal can also vanish without touching <body>'s style again.
  const childObserver = new MutationObserver(() => {
    if (body.style.pointerEvents !== 'none') return
    window.clearTimeout(timer)
    timer = window.setTimeout(check, SETTLE_MS)
  })
  childObserver.observe(body, { childList: true })
}
