import { useTranslation } from 'react-i18next'
import { eventOpenUrl } from '@/lib/app-store'
import { cn } from '@/lib/utils'
import { track } from '@/lib/track'
import logo from '@/assets/icon/logo-mark.svg'

/**
 * The third tab: what the space is, and the way into it.
 *
 * A pane rather than a link straight to a store — someone who already has the
 * app should land on this very event, and `webuddhist.com/open/events/<id>`
 * does that, opening the app when it is installed and picking the store when
 * it is not. The two store buttons below are for a visitor who would rather
 * choose.
 *
 * Laid out after the ceremony design: the space's mark, the heading, then
 * the store buttons.
 */
function PlayMark() {
  return (
    <svg viewBox="0 0 20 22" className="size-6 shrink-0" aria-hidden="true">
      <polygon points="1,1 1,21 9,11" fill="#00a0ff" />
      <polygon points="1,1 13,7.67 9,11" fill="#00e176" />
      <polygon points="1,21 13,14.33 9,11" fill="#f43b52" />
      <polygon points="13,7.67 19,11 13,14.33 9,11" fill="#ffc400" />
    </svg>
  )
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="currentColor" aria-hidden="true">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  )
}

function InAppPane({
  eventId,
  spaceName,
  avatarUrl,
  compact = false,
}: {
  eventId?: string | null
  spaceName?: string | null
  avatarUrl?: string | null
  /** For the web view's side column: no tall minimum, tighter spacing. */
  compact?: boolean
}) {
  const { t } = useTranslation()

  const name = spaceName?.trim()
  const heading = name
    ? t('eventView.inApp.titleNamed', { name })
    : t('eventView.inApp.title')

  // Both buttons carry the deeplink: the app opens on this event when it is
  // installed, and the landing page sends the visitor to the right store when
  // it is not. Drawn after the stores' own dark badges, with the marks inline.
  const stores = [
    { id: 'google_play', icon: <PlayMark />, lead: t('footer.getItOn'), name: t('footer.googlePlay') },
    { id: 'app_store', icon: <AppleMark />, lead: t('footer.downloadOnThe'), name: t('footer.appStore') },
  ]

  return (
    <section
      className={cn(
        'mx-auto flex w-full max-w-[420px] flex-col items-center justify-center px-2 text-center',
        compact ? 'py-2' : 'min-h-[60vh] py-8',
      )}
    >
      {/* The space's mark always carries a small WeBuddhist logo at its
          corner, the way an avatar carries its presence dot. With no avatar
          the logo stands alone. */}
      <div className="relative size-[88px]">
        <img
          src={avatarUrl || logo}
          alt=""
          className="size-full rounded-full object-cover"
        />
        {avatarUrl && (
          <img
            src={logo}
            alt="WeBuddhist"
            className="absolute -right-0.5 -bottom-0.5 size-8 rounded-full border-2 border-white bg-white object-cover"
          />
        )}
      </div>

      <h2 className="mt-6 text-[26px] font-semibold leading-tight text-[#222222]">
        {heading}
      </h2>
      {/* Phone only: the web view's compact pane has no "from your phone". */}
      {!compact && (
        <p className="mt-3 text-[15px] text-[#6b6560]">
          {t('eventView.inApp.subtitle')}
        </p>
      )}

      <div className="mt-8 flex w-full gap-3">
        {stores.map((store) => (
          <a
            key={store.id}
            href={eventOpenUrl(eventId)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              track('app_store_click', { wb_event_id: eventId ?? undefined, store: store.id })
            }
            className="flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-black px-3 text-white transition-opacity hover:opacity-85 active:translate-y-px"
          >
            {store.icon}
            <span className="flex min-w-0 flex-col items-center text-center leading-none">
              <span className="text-[10px] font-medium uppercase tracking-wide">{store.lead}</span>
              <span className="mt-1 truncate text-[17px] font-semibold">{store.name}</span>
            </span>
          </a>
        ))}
      </div>
    </section>
  )
}

export default InAppPane
