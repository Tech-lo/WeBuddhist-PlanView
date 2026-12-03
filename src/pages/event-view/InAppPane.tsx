import { useTranslation } from 'react-i18next'
import { Bell, Heart, Play } from 'lucide-react'
import { APP_STORE_URL, PLAY_STORE_URL, eventOpenUrl } from '@/lib/app-store'
import { useWordedT } from './request-wording'
import { track } from '@/lib/track'

/**
 * The third tab: what the space is, and the way into it.
 *
 * A pane rather than a link straight to a store — someone who already has the
 * app should land on this very event, and `webuddhist.com/open/events/<id>`
 * does that, opening the app when it is installed and picking the store when
 * it is not. The two store buttons below are for a visitor who would rather
 * choose.
 *
 * Laid out after the ceremony design: the space's mark, what it offers in
 * three lines, then the join.
 */
function InAppPane({
  eventId,
  spaceName,
  avatarUrl,
}: {
  eventId?: string | null
  spaceName?: string | null
  avatarUrl?: string | null
}) {
  const { t } = useTranslation()
  const wordedT = useWordedT()

  const name = spaceName?.trim()
  const heading = name
    ? t('eventView.inApp.titleNamed', { name })
    : t('eventView.inApp.title')
  const join = name
    ? t('eventView.inApp.joinNamed', { name })
    : t('eventView.inApp.join')

  const features = [
    { icon: Play, text: t('eventView.inApp.featureStream') },
    { icon: Heart, text: wordedT('eventView.inApp.featureRequests') },
    { icon: Bell, text: t('eventView.inApp.featureTexts') },
  ]

  // Text only, as the design has them: the official Play and App Store
  // badges are artwork with their own rules, and a hand-drawn icon beside
  // the words looks like neither.
  const stores = [
<<<<<<< HEAD
    { href: PLAY_STORE_URL, lead: t('footer.getItOn'), name: t('footer.googlePlay') },
    { href: APP_STORE_URL, lead: t('footer.downloadOnThe'), name: t('footer.appStore') },
=======
    {
      id: 'google_play',
      href: PLAY_STORE_URL,
      icon: <PlayStoreIcon className="h-6 w-6" />,
      lead: t('footer.getItOn'),
      name: t('footer.googlePlay'),
    },
    {
      id: 'app_store',
      href: APP_STORE_URL,
      icon: <AppleIcon className="h-6 w-6" />,
      lead: t('footer.downloadOnThe'),
      name: t('footer.appStore'),
    },
>>>>>>> be56aab1e9ed0d50ade4b06b98930b88f4bf68b8
  ]

  return (
    <section className="mx-auto flex w-full max-w-[420px] flex-col items-center px-2 pt-8 pb-6 text-center">
      {avatarUrl && (
        <img src={avatarUrl} alt="" className="size-[88px] rounded-full object-cover" />
      )}

      <h2 className="mt-6 text-[26px] font-semibold leading-tight text-[#222222]">
        {heading}
      </h2>
      <p className="mt-3 text-[15px] text-[#6b6560]">
        {t('eventView.inApp.subtitle')}
      </p>

      <ul className="mt-7 flex w-full flex-col gap-4 text-left">
        {features.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f8ece4]">
              {/* The design's thin copper glyphs, not a solid accent. */}
              <Icon className="size-[18px] stroke-[1.6] text-[#a9683f]" />
            </span>
            <span className="text-[15px] leading-snug text-[#222222]">{text}</span>
          </li>
        ))}
      </ul>

      <a
        href={eventOpenUrl(eventId)}
        target="_blank"
        rel="noopener noreferrer"
<<<<<<< HEAD
        className="mt-8 flex h-14 w-full items-center justify-center rounded-xl bg-[#f34645] px-4 text-[17px] font-semibold text-white transition-colors hover:bg-[#e03b3a] active:translate-y-px"
=======
        onClick={() => track('open_in_app_click', { event_id: eventId ?? undefined })}
        className="flex h-12 w-full items-center justify-center rounded-xl bg-[#f34645] px-4 text-base font-semibold text-white transition-colors hover:bg-[#e03b3a] active:translate-y-px"
>>>>>>> be56aab1e9ed0d50ade4b06b98930b88f4bf68b8
      >
        {join}
      </a>

<<<<<<< HEAD
      <p className="mt-6 text-[14px] text-[#6b6560]">
        {t('eventView.inApp.noApp')}
      </p>

      <div className="mt-3 flex w-full gap-3">
        {stores.map((store) => (
          <a
            key={store.name}
            href={store.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-14 flex-1 flex-col items-center justify-center rounded-xl border border-[#e8e6e3] px-2 leading-tight transition-colors hover:bg-[#fbfbfb]"
          >
            <span className="text-[11px] text-[#6b6560]">{store.lead}</span>
            <span className="text-[15px] font-semibold text-[#222222]">
              {store.name}
            </span>
          </a>
        ))}
=======
      <div className="flex w-full flex-col gap-2">
        <p className="text-sm text-[#6b6560]">{t('eventView.inApp.noApp')}</p>
        <div className="flex gap-2">
          {stores.map((store) => (
            <a
              key={store.name}
              href={store.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                track('app_store_click', { event_id: eventId ?? undefined, store: store.id })
              }
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#f0e4d2] px-3 py-2 text-left transition-colors hover:bg-[#fff4e3]"
            >
              {store.icon}
              <span className="flex flex-col leading-tight">
                <span className="text-[10px] uppercase text-[#6b6560]">
                  {store.lead}
                </span>
                <span className="text-sm font-medium text-[#222222]">
                  {store.name}
                </span>
              </span>
            </a>
          ))}
        </div>
>>>>>>> be56aab1e9ed0d50ade4b06b98930b88f4bf68b8
      </div>
    </section>
  )
}

export default InAppPane
