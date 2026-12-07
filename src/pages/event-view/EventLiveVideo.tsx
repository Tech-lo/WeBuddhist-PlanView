import { useCallback, useEffect, useRef } from 'react'
import YouTube, { type YouTubePlayer } from 'react-youtube'
import { extractYouTubeId } from '@/lib/utils'
import { track } from '@/lib/track'
import VideoContent from '@/pages/plan-view/micro-components/subtask/Video-Content'

// YouTube player states (YT.PlayerState).
const UNSTARTED = -1
const PAUSED = 2
const BUFFERING = 3
const CUED = 5

/** How long after turning the sound on to look whether the browser stopped
 * the video for it. The refusal lands within a few hundred milliseconds. */
const SOUND_CHECK_MS = 1500

/** How often to look whether the viewer muted the stream. The player sends
 * no event for a mute, so it has to be asked. */
const MUTE_POLL_MS = 1000

/**
 * The event's live stream, with tracking:
 * - `live_stream_play` the first time this video plays (`autoplay` is true
 *   when the page started it muted on load, not the viewer pressing play);
 * - `live_stream_watch` with `seconds_watched` each time playing stops
 *   (pause, end, buffering), the tab is hidden or closed, or the viewer
 *   switches to another video or language. Sum `seconds_watched` for the
 *   total watch time. `muted` says whether the sound was off at that moment.
 *
 * `autoPlay` starts the video muted on load, as browsers allow autoplay only
 * without sound, so the stream is already running and buffered. `soundOn`
 * turns it up where it stands, once the viewer has pressed something on the
 * page — the gesture the browser was waiting for.
 *
 * A browser that still refuses (some in-app browsers allow sound only for a
 * tap inside the player itself) answers an unmute by stopping the video.
 * That is caught: the video goes back to playing muted, and
 * `onSoundRefused` tells the page to stop asking.
 *
 * Once the stream has played out loud, a mute from the viewer is final for
 * the visit: `onUserMuted` tells the page, which stops asking for sound, so
 * a later tap or a fresh player (another stream or language) stays muted.
 */
export default function EventLiveVideo({
  url,
  eventId,
  language,
  autoPlay = false,
  soundOn = false,
  onSoundRefused,
  onUserMuted,
}: {
  url: string
  eventId: string
  language: string
  autoPlay?: boolean
  /** The viewer has joined the event, so the stream plays out loud. */
  soundOn?: boolean
  /** The browser stopped the video rather than let it play out loud. */
  onSoundRefused?: () => void
  /** The viewer muted the stream after it had played out loud. */
  onUserMuted?: () => void
}) {
  const videoId = extractYouTubeId(url)

  const started = useRef(false)
  const player = useRef<YouTubePlayer | null>(null)
  const playingSince = useRef<number | null>(null)
  const watchedMs = useRef(0)
  const info = useRef({ eventId, language, videoId })
  useEffect(() => {
    info.current = { eventId, language, videoId }
  }, [eventId, language, videoId])

  const startTimer = () => {
    if (playingSince.current == null) playingSince.current = Date.now()
  }

  const stopTimer = () => {
    if (playingSince.current != null) {
      watchedMs.current += Date.now() - playingSince.current
      playingSince.current = null
    }
  }

  /**
   * Whether the sound is off, for the tracking to read.
   *
   * The player answers with promises, so it cannot be asked at the moment an
   * event is sent - `pagehide` gives nothing time to resolve. The answer is
   * kept here instead and refreshed whenever it could have changed.
   */
  const muted = useRef<boolean | undefined>(undefined)
  const soundCheck = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  /** Whether the page wants sound, for the callbacks below to read. */
  const wantsSound = useRef(soundOn)

  /** The stream has been heard out loud since the page asked for sound, so
   * a mute seen after this is the viewer's doing, not the page's. */
  const heardSound = useRef(false)
  const userMutedRef = useRef(onUserMuted)
  useEffect(() => {
    userMutedRef.current = onUserMuted
  }, [onUserMuted])

  const readMuted = useCallback(() => {
    const target = player.current
    if (!target) return
    Promise.resolve(target.isMuted()).then(
      (value) => {
        if (player.current !== target) return
        muted.current = Boolean(value)
        if (!wantsSound.current) return
        if (!value) {
          heardSound.current = true
        } else if (heardSound.current) {
          // Out loud before, muted now: the viewer pressed mute. Stop asking.
          heardSound.current = false
          wantsSound.current = false
          clearTimeout(soundCheck.current)
          userMutedRef.current?.()
        }
      },
      () => {},
    )
  }, [])

  const refusedRef = useRef(onSoundRefused)
  useEffect(() => {
    refusedRef.current = onSoundRefused
  }, [onSoundRefused])

  /**
   * After an unmute, whether the browser stopped the video instead. If it
   * did, it plays on muted — a muted stream is always allowed, a stopped one
   * helps nobody — and the page is told, so it does not try again on every
   * tap and stop the video each time.
   */
  const checkSound = useCallback(
    (target: YouTubePlayer) => {
      clearTimeout(soundCheck.current)
      soundCheck.current = setTimeout(() => {
        if (player.current !== target || !wantsSound.current) return
        Promise.resolve(target.getPlayerState()).then(
          (state) => {
            if (state !== PAUSED && state !== UNSTARTED && state !== CUED) return
            // The page's own mute, not the viewer's: stop wanting sound first.
            wantsSound.current = false
            heardSound.current = false
            try {
              target.mute()
              target.playVideo()
            } catch {
              return
            }
            readMuted()
            track('live_stream_sound_refused', {
              wb_event_id: info.current.eventId,
              stream_language: info.current.language,
              video_id: info.current.videoId ?? undefined,
            })
            refusedRef.current?.()
          },
          () => {},
        )
      }, SOUND_CHECK_MS)
    },
    [readMuted],
  )

  useEffect(() => () => clearTimeout(soundCheck.current), [])

  /**
   * Turns the sound on where the stream already stands, rather than starting
   * it over: it has been playing muted since the page loaded.
   *
   * The page only asks once the viewer has pressed something, so the browser
   * should allow sound from here on; the player may still be loading,
   * though, so the wish is kept in a ref and `onReady` applies it as well.
   */
  const applySound = useCallback(() => {
    const target = player.current
    if (!target || !wantsSound.current) return
    try {
      target.unMute()
      target.setVolume(100)
      // Autoplay the browser turned down still has to be started; a stream
      // already playing ignores this.
      target.playVideo()
      readMuted()
    } catch {
      // The player went away mid-switch; the next one picks the wish up.
      return
    }
    checkSound(target)
  }, [readMuted, checkSound])

  useEffect(() => {
    wantsSound.current = soundOn
    if (soundOn) applySound()
  }, [soundOn, applySound])

  // Watch for the viewer muting while the page wants sound.
  useEffect(() => {
    if (!soundOn) return
    const timer = setInterval(readMuted, MUTE_POLL_MS)
    return () => clearInterval(timer)
  }, [soundOn, readMuted])

  /** Sends the time watched so far; keeps counting if the video still plays. */
  const flush = () => {
    const stillPlaying = playingSince.current != null
    stopTimer()
    const seconds = Math.round(watchedMs.current / 1000)
    watchedMs.current = 0
    if (stillPlaying) startTimer()
    if (seconds < 1) return
    track('live_stream_watch', {
      wb_event_id: info.current.eventId,
      stream_language: info.current.language,
      video_id: info.current.videoId ?? undefined,
      seconds_watched: seconds,
      muted: muted.current,
    })
  }

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('pagehide', flush)
      // Switching video or language unmounts this player.
      stopTimer()
      flush()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Not a YouTube link: show it as before, without tracking.
  if (!videoId) return <VideoContent content={url} autoPlay={autoPlay} />

  return (
    // Pinned on a phone, so never more than half the screen: a landscape
    // phone would otherwise have no room left for the tabs. YouTube
    // letterboxes the picture inside the cap.
    <div className="aspect-video w-full overflow-hidden bg-black max-lg:max-h-[50dvh] max-lg:rounded-none lg:rounded-xl lg:border lg:border-[#ECECEC]">
      <YouTube
        videoId={videoId}
        title="Video"
        className="h-full w-full"
        iframeClassName="h-full w-full"
        opts={{
          width: '100%',
          height: '100%',
          playerVars: {
            playsinline: 1,
            ...(autoPlay ? { autoplay: 1, mute: 1 } : {}),
          },
        }}
        onReady={(e) => {
          player.current = e.target
          readMuted()
          // Joined before this player finished loading - switching stream or
          // language mounts a fresh one, which must come up out loud too.
          applySound()
        }}
        onPlay={() => {
          readMuted()
          if (!started.current) {
            started.current = true
            track('live_stream_play', {
              wb_event_id: info.current.eventId,
              stream_language: info.current.language,
              video_id: videoId,
              autoplay: autoPlay,
              muted: muted.current,
            })
          }
          startTimer()
        }}
        onPause={flush}
        onEnd={flush}
        onStateChange={(e) => {
          readMuted()
          if (e.data === BUFFERING) stopTimer()
        }}
      />
    </div>
  )
}
