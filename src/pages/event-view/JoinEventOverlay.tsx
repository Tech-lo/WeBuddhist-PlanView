import { useEffect, useRef, useState } from 'react'
import { DoorOpen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getImageUrl, type ImageSet } from '@/types/image'
import { useWordedT } from './request-wording'

/**
 * The door onto a live event: a full-screen cover with a single button.
 *
 * It carries the event's name and the way in, and nothing else: a door is
 * not where the programme is read. One deliberate press says the viewer
 * means to be in the room. It opens on every visit, and stands aside for
 * the rest of it.
 *
 * The stream is already running behind it from the moment the page loads,
 * silently, as browsers only let a page start a video that way. The press is
 * the gesture it was waiting for: the cover stands aside and the stream comes
 * up out loud, already playing, with nothing to buffer.
 */
/** Up to two leading letters of the space's name. */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export default function JoinEventOverlay({
  title,
  image,
  groupAvatarUrl,
  groupName,
  titleLang,
  titleFontClass,
  onJoin,
  onExited,
}: {
  title: string | undefined
  image: ImageSet | null | undefined
  groupAvatarUrl?: string | null
  groupName?: string | null
  titleLang: string
  titleFontClass: string
  /** The press itself, on the spot: this is the gesture the sound waits on. */
  onJoin: () => void
  /** The cover has finished leaving and can be taken off the page. */
  onExited: () => void
}) {
  const t = useWordedT()
  const backdrop = getImageUrl(image, 'original')

  /**
   * The door opening: the cover lifts away as the event comes up behind it.
   *
   * `onJoin` fires on the press, not at the end — the sound and the stream
   * are what the press was for, and holding them back for half a second to
   * be tidy would be felt. Only the cover's own removal waits for the
   * animation, which a timer drives rather than `transitionend`: under
   * `prefers-reduced-motion` there is no transition to end, and a cover that
   * never leaves is worse than one that leaves abruptly.
   */
  const [leaving, setLeaving] = useState(false)
  const timer = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (timer.current != null) window.clearTimeout(timer.current)
    },
    [],
  )

  const enter = () => {
    if (leaving) return
    setLeaving(true)
    onJoin()
    const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    timer.current = window.setTimeout(onExited, instant ? 0 : 520)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('eventView.join.action')}
      // The whole screen, not the shell: `fixed` rather than `absolute` so
      // it escapes the shell's max width, and the two viewport units stated
      // outright so it is the screen's own height and width whatever box it
      // happens to be rendered inside.
      className={cn(
        'fixed inset-0 z-50 flex h-[100dvh] w-[100dvw] flex-col items-center justify-center overflow-hidden bg-[#1b1714] px-6 text-center',
        // Lifting away, not blinking out: it drifts very slightly towards
        // the viewer as it goes, which reads as a cover being taken off
        // rather than a layer being switched off.
        'transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none',
        leaving ? 'pointer-events-none scale-[1.04] opacity-0' : 'scale-100 opacity-100',
      )}
    >
      {/* The event's own image, dimmed far enough to hold white text at any
          exposure — these are photographs, not art directed for this. */}
      {backdrop && (
        <>
          <img
            src={backdrop}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full scale-110 object-cover blur-sm"
          />
          <div aria-hidden className="absolute inset-0 bg-[#1b1714]/75" />
        </>
      )}

      {/* Scrolls within the screen rather than being clipped by it: on a
          phone held sideways the stack is taller than the viewport, and the
          one thing that must never be cut off is the button.

          Two things only - the name of what this is, and the way into it -
          with the whole screen between them. The gap closes on a screen too
          short to spend it, where being whole beats being airy. */}
      <div className="relative flex max-h-full w-full max-w-md flex-col items-center overflow-y-auto py-12 [@media(max-height:700px)]:py-8">
        {/* The space's own mark, drawn large: this is a link someone was
            handed, and whose room they are being asked into is the first
            thing to answer. Its initials stand in where a space never set
            an avatar, so the screen does not open on a gap. */}
        {groupAvatarUrl ? (
          <img
            src={groupAvatarUrl}
            alt=""
            className="mb-8 size-36 shrink-0 rounded-full border-2 border-white/20 object-cover shadow-xl sm:size-44 [@media(max-height:700px)]:mb-6 [@media(max-height:700px)]:size-28"
          />
        ) : (
          groupName && (
            <span
              aria-hidden
              className="mb-8 flex size-36 shrink-0 items-center justify-center rounded-full border-2 border-white/20 bg-white/10 text-5xl font-semibold text-white/90 shadow-xl sm:size-44 [@media(max-height:700px)]:mb-6 [@media(max-height:700px)]:size-28 [@media(max-height:700px)]:text-4xl"
            >
              {initials(groupName)}
            </span>
          )
        )}

        {title && (
          <h1
            lang={titleLang}
            className={`text-balance text-[30px] font-semibold leading-[1.25] text-white [@media(max-height:700px)]:text-[26px] ${titleFontClass}`}
          >
            {title}
          </h1>
        )}

        {/* The way in, said as what it is. The door is the whole point of
            the screen, so it is drawn at the size of one rather than tucked
            into the label beside it. */}
        <button
          type="button"
          onClick={enter}
          autoFocus
          className="mt-12 flex w-full max-w-xs items-center justify-center gap-3 rounded-full bg-[#a9683f] px-6 py-4 text-[17px] font-medium text-white transition-colors hover:bg-[#955833] [@media(max-height:700px)]:mt-8"
        >
          <DoorOpen className="size-7 shrink-0" strokeWidth={1.75} />
          {t('eventView.join.action')}
        </button>
      </div>
    </div>
  )
}
