import { useState } from 'react'
import { Play } from 'lucide-react'
import { getImageUrl, type ImageSet } from '@/types/image'
import { extractYouTubeId } from '@/lib/utils'
import { useWordedT } from './request-wording'

/**
 * The door onto a live event: a full-screen cover with a single button.
 *
 * It is the event's own face before the page behind it: what is being held,
 * when, and by whom, under one deliberate press that says the viewer means
 * to be in the room. It opens on every visit, and stands aside for the rest
 * of it.
 *
 * The ceremony is already running behind it: the stream itself plays as the
 * backdrop, blurred past reading, so the cover is a frosted window onto the
 * room rather than a picture of it. An event with no stream to show keeps
 * its own image there instead.
 *
 * Both are running from the moment the page loads, silently, as browsers
 * only let a page start a video that way. The press is the gesture they
 * were waiting for: the cover stands aside and the stream behind it comes
 * up out loud, already playing, with nothing to buffer.
 */
export default function JoinEventOverlay({
  title,
  subtitle,
  videoUrl,
  image,
  groupAvatarUrl,
  groupName,
  titleLang,
  titleFontClass,
  onJoin,
}: {
  title: string | undefined
  /** The date line, so the viewer knows what they are joining. */
  subtitle: string
  /** The stream the page will open on, played blurred behind the cover. */
  videoUrl?: string | null
  image: ImageSet | null | undefined
  groupAvatarUrl?: string | null
  groupName?: string | null
  titleLang: string
  titleFontClass: string
  onJoin: () => void
}) {
  const t = useWordedT()
  const backdrop = getImageUrl(image, 'original')
  // A stream the page cannot embed - a link to somewhere other than YouTube -
  // leaves the event's own image as the backdrop, as before, and so does a
  // viewer who has asked for less movement: a screen of it, behind what they
  // are trying to read, is the loudest motion the page has. Read once, as
  // the answer cannot change under a cover this short-lived.
  const stillness = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )[0]
  const videoId = videoUrl && !stillness ? extractYouTubeId(videoUrl) : null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('eventView.join.action')}
      // The whole screen, not the shell: `fixed` rather than `absolute` so
      // it escapes the shell's max width, and the two viewport units stated
      // outright so it is the screen's own height and width whatever box it
      // happens to be rendered inside.
      className="fixed inset-0 z-50 flex h-[100dvh] w-[100dvw] flex-col items-center justify-center overflow-hidden bg-[#1b1714] px-6 text-center"
    >
      {/* The backdrop: the stream where there is one, the event's image
          otherwise, both dimmed far enough to hold white text at any
          exposure — these are photographs, not art directed for this.

          The frame is sized to cover the screen the way `object-cover` would,
          which an iframe cannot do on its own: 16:9 taken from whichever side
          is the binding one, and never less than the screen. */}
      {videoId ? (
        <>
          <iframe
            // Silent, bare and untouchable: it is wallpaper, not a player.
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&controls=0&playsinline=1&disablekb=1&fs=0&rel=0&iv_load_policy=3&modestbranding=1`}
            title=""
            aria-hidden
            tabIndex={-1}
            allow="autoplay; encrypted-media"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[56.25vw] min-h-full w-[177.78vh] min-w-full -translate-x-1/2 -translate-y-1/2 scale-110 border-0 blur-md"
          />
          <div aria-hidden className="absolute inset-0 bg-[#1b1714]/75" />
        </>
      ) : (
        backdrop && (
          <>
            <img
              src={backdrop}
              alt=""
              aria-hidden
              className="absolute inset-0 h-full w-full scale-110 object-cover blur-sm"
            />
            <div aria-hidden className="absolute inset-0 bg-[#1b1714]/75" />
          </>
        )
      )}

      {/* Scrolls within the screen rather than being clipped by it: on a
          phone held sideways the stack is taller than the viewport, and the
          one thing that must never be cut off is the button.

          Three things, not five, and the space between them says so: who is
          holding this and what it is, then why, then the way in. The gaps
          close on a screen too short to spend them, where being whole beats
          being airy. */}
      <div className="relative flex max-h-full w-full max-w-md flex-col items-center overflow-y-auto py-12 [@media(max-height:700px)]:py-8">
        {groupAvatarUrl && (
          <img
            src={groupAvatarUrl}
            alt=""
            className="mb-7 size-16 rounded-full border border-white/20 object-cover [@media(max-height:700px)]:mb-5"
          />
        )}

        <div className="flex flex-col gap-2.5">
          {groupName && (
            <p className="text-sm font-medium text-white/60">{groupName}</p>
          )}
          {title && (
            <h1
              lang={titleLang}
              className={`text-balance text-[26px] font-semibold leading-[1.3] text-white ${titleFontClass}`}
            >
              {title}
            </h1>
          )}
          {subtitle && <p className="text-sm text-white/60">{subtitle}</p>}
        </div>

        {/* What the ceremony is for, and the first thing the page says. Set
            narrower than the stack: a short measure reads as a line to rest
            on rather than a paragraph to get through. */}
        <p className="mt-10 max-w-[21rem] text-balance text-[15px] italic leading-[1.75] text-white/70 [@media(max-height:700px)]:mt-7">
          {t('eventView.join.dedication')}
        </p>

        <button
          type="button"
          onClick={onJoin}
          autoFocus
          className="mt-11 flex w-full max-w-xs items-center justify-center gap-2 rounded-full bg-[#a9683f] px-6 py-4 text-base font-medium text-white transition-colors hover:bg-[#955833] [@media(max-height:700px)]:mt-8"
        >
          <Play className="size-5 fill-current" strokeWidth={0} />
          {t('eventView.join.action')}
        </button>
      </div>
    </div>
  )
}
