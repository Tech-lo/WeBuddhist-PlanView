import { useCallback, useEffect, useRef } from 'react'
import YouTube, { type YouTubePlayer } from 'react-youtube'
import { extractYouTubeId } from '@/lib/utils'
import { track } from '@/lib/track'
import VideoContent from '@/pages/plan-view/micro-components/subtask/Video-Content'

// YouTube player states (YT.PlayerState).
const BUFFERING = 3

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
 * without sound, so the stream is already running and buffered behind the
 * join cover. `soundOn` turns it up where it stands: joining is a press, and
 * a press is the gesture the browser was waiting for.
 */
export default function EventLiveVideo({
  url,
  eventId,
  language,
  autoPlay = false,
  soundOn = false,
  expanded = false,
}: {
  url: string
  eventId: string
  language: string
  autoPlay?: boolean
  /** The viewer has joined the event, so the stream plays out loud. */
  soundOn?: boolean
  /** Filling the screen (Expand): the frame takes all of its box instead of
   * a 16:9 slot, and YouTube letterboxes inside it. */
  expanded?: boolean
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
  const readMuted = useCallback(() => {
    const target = player.current
    if (!target) return
    Promise.resolve(target.isMuted()).then(
      (value) => {
        muted.current = Boolean(value)
      },
      () => {},
    )
  }, [])

  /**
   * Turns the sound on where the stream already stands, rather than starting
   * it over: it has been playing muted since the page loaded.
   *
   * Joining is a click, so the document has been activated and the browser
   * allows sound from here on; the player may still be loading, though, so
   * the wish is kept in a ref and `onReady` applies it as well.
   */
  const wantsSound = useRef(soundOn)
  const applySound = useCallback(() => {
    const target = player.current
    if (!target || !wantsSound.current) return
    try {
      target.unMute()
      target.setVolume(100)
      // Autoplay the browser turned down, or a stream paused while the cover
      // was up, still has to be started; one already playing ignores this.
      target.playVideo()
      readMuted()
    } catch {
      // The player went away mid-switch; the next one picks the wish up.
    }
  }, [readMuted])

  useEffect(() => {
    wantsSound.current = soundOn
    if (soundOn) applySound()
  }, [soundOn, applySound])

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
    <div
      className={
        expanded
          ? 'h-full w-full bg-black'
          : // Pinned on a phone, so never more than half the screen: a
            // landscape phone would otherwise have no room left for the
            // tabs. YouTube letterboxes the picture inside the cap.
            'aspect-video w-full overflow-hidden bg-black max-lg:max-h-[50dvh] max-lg:rounded-none lg:rounded-xl lg:border lg:border-[#ECECEC]'
      }
    >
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
