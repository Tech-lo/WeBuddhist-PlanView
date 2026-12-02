import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { format, parseISO } from 'date-fns'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Calendar, Clock, ExternalLink, Languages, MapPin, Users } from 'lucide-react'
import api from '@/lib/api'
import Header from '@/components/ui/molecules/header'
import { Badge } from '@/components/ui/atom/badge'
import { Button } from '@/components/ui/atom/button'
import { contentLanguageFontClass } from '@/components/ui/molecules/ContentLanguageSelect'
import LanguageSwitcher from '@/components/ui/molecules/LanguageSwitcher'
import { ErrorState } from '@/pages/plan-view/micro-components/Error'
import VideoContent from '@/pages/plan-view/micro-components/subtask/Video-Content'
import { LANG_QUERY_PARAM, parseAppLanguage } from '@/i18n/locale-utils'
import { nativeLanguageName } from '@/i18n/language-names'
import { useDateLocale } from '@/i18n/use-date-locale'
import { useLocale } from '@/i18n/use-locale'
import { getImageUrl } from '@/types/image'
import type { EventDetail, EventMetadataItem, EventYoutube } from '@/types/event'
import type { PrayerLanguage } from '@/types/prayer-request'
import PrayerRequests from './PrayerRequests'
import SpacePosts from './SpacePosts'
import { RequestWordingProvider, wordingForTradition } from './request-wording'

// Fetched without `language`: passing it makes the backend drop videos in
// other languages, which the live-video language picker needs. Metadata and
// links are localized client-side instead.
const fetchEventById = async (eventId: string): Promise<EventDetail> => {
  const { data } = await api.get<EventDetail>(`/api/v1/events/${eventId}`)
  return data
}

// The backend returns language codes uppercase (e.g. "EN").
const sameLang = (a: string | undefined, b: string) =>
  (a ?? '').toLowerCase() === b.toLowerCase()

/** The event's name and description in `language`, else English, else
 * whatever the event has — a title has to render. */
function pickMetadata(
  metadata: EventDetail['metadata'],
  language: string,
): EventMetadataItem | undefined {
  if (!metadata) return undefined
  if (!Array.isArray(metadata)) return metadata
  return (
    metadata.find((m) => sameLang(m.language, language)) ??
    metadata.find((m) => sameLang(m.language, 'en')) ??
    metadata[0]
  )
}

function byLanguage<T extends { language: string; display_order: number }>(
  items: T[] | undefined,
  language: string,
): T[] {
  if (!items?.length) return []
  const matching = items.filter((i) => sameLang(i.language, language))
  return [...(matching.length ? matching : items)].sort(
    (a, b) => a.display_order - b.display_order,
  )
}

const markdownClassName =
  'text-[#3D3D3A] leading-relaxed [&_p:not(:last-child)]:mb-4 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:font-semibold [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-blue-600 [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-[#ECECEC] [&_blockquote]:pl-4 [&_blockquote]:italic [&_pre]:mb-4 [&_pre]:overflow-x-auto [&_pre]:rounded-sm [&_pre]:bg-[#fbfbfb] [&_pre]:p-3 [&_code]:rounded-sm [&_code]:bg-[#fbfbfb] [&_code]:px-1 [&_hr]:my-4 [&_img]:rounded-lg'

function EventDescription({
  text,
  fontClass,
  lang,
}: {
  text: string
  fontClass: string
  lang?: string
}) {
  return (
    <div lang={lang} className={`${markdownClassName} ${fontClass}`}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  )
}

/** Distinct video languages in display order, lowercased (backend sends "EN"). */
function videoLanguages(videos: EventYoutube[] | undefined): string[] {
  return [...new Set(
    [...(videos ?? [])]
      .sort((a, b) => a.display_order - b.display_order)
      .map((v) => v.language.toLowerCase()),
  )]
}

/**
 * The stream language shown: the viewer's own pick, else a stream in the
 * interface language, else English, else the first one the event has.
 *
 * `preferred` only seeds the initial choice. Once the viewer picks a stream
 * language it stands on its own, and changing the interface language does
 * not move them off it — the page follows the stream, not the other way
 * round (see `handleVideoLanguageChange`).
 */
function resolveVideoLanguage(
  languages: string[],
  selected: string | undefined,
  preferred?: string,
) {
  if (selected && languages.includes(selected)) return selected
  if (preferred && languages.includes(preferred)) return preferred
  return languages.includes('en') ? 'en' : languages[0]
}

/** Prayer requests are translated into every site language; the backend reads
 * a code it has no translations for as English. */
function toPrayerLanguage(language: string | undefined): PrayerLanguage {
  return (language ?? '').trim().toUpperCase() || 'EN'
}

function LiveVideo({
  videos,
  selectedLanguage,
  onLanguageChange,
  uiLanguage,
}: {
  videos: EventYoutube[]
  selectedLanguage: string | undefined
  onLanguageChange: (language: string) => void
  /** Seeds the first stream pick only; after that the stream leads, and
   * picking one switches the interface into its language. */
  uiLanguage: string
}) {
  const { t } = useTranslation()

  const languages = videoLanguages(videos)
  const [selectedVideoId, setSelectedVideoId] = useState<string>()

  const language = resolveVideoLanguage(languages, selectedLanguage, uiLanguage)
  const languageVideos = videos
    .filter((v) => sameLang(v.language, language))
    .sort((a, b) => a.display_order - b.display_order)
  const current =
    languageVideos.find((v) => v.id === selectedVideoId) ?? languageVideos[0]

  if (!current) return null

  return (
    <div className="flex flex-col gap-3">
      <VideoContent key={current.id} content={current.url} />

      <div className="flex flex-wrap items-center gap-2">
        {languages.length > 1 && (
          <>
          <span className="text-sm text-muted-foreground">
            {t('eventView.videoLanguage')}
          </span>
          {languages.map((lng) => (
            <Button
              key={lng}
              size="sm"
              variant={lng === language ? 'default' : 'outline'}
              aria-pressed={lng === language}
              onClick={() => {
                onLanguageChange(lng)
                setSelectedVideoId(undefined)
              }}
            >
              <span lang={lng} className={contentLanguageFontClass(lng)}>
                {nativeLanguageName(lng)}
              </span>
            </Button>
          ))}
          </>
        )}
        <a
          href="https://webuddhist.com"
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto text-sm font-medium text-[#3D3D3A] underline-offset-4 hover:underline shrink-0"
        >
          {t('common.continueOnWeBuddhist')}
        </a>
      </div>

      {/* Several videos in the same language: let the viewer switch between them. */}
      {languageVideos.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {languageVideos.map((video, index) => (
            <Button
              key={video.id}
              size="sm"
              variant={video.id === current.id ? 'secondary' : 'ghost'}
              aria-pressed={video.id === current.id}
              onClick={() => setSelectedVideoId(video.id)}
            >
              {video.label || t('eventView.videoFallback', { index: index + 1 })}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

const EventView = () => {
  const { t } = useTranslation()
  const { eventId } = useParams<{ eventId: string }>()
  const [params] = useSearchParams()
  const language = parseAppLanguage(params.get(LANG_QUERY_PARAM)) ?? 'en'
  const dateLocale = useDateLocale()
  const { setLocale } = useLocale()
  const [videoLanguage, setVideoLanguage] = useState<string>()

  /**
   * Picking a stream language switches the whole page into it, so the viewer
   * reads the event — and posts prayer requests — in the language they are
   * listening in. Only an explicit pick syncs: the stream the page opens on
   * already prefers the interface language, and falling back to English
   * there must not drag the interface along with it.
   *
   * A stream language the platform does not serve leaves the interface where
   * it is, since there is nothing to switch it to.
   */
  const handleVideoLanguageChange = (streamLanguage: string) => {
    setVideoLanguage(streamLanguage)
    const uiLanguage = parseAppLanguage(streamLanguage)
    if (uiLanguage) setLocale(uiLanguage)
  }

  const { data, isLoading, error } = useQuery({
    queryKey: ['event', eventId],
    queryFn: () => fetchEventById(eventId!),
    enabled: !!eventId,
    retry: false,
    refetchOnWindowFocus: false,
  })

  // The event's own content — title, description, prayer requests — follows
  // the interface language, which a stream pick also moves: someone
  // switching to the Tibetan stream reads the page in Tibetan too.
  const contentLanguage = language
  const prayerLanguage = toPrayerLanguage(contentLanguage)

  const meta = data ? pickMetadata(data.metadata, contentLanguage) : undefined
  // The font and the `lang` attribute follow the text that is actually shown:
  // a Tibetan stream whose metadata exists only in English must not be set in
  // the Tibetan face.
  const metaLang = (meta?.language ?? contentLanguage).toLowerCase()
  const fontClass = contentLanguageFontClass(metaLang)
  // `image_url` is a raw storage key, so only the presigned `image` set is usable.
  const imageSrc = getImageUrl(data?.image, 'original')
  const links = byLanguage(data?.links, language)

  const formatDate = (iso: string) => format(parseISO(iso), 'PPP', { locale: dateLocale })
  const dateRange = data
    ? data.is_one_day
      ? formatDate(data.occurrence_date ?? data.start_date)
      : `${formatDate(data.start_date)} – ${formatDate(data.end_date)}`
    : ''
  const timeRange =
    data?.start_time &&
    [data.start_time, data.end_time].filter(Boolean).join(' – ') +
      (data.timezone ? ` (${data.timezone})` : '')

  return (
    <main className="max-w-[720px] lg:max-w-[1120px] mx-auto flex flex-col gap-4 pb-10">
      <Header />

      {/* The interface language, chosen from every language the platform
          serves. The stream language is its own control, under the video. */}
      <div className="flex items-center justify-end gap-2 px-4">
        <Languages className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <LanguageSwitcher className="w-fit" />
      </div>

      {isLoading && (
        <p className="px-4 text-muted-foreground">{t('eventView.loading')}</p>
      )}

      {error && (
        <div className="px-4 py-8">
          <ErrorState error={error as Error} />
        </div>
      )}

      {data && (
        // Desktop: details left, prayer requests in a sticky sidebar on the right.
        // Mobile: a single column, prayer requests after the details.
        <div className="px-4 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section className="flex flex-col gap-6">
          {/* The live video takes the top spot; the event image is the fallback. */}
          {data.youtube?.length ? (
            <LiveVideo
              videos={data.youtube}
              selectedLanguage={videoLanguage}
              onLanguageChange={handleVideoLanguageChange}
              uiLanguage={language}
            />
          ) : imageSrc && (
            <div className="w-full h-48 md:h-72 overflow-hidden rounded-lg">
              <img
                src={imageSrc}
                alt={meta?.name ?? ''}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="flex flex-col gap-3">
            {data.group_name && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                {data.group_avatar_url && (
                  <img
                    src={data.group_avatar_url}
                    alt=""
                    className="h-6 w-6 rounded-full object-cover"
                  />
                )}
                <span>{data.group_name}</span>
              </div>
            )}

            <h1
              lang={metaLang}
              className={`text-2xl font-semibold text-[#3D3D3A] ${fontClass}`}
            >
              {meta?.name}
            </h1>

            {meta?.description && (
              <EventDescription
                text={meta.description}
                fontClass={fontClass}
                lang={metaLang}
              />
            )}

            {data.is_recurring && (
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{t('eventView.recurring')}</Badge>
              </div>
            )}

            <ul className="flex flex-col gap-2 text-sm text-[#3D3D3A]">
              <li className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span>{dateRange}</span>
              </li>
              {timeRange && (
                <li className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span>{timeRange}</span>
                </li>
              )}
              {data.location?.name && (
                <li className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  {data.location.latitude != null && data.location.longitude != null ? (
                    <a
                      href={`https://www.google.com/maps?q=${data.location.latitude},${data.location.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-4"
                    >
                      {data.location.name}
                    </a>
                  ) : (
                    <span>{data.location.name}</span>
                  )}
                </li>
              )}
              {!!data.participant_count && (
                <li className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {t('eventView.participants', { count: data.participant_count })}
                  </span>
                </li>
              )}
            </ul>
          </div>

          {links.length > 0 && (
            <div className="flex flex-col gap-2">
              <h2 className="text-lg font-medium text-[#3D3D3A]">
                {t('eventView.links')}
              </h2>
              {links.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm underline underline-offset-4 break-all"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" />
                  {link.label ?? link.url}
                </a>
              ))}
            </div>
          )}

          {/* The space's own posts, below the event itself. */}
          <SpacePosts groupId={data.group_id} groupName={data.group_name} />
        </section>

        {/* Prayer or blessing requests, whichever the space's tradition
            asks for. */}
        <aside className="lg:sticky lg:top-6">
          <RequestWordingProvider
            value={wordingForTradition(data.group_tradition?.code)}
          >
            <PrayerRequests eventId={data.id} language={prayerLanguage} />
          </RequestWordingProvider>
        </aside>
        </div>
      )}
    </main>
  )
}

export default EventView
