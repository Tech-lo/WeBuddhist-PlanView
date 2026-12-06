import { useCallback, useEffect, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import type { PrayerRequest, PrayerState } from '@/types/prayer-request'

/** Taps go out together once the viewer has paused this long. */
const PAUSE_MS = 700

/** The most one pray call may carry: the backend takes a count of 1 to 10. */
const MAX_PER_CALL = 10

/**
 * The backend allows ten prayers a second per person, counted in one-second
 * windows. A call that starts this long after the last one came back always
 * lands in a fresh window, so a burst of taps is never turned away.
 */
const WINDOW_MS = 1000

/** Tries for a chunk the rate limit turns away anyway (another tab, the
 * chant sheet), the first included. */
const MAX_TRIES = 3

const wait = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms))

/** One request's prayers the list may not show yet. */
interface Tally {
  /** Tapped and not yet answered for: waiting to go out, or on the way. */
  unconfirmed: number
  /** The counts the last call that went through came back with, and whose
   * they are: the list's own copy can trail them by a render. */
  confirmed?: { viewer: string; state: PrayerState }
}

/**
 * Taps on the joined hands, counted on screen at once and sent in batches.
 *
 * Every tap shows straight away. The taps themselves wait for a pause and go
 * out as one call per request — at most ten prayers each, a second apart, so
 * the backend's ten-a-second limit is never hit — rather than a call a tap.
 * Ten waiting go out without the pause, so a long run of taps is not all
 * held back. Hiding or leaving the page sends whatever is waiting.
 */
export function usePrayBatch(options: {
  /** Whose prayers these are. Counts confirmed for anyone else — before a
   * sign-out, say — are ignored. */
  viewer: string
  /** One pray call: `count` prayers for one request. Returns that request's
   * counts as the server now has them, or nothing if it was skipped. */
  send: (messageId: string, count: number) => Promise<PrayerState | undefined>
  /** A call failed; its taps come off the count. */
  onFailed: (error: unknown, messageId: string) => void
}) {
  const latest = useRef(options)
  useEffect(() => {
    latest.current = options
  })

  const [tallies, setTallies] = useState<ReadonlyMap<string, Tally>>(() => new Map())
  /** Taps not yet sent, per request, in the order first tapped. */
  const queued = useRef(new Map<string, number>())
  const timer = useRef<number | undefined>(undefined)
  const sending = useRef(false)
  const lastAnswered = useRef(0)

  const updateTally = useCallback(
    (messageId: string, change: (tally: Tally) => Tally) =>
      setTallies((old) => {
        const next = new Map(old)
        next.set(messageId, change(old.get(messageId) ?? { unconfirmed: 0 }))
        return next
      }),
    [],
  )

  const sendChunk = useCallback(async (messageId: string, count: number) => {
    for (let tries = 1; ; tries += 1) {
      try {
        return await latest.current.send(messageId, count)
      } catch (error) {
        const limited = isAxiosError(error) && error.response?.status === 429
        if (!limited || tries >= MAX_TRIES) throw error
        await wait(WINDOW_MS)
      }
    }
  }, [])

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    if (sending.current) return
    sending.current = true
    try {
      while (queued.current.size > 0) {
        const gap = lastAnswered.current + WINDOW_MS - Date.now()
        if (gap > 0) await wait(gap)

        // Taken after the wait, so taps made during it ride along.
        const [messageId, taps] = queued.current.entries().next().value as [string, number]
        const count = Math.min(taps, MAX_PER_CALL)
        if (taps > count) queued.current.set(messageId, taps - count)
        else queued.current.delete(messageId)

        let state: PrayerState | undefined
        try {
          state = await sendChunk(messageId, count)
        } catch (error) {
          latest.current.onFailed(error, messageId)
        }
        lastAnswered.current = Date.now()
        const viewer = latest.current.viewer
        updateTally(messageId, (tally) => ({
          unconfirmed: Math.max(tally.unconfirmed - count, 0),
          confirmed: state ? { viewer, state } : tally.confirmed,
        }))
      }
    } finally {
      sending.current = false
    }
  }, [sendChunk, updateTally])

  const add = useCallback(
    (messageId: string) => {
      queued.current.set(messageId, (queued.current.get(messageId) ?? 0) + 1)
      updateTally(messageId, (tally) => ({ ...tally, unconfirmed: tally.unconfirmed + 1 }))
      window.clearTimeout(timer.current)
      let waiting = 0
      for (const taps of queued.current.values()) waiting += taps
      if (waiting >= MAX_PER_CALL) void flush()
      else timer.current = window.setTimeout(() => void flush(), PAUSE_MS)
    },
    [flush, updateTally],
  )

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      void flush()
    }
  }, [flush])

  /**
   * The request as the viewer should see it: the larger of the list's counts
   * and the last confirmed ones — nobody can take a prayer back, so the
   * larger is the newer — plus the taps not yet answered for.
   */
  const withTally = (request: PrayerRequest): PrayerRequest => {
    const tally = tallies.get(request.id)
    if (!tally) return request
    const confirmed =
      tally.confirmed?.viewer === options.viewer ? tally.confirmed.state : undefined
    const mine = Math.max(request.my_prayer_count ?? 0, confirmed?.my_prayer_count ?? 0)
    const extra = tally.unconfirmed
    return {
      ...request,
      my_prayer_count: mine + extra,
      total_prayer_count:
        Math.max(request.total_prayer_count, confirmed?.total_prayer_count ?? 0) + extra,
      // A first tap makes one more person praying.
      prayer_count:
        Math.max(request.prayer_count, confirmed?.prayer_count ?? 0) +
        (mine === 0 && extra > 0 ? 1 : 0),
    }
  }

  return { add, withTally }
}
