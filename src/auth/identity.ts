/**
 * Who is posting and praying on public pages: a Firebase-signed-in user, or a
 * guest known only by a display name and a random key kept in this browser.
 *
 * The guest key is what lets the backend count a guest's prayers once per
 * person and report `my_prayer_count` back; it is not a secret worth
 * protecting beyond that, so localStorage is fine.
 */

const GUEST_KEY_STORAGE = 'wb.guestKey'
const GUEST_NAME_STORAGE = 'wb.guestName'

export const GUEST_NAME_MAX_LENGTH = 50

/** A first phone sign-in needs a name before the backend creates the profile. */
export class NameRequiredError extends Error {
  constructor() {
    super('NAME_REQUIRED')
    this.name = 'NameRequiredError'
  }
}

export interface GuestIdentity {
  key: string
  name: string
}

function randomHex(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '')
  }
  // Older browsers without randomUUID.
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Storage blocked (private mode, iframe): the identity lasts the session.
  }
}

/** The guest key for this browser, created on first use and then kept. */
export function getOrCreateGuestKey(): string {
  const existing = safeGet(GUEST_KEY_STORAGE)
  if (existing && /^[A-Za-z0-9_-]{32,128}$/.test(existing)) return existing
  const key = randomHex() + randomHex()
  safeSet(GUEST_KEY_STORAGE, key)
  return key
}

/** The stored guest identity, or null until the viewer chose guest mode. */
export function loadGuestIdentity(): GuestIdentity | null {
  const name = safeGet(GUEST_NAME_STORAGE)?.trim()
  if (!name) return null
  return { key: getOrCreateGuestKey(), name }
}

export function saveGuestName(name: string | null) {
  safeSet(GUEST_NAME_STORAGE, name)
}
