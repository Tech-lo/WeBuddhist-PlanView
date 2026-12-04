import { Play } from 'lucide-react'
import { getImageUrl, type ImageSet } from '@/types/image'
import { useWordedT } from './request-wording'

/**
 * The door onto a live event: a full-screen cover with a single button.
 *
 * It is the event's own face before the page behind it: what is being held,
 * when, and by whom, under one deliberate press that says the viewer means
 * to be in the room. It opens on every visit, and stands aside for the rest
 * of it.
 *
 * The stream is already running behind it from the moment the page loads,
 * silently, as browsers only let a page start a video that way. The press is
 * the gesture it was waiting for: the cover stands aside and the stream comes
 * up out loud, already playing, with nothing to buffer.
 */
export default function JoinEventOverlay({
  title,
  subtitle,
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
  image: ImageSet | null | undefined
  groupAvatarUrl?: string | null
  groupName?: string | null
  titleLang: string
  titleFontClass: string
  onJoin: () => void
}) {
  const t = useWordedT()
  const backdrop = getImageUrl(image, 'original')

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
