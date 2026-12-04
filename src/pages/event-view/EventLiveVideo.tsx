import { useEffect, useRef } from 'react'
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
 * without sound; the viewer unmutes from the player's own control.
 */
export default function EventLiveVideo({
  url,
  eventId,
  language,
  autoPlay = false,
}: {
  url: string
  eventId: string
  language: string
  autoPlay?: boolean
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

  const isMuted = (): boolean | undefined => {
    try {
      return player.current ? Boolean(player.current.isMuted()) : undefined
    } catch {
      return undefined
    }
  }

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
      muted: isMuted(),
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
    <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#ECECEC] bg-black">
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
        }}
        onPlay={() => {
          if (!started.current) {
            started.current = true
            track('live_stream_play', {
              wb_event_id: info.current.eventId,
              stream_language: info.current.language,
              video_id: videoId,
              autoplay: autoPlay,
              muted: isMuted(),
            })
          }
          startTimer()
        }}
        onPause={flush}
        onEnd={flush}
        onStateChange={(e) => {
          if (e.data === BUFFERING) stopTimer()
        }}
      />
    </div>
  )
}
