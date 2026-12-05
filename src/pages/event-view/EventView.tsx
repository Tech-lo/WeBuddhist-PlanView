import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { format, parseISO } from 'date-fns'
import { Calendar, Clock, ExternalLink, Globe, Loader2, MapPin, Play, Users } from 'lucide-react'
import api from '@/lib/api'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/atom/badge'
import { contentLanguageFontClass } from '@/components/ui/molecules/ContentLanguageSelect'
import { ErrorState } from '@/pages/plan-view/micro-components/Error'
import { track } from '@/lib/track'
import EventLiveVideo from './EventLiveVideo'
import JoinEventOverlay from './JoinEventOverlay'
import { LANG_QUERY_PARAM, parseAppLanguage } from '@/i18n/locale-utils'
import { nativeLanguageName } from '@/i18n/language-names'
import { useDateLocale } from '@/i18n/use-date-locale'
import { useLocale } from '@/i18n/use-locale'
import { getImageUrl } from '@/types/image'
import type { EventDetail, EventMetadataItem, EventYoutube } from '@/types/event'
import type { PrayerLanguage } from '@/types/prayer-request'
import PrayerRequests from './PrayerRequests'
import SpacePosts from './SpacePosts'
import EventBottomNav, { type EventTab } from './EventBottomNav'
import InAppPane from './InAppPane'
import parittaOffering from '@/assets/images/paritta-offering.webp'
import { SHOW_GET_APP } from '@/lib/app-store'
import EventShareButton from './EventShareButton'
import ChantSheet from './ChantSheet'
import type {
  PrayerRequest,
  PrayerRequestsResponse,
} from '@/types/prayer-request'
import type { InfiniteData } from '@tanstack/react-query'
import { fallbackMantra } from './floating-mantra'
import IdentityDialog from './IdentityDialog'
import { useAuth } from '@/auth/AuthContext'
import { useVisibleFrame } from './use-visible-frame'
import {
  RequestWordingProvider,
  useWordedT,
  wordingForTradition,
} from './request-wording'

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

const MarkdownDescription = lazy(() => import('./EventDescription'))

/**
 * The description, as Markdown once the renderer has arrived and as plain
 * text until then.
 *
 * The fallback is the same words in the same place, so nothing moves when
 * the renderer lands — only the headings and lists take their shape.
 */
function EventDescription({
  text,
  fontClass,
  lang,
}: {
  text: string
  fontClass: string
  lang?: string
}) {
  const className = `${markdownClassName} ${fontClass}`
  return (
    <Suspense
      fallback={
        <div lang={lang} className={className}>
          <p className="whitespace-pre-line">{text}</p>
        </div>
      }
    >
      <MarkdownDescription text={text} className={className} lang={lang} />
    </Suspense>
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

/** Each stream numbered within its own language, for a stream with no label
 * of its own. */
function labelledVideos(videos: EventYoutube[]) {
  const ordered = [...videos].sort((a, b) => a.display_order - b.display_order)
  const seen = new Map<string, number>()
  return ordered.map((video) => {
    const language = video.language.toLowerCase()
    const index = (seen.get(language) ?? 0) + 1
    seen.set(language, index)
    return { video, language, index }
  })
}

function LiveVideo({
  eventId,
  videos,
  selectedLanguage,
  onLanguageChange,
  uiLanguage,
  soundOn,
}: {
  eventId: string
  videos: EventYoutube[]
  selectedLanguage: string | undefined
  onLanguageChange: (language: string) => void
  /** Seeds the first stream pick only; after that the stream leads, and
   * picking one switches the interface into its language. */
  uiLanguage: string
  /** The viewer has joined, so the stream plays out loud. */
  soundOn: boolean
}) {
  const { t } = useTranslation()

  const languages = videoLanguages(videos)
  const [selectedVideoId, setSelectedVideoId] = useState<string>()

  const language = resolveVideoLanguage(languages, selectedLanguage, uiLanguage)
  const entries = labelledVideos(videos)
  // The viewer's own pick stands; otherwise the first stream in the language
  // resolved above, which already falls back to English or the first stream
  // when the interface language has none.
  const current =
    entries.find((e) => e.video.id === selectedVideoId) ??
    entries.find((e) => e.language === language)

  // One link per language, not one per stream: a language with more than one
  // stream behind it is still a single choice here, its first stream by
  // display order.
  const languageEntries = (() => {
    const byLanguage = new Map<string, (typeof entries)[number]>()
    for (const entry of entries) {
      if (!byLanguage.has(entry.language)) byLanguage.set(entry.language, entry)
    }
    return [...byLanguage.values()]
  })()

  /**
   * Whether the language row has more to scroll to on either side, so the
   * edge fades below only show where they are true: a phone's scrollbar is
   * usually invisible, so without this the row's one line would not read as
   * scrollable at all.
   */
  const languageScroll = useRef<HTMLDivElement>(null)
  const [languageScrollEdges, setLanguageScrollEdges] = useState({ left: false, right: false })
  const updateLanguageScrollEdges = () => {
    const el = languageScroll.current
    if (!el) return
    setLanguageScrollEdges({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    })
  }
  useEffect(() => {
    updateLanguageScrollEdges()
    window.addEventListener('resize', updateLanguageScrollEdges)
    return () => window.removeEventListener('resize', updateLanguageScrollEdges)
  }, [languageEntries.length])

  if (!current) return null

  /** Play `video`, and take the page's language with it. */
  const pickStream = (video: EventYoutube, lng: string) => {
    if (lng !== current.language) {
      track('stream_language_change', {
        wb_event_id: eventId,
        stream_language: lng,
        previous_language: current.language,
      })
    }
    setSelectedVideoId(video.id)
    onLanguageChange(lng)
  }

  return (
    <div className="flex flex-col gap-3">
      <EventLiveVideo
        key={current.video.id}
        url={current.video.url}
        eventId={eventId}
        language={current.language}
        autoPlay
        soundOn={soundOn}
      />

      {/* The stream picker and the per-language picker are the same
          control: one link per language the event streams in, all on one
          line — a phone scrolls it sideways rather than wrapping or
          hiding it behind a menu, same as the wide screen. */}
      {languageEntries.length > 1 ? (
        <div className="relative">
          <div
            ref={languageScroll}
            onScroll={updateLanguageScrollEdges}
            className="flex items-center gap-2 overflow-x-auto max-lg:px-4"
          >
            <Globe className="size-5 shrink-0 text-[#222222]" aria-hidden="true" />
            <span className="sr-only">{t('eventView.videoLanguage')}</span>

            {languageEntries.map(({ video, language: lng }) => {
              const on = lng === current.language
              return (
                <button
                  key={lng}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pickStream(video, lng)}
                  className={cn(
                    'flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm transition-colors',
                    on
                      ? 'bg-[#1a1a1a] font-semibold text-white'
                      : 'border border-[#e8e6e3] bg-white text-[#222222] hover:bg-[#fbfbfb]',
                  )}
                >
                  <span lang={lng} className={contentLanguageFontClass(lng)}>
                    {nativeLanguageName(lng)}
                  </span>
                </button>
              )
            })}
          </div>

          {/* A scrollbar alone (thin, often invisible on a phone until it
              is already moving) does not say a one-line row has more to
              it. A fade at whichever edge still has something past it
              does, and clears once that edge is reached. */}
          {languageScrollEdges.left && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background to-transparent"
            />
          )}
          {languageScrollEdges.right && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent"
            />
          )}
        </div>
      ) : (
        // Nothing to choose between, so no control at either width — but
        // the one stream still says which language it is in.
        <div className="flex items-center gap-2 max-lg:px-4">
          <Globe className="size-5 shrink-0 text-[#222222]" aria-hidden="true" />
          <span className="sr-only">{t('eventView.videoLanguage')}</span>
          <span
            lang={current.language}
            className={`text-sm text-[#6b6560] ${contentLanguageFontClass(current.language)}`}
          >
            {nativeLanguageName(current.language)}
          </span>
        </div>
      )}
    </div>
  )
}

/**
 * "Chant for N requests", the way out of a set of ticked requests.
 *
 * Rendered in two places, because the foot of the requests differs by
 * breakpoint: on a phone the requests fill the shell and the bar belongs in
 * the shell's bottom stack, above the nav; on a wide screen the requests are
 * a column of their own beside the event, and a bar across the whole shell
 * would be a control sitting under the event it has nothing to do with.
 */
function ChantButton({
  count,
  onClick,
}: {
  count: number
  onClick: () => void
}) {
  // Worded by the space's tradition: a paritta space chants, everywhere
  // else prays. Rendered inside the provider, so the context is in reach.
  const t = useWordedT()
  return (
    <button
      type="button"
      onClick={onClick}
      className="mx-auto flex w-full max-w-[420px] items-center justify-center gap-2 rounded-full bg-[#a9683f] px-6 py-3.5 text-[17px] font-semibold text-white transition-colors hover:bg-[#95592f] active:translate-y-px"
    >
      <Play className="size-5 fill-current" strokeWidth={0} />
      {t('prayerRequests.chantForRequests', { count })}
    </button>
  )
}

const EventView = () => {
  const { t, i18n } = useTranslation()
  const { eventId } = useParams<{ eventId: string }>()
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  /**
   * The language this page is read in: what the event's own text is asked
   * for, and what the requests are translated into.
   *
   * A link's `?lang=` wins — a shared link shows what it was shared as. With
   * none, the viewer's last pick stands: i18next's detector already stores
   * it under `webuddhist-locale` (see `src/i18n/index.ts`, `caches:
   * ['localStorage']`) and has read it back into `i18n.language` by the time
   * this renders, so the globes' choice survives closing the tab without a
   * second copy of it kept here. English only when there is neither.
   */
  const language =
    parseAppLanguage(params.get(LANG_QUERY_PARAM)) ??
    parseAppLanguage(i18n.language) ??
    'en'
  const dateLocale = useDateLocale()
  const { setLocale } = useLocale()
  const [videoLanguage, setVideoLanguage] = useState<string>()
  // Narrow screens show one pane at a time, switched from the bottom bar;
  // from `lg` up they are all on screen and this is ignored. The stream is
  // the base page and opens first: the video lives in that pane and nowhere
  // else, so opening anywhere else would be arriving at a live ceremony with
  // no ceremony.
  //
  // The pane is in the URL (`?tab=paritta`) so the phone's back button steps
  // from the requests to the stream instead of leaving the event; on the
  // stream it behaves as usual.
  const tabParam = params.get('tab')
  const tab: EventTab = tabParam === 'paritta' || tabParam === 'app' ? tabParam : 'live'

  /**
   * Requests ticked for a chant (sample.md 2 and 6).
   *
   * Held here rather than in PrayerRequests because the "Chant for N
   * requests" bar belongs in the shell's flow, directly above the bottom
   * nav. Positioned inside the requests panel it landed against whichever
   * ancestor happened to be positioned — the sticky aside on a wide screen,
   * the panel itself on a phone — so it was clipped by the nav or pushed
   * off-screen entirely.
   */
  const [chantSelection, setChantSelection] = useState<Map<string, PrayerRequest>>(
    new Map(),
  )
  /** "Select a Paritta" is open over the page. */
  const [chantOpen, setChantOpen] = useState(false)

  /**
   * The viewer has pressed through the join overlay, so the stream may play
   * out loud. Starts false on every visit: the permission it stands for is
   * the browser's, granted by that press, and a reload does not inherit it.
   */
  const [joined, setJoined] = useState(false)

  /**
   * The cover has finished lifting and is off the page.
   *
   * Separate from `joined` because the two happen at different moments: the
   * sound starts on the press, while the cover is still on its way out, so
   * the event is already running when it is uncovered rather than starting
   * from silence once it has gone.
   */
  const [uncovered, setUncovered] = useState(false)

  const { hasIdentity } = useAuth()
  const queryClient = useQueryClient()

  /**
   * The words that float up on a Sādhu, the same ones the request cards
   * use: the event's own mantra, else the built-in one for the UI language.
   *
   * Read from the cache the requests list already filled rather than
   * fetched again — that query is keyed by viewer, which only the list
   * knows. Called while the chant screen is rendering, by which point the
   * list has long since loaded; a plain read, so it needs no memo.
   */
  const resolveMantraText = () => {
    const cached = queryClient.getQueriesData<InfiniteData<PrayerRequestsResponse>>(
      { queryKey: ['eventPrayerRequests', eventId] },
    )
    const mantra = cached
      .map(([, value]) => value?.pages?.[0]?.mantra)
      .find((entry) => entry?.pronunciation?.trim() || entry?.mantra?.trim())
    return (
      mantra?.pronunciation?.trim() ||
      mantra?.mantra?.trim() ||
      fallbackMantra(i18n.language)
    )
  }
  const [identityOpen, setIdentityOpen] = useState(false)
  const afterIdentity = useRef<(() => void) | null>(null)
  const requireIdentity = (then: () => void) => {
    afterIdentity.current = then
    setIdentityOpen(true)
  }
  const toggleChantSelection = (request: PrayerRequest) =>
    setChantSelection((current) => {
      const next = new Map(current)
      if (!next.delete(request.id)) next.set(request.id, request)
      return next
    })

  const openChant = () => {
    track('chant_sheet_open', {
      wb_event_id: eventId,
      requests: chantSelection.size,
    })
    setChantOpen(true)
  }

  /** Leaving the chant flow drops the ticks, so the page is back to rest. */
  const closeChant = () => {
    setChantOpen(false)
    setChantSelection(new Map())
  }

  /**
   * Switching panes from the foot bar, wherever it is drawn. The paritta
   * sheet is drawn over the page with the bar beneath it, so a tap there is
   * also the way out of it - the same way out its own back arrow is.
   */
  const goToTab = (next: EventTab) => {
    if (next !== tab) {
      track('event_tab_open', { wb_event_id: eventId, tab: next })
    }
    closeChant()
    if (next === tab) return
    if (next === 'live') {
      // Back to the base page. If this visit pushed the pane on top of it,
      // step back so the history does not grow a loop of live > paritta >
      // live; otherwise (arrived straight on a pane's link) replace it.
      if (location.state?.pushedFromLive) navigate(-1)
      else
        setParams(
          (prev) => {
            const out = new URLSearchParams(prev)
            out.delete('tab')
            return out
          },
          { replace: true },
        )
      return
    }
    setParams(
      (prev) => {
        const out = new URLSearchParams(prev)
        out.set('tab', next)
        return out
      },
      // From the stream a pane is a new step (back returns to the stream);
      // between panes it swaps in place, so back still goes to the stream.
      tab === 'live'
        ? { state: { pushedFromLive: true } }
        : { replace: true, state: location.state },
    )
  }

  // Pinned to the whole frame and never moved, so it measures the frame
  // rather than the shell that follows the measurement.
  const frameRef = useRef<HTMLDivElement>(null)
  const visible = useVisibleFrame(frameRef)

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

  /**
   * The event has a chant collection, so requests can be ticked and chanted
   * for. Without one there is nothing to play, so the ticks, the bar and the
   * picker are all withheld instead of leading to an empty screen.
   */
  const canChant = Boolean(data?.group_recitation_collection_id)

  /**
   * Whether this visit opens on the join cover at all, and so whether the
   * event below it has anything to be revealed from. An event with no
   * stream is never covered, so it must not be left waiting to fade in.
   */
  const covered = Boolean(data?.youtube?.length)
  const revealed = !covered || joined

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
    <>
      {/* Measures where the viewer's screen falls inside the frame. Fixed to
          the frame, never moved, invisible and untouchable. */}
      <div
        ref={frameRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
      />

      {/**
       * An app shell, not a page that grows: exactly the height it is given,
       * with the content scrolling inside it, so the tab bar is its bottom
       * row rather than something pinned to a page of unknown length.
       *
       * `100dvh` is that height — the frame's, embedded, or the window's
       * standing alone. Where the host gives the frame a flat height taller
       * than the screen, though, `100dvh` is taller than the screen too, and
       * the bottom row is below the fold with no way to scroll to it: the
       * host page scrolls, not this one. `useVisibleFrame` reports which
       * slice of the frame is really on screen, and the shell takes exactly
       * that, following it as the host scrolls. The frame's own box clips the
       * result, so the app slides away with the frame at either end.
       */}
      <main
        style={visible ? { top: visible.top, height: visible.height } : undefined}
        className="fixed inset-x-0 top-0 max-w-[720px] lg:max-w-[1120px] mx-auto flex h-[100dvh] flex-col overflow-hidden bg-background"
      >
        <RequestWordingProvider
          value={wordingForTradition(data?.group_tradition?.code)}
        >
          {/* The one scrolling region: `min-h-0` so it yields to the bar below
              instead of pushing it off the shell. `pt-10` stands in for the
              header, which draws nothing: as a row of the shell it held
              40px of empty screen open for the whole visit, where as
              padding the same gap scrolls away with the content. */}
          {/* Comes up as the cover lifts, a touch slower than the cover
              goes, so the two read as one movement rather than a swap.
              Not on the shell itself: a transform there would make it the
              containing block for the cover's `fixed`, and the cover would
              be boxed into the shell instead of the screen. */}
          <div
            className={cn(
              'min-h-0 flex-1 overflow-y-auto pb-6 pt-10',
              'transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none',
              revealed ? 'scale-100 opacity-100' : 'scale-[0.985] opacity-0',
            )}
          >
            {isLoading && (
              // A spinner alone, centred on the page, rather than a line of
              // text at its top: the page is still deciding what it is, so
              // nothing has earned a place in the flow yet.
              <div
                role="status"
                aria-label={t('eventView.loading')}
                className="flex h-full min-h-[50vh] items-center justify-center"
              >
                <Loader2
                  className="size-8 animate-spin text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            )}

            {error && (
              <div className="px-4 py-8">
                <ErrorState error={error as Error} />
              </div>
            )}

            {data && (
            /* Desktop: details left, requests in a sticky sidebar on the right.
               Mobile: one column, the panes switched from the bottom bar
               (whose own button order is independent — see EventBottomNav). */
            <div className="px-4 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
              {/* The stream pane: the video and everything about the event.
                  On a phone it is one of the three tabs; from `lg` up it is
                  simply the left column. */}
              <section
                className={cn(
                  'flex flex-col gap-6',
                  tab !== 'live' && 'max-lg:hidden',
                )}
              >
                {/* The live video, which appears here and nowhere else; the
                    event image is the fallback. */}
                {/* The hero: on a phone it runs to the screen's top, left and
                    right edges, cancelling the scroll region's header gap
                    (`pt-10`) and the page's side padding (`px-4`). */}
                <div className="max-lg:-mx-4 max-lg:-mt-10">
                  {data.youtube?.length ? (
                    <LiveVideo
                      eventId={data.id}
                      videos={data.youtube}
                      selectedLanguage={videoLanguage}
                      onLanguageChange={handleVideoLanguageChange}
                      uiLanguage={language}
                      soundOn={joined}
                    />
                  ) : imageSrc && (
                    <div className="w-full h-48 md:h-72 overflow-hidden lg:rounded-lg">
                      <img
                        src={imageSrc}
                        alt={meta?.name ?? ''}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-6">
                  <div className="flex flex-col gap-3">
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
                </div>

                {/* The space's own posts, under the event itself. */}
                <SpacePosts groupId={data.group_id} groupName={data.group_name} />
              </section>

              {/* Prayer or paritta requests, whichever the space's tradition
                  asks for. */}
              <aside
                className={cn(
                  // A column of its own height on a wide screen, capped to
                  // the screen: the requests take what is left after the
                  // chant bar, so the bar stays directly under them instead
                  // of being pushed past the fold by a long list.
                  // The cap the panel used to carry alone, now over the
                  // column: it is measured from the shell's height less the
                  // header, so the panel and the bar together fit the screen
                  // rather than the panel alone.
                  // `top-0`, not a few rem down: inside this scroll region's
                  // own padding, any positive offset here is also a gap
                  // sticky opens up below the top the moment the page loads
                  // (confirmed against the live page) — its banner would
                  // start that many pixels lower than the video beside it,
                  // the two sharing one grid row though they are.
                  'lg:sticky lg:top-0 lg:flex lg:max-h-[calc(100dvh-5rem)] lg:flex-col lg:gap-3',
                  // On a phone the app pane has its own tab, so a visit to
                  // the app tab must not show this column too.
                  tab !== 'paritta' && 'max-lg:hidden',
                )}
              >
                {/* Web view only: the app pane above the requests. A phone
                    has it as its own tab instead. */}
                {SHOW_GET_APP && (
                  <div className="shrink-0 max-lg:hidden">
                    <InAppPane
                      compact
                      eventId={data.id}
                      spaceName={data.group_sub_title || data.group_name}
                      avatarUrl={data.group_avatar_url}
                    />
                  </div>
                )}

                {/* Pali-tradition (Theravada) spaces only: the offering of
                    paritta, above where the requests are made. */}
                {wordingForTradition(data.group_tradition?.code) === 'paritta' && (
                  <img
                    src={parittaOffering}
                    alt=""
                    // A fixed 5:2 banner, the art's own proportions (a crowd
                    // either side of the family and the monks), so nothing
                    // is cropped and it takes far less height than the 16:9
                    // frame it replaced; the background colour is a fallback
                    // while the image loads.
                    // On a phone it opens the tab, so it cancels the scroll
                    // region's 40px top padding and the grid's side padding,
                    // to sit flush with the screen edges with no gap above.
                    // `lg` and up, the same frame as the live video beside
                    // it — same corner radius, same hairline border — so
                    // the two read as a matched pair rather than one of
                    // them looking slightly off.
                    className="block aspect-[5/2] w-full shrink-0 rounded-lg bg-[#fcf0db] object-cover max-lg:-mx-4 max-lg:-mt-10 max-lg:w-[calc(100%+2rem)] max-lg:max-w-none max-lg:rounded-none lg:rounded-xl lg:border lg:border-[#ECECEC]"
                  />
                )}

                <PrayerRequests
                  eventId={data.id}
                  language={prayerLanguage}
                  selectedIds={new Set(chantSelection.keys())}
                  onToggleSelected={toggleChantSelection}
                  selectable={canChant}
                />

                {/* Directly under the requests, from `lg` up. Below that the
                    bar in the shell's bottom stack has it. */}
                {canChant && chantSelection.size > 0 && (
                  <div className="shrink-0 max-lg:hidden">
                    <ChantButton
                      count={chantSelection.size}
                      onClick={openChant}
                    />
                  </div>
                )}
              </aside>

              {/* The way into the app: a pane on a phone (the web view has its
                  own above the requests). Off unless VITE_SHOW_GET_APP. */}
              {SHOW_GET_APP && (
                <div className={cn('lg:hidden', tab !== 'app' && 'max-lg:hidden')}>
                  <InAppPane
                    eventId={data.id}
                    spaceName={data.group_sub_title || data.group_name}
                    avatarUrl={data.group_avatar_url}
                  />
                </div>
              )}
            </div>
            )}
          </div>

          {/* The shell's bottom stack, outside the scroll region and in the
              shell's flow, so it sits at the foot of the shell whatever the
              content does: the chant bar when something is ticked, the nav
              under it, and the share button floating clear of both.
              `relative` is what the button anchors to — it clears this stack
              by measuring it (`bottom-full`) rather than by a guessed offset
              from the shell's foot, which the chant bar, the breakpoint and
              the device's safe-area inset all change. */}
          {data && (
            <div
              className={cn(
                'relative shrink-0',
                // From `lg` up this stack holds nothing — the nav and the
                // chant bar are both `lg:hidden` there — so it is taken out
                // of the flow and pinned to the foot of the shell. The share
                // button hangs off its top edge, which makes that edge the
                // shell's own bottom: the button is then at the shell's
                // bottom-left by construction, not because the stack happens
                // to measure zero.
                'lg:absolute lg:inset-x-0 lg:bottom-0 lg:z-40',
                // Arrives with the content above it, or the nav would be
                // standing there at full strength while the event is still
                // fading up behind the cover.
                'transition-opacity duration-700 ease-out motion-reduce:transition-none',
                revealed ? 'opacity-100' : 'opacity-0',
              )}
            >
              {/* sample.md 6: a long card above the bottom bar, once
                  something is ticked. In the flow like the nav below it, so
                  nothing can clip it and it cannot overlap the nav. Hidden
                  along with the requests panel on a phone showing another
                  tab, and from `lg` up, where it sits under the requests
                  column instead — the nav it belongs above is gone there. */}
              {canChant && chantSelection.size > 0 && (
                <div
                  className={cn(
                    'border-t border-[#f0e4d2] bg-background px-4 py-3 lg:hidden',
                    tab !== 'paritta' && 'max-lg:hidden',
                  )}
                >
                  <ChantButton
                    count={chantSelection.size}
                    onClick={openChant}
                  />
                </div>
              )}

              <EventBottomNav
                tab={tab}
                onTabChange={goToTab}
                live={covered}
              />

              <EventShareButton eventId={data.id} title={meta?.name} />
            </div>
          )}

          {data && chantOpen && canChant && data.group_recitation_collection_id && (
            <ChantSheet
              eventId={data.id}
              collectionId={data.group_recitation_collection_id}
              requests={[...chantSelection.values()]}
              hasIdentity={hasIdentity}
              mantraText={resolveMantraText()}
              onRequireIdentity={requireIdentity}
              onClose={closeChant}
              bottomNav={
                <EventBottomNav
                  tab={tab}
                  onTabChange={goToTab}
                  live={covered}
                />
              }
              onPrayersRecorded={() => {
                queryClient.invalidateQueries({
                  queryKey: ['eventPrayerRequests', data.id],
                })
              }}
            />
          )}

          {/* Only where there is a stream to start: with no video the press
              would buy nothing and the overlay would be a door onto the
              room the viewer is already standing in. */}
          {data && covered && !uncovered && (
            <JoinEventOverlay
              title={meta?.name}
              image={data.image}
              groupAvatarUrl={data.group_avatar_url}
              groupName={data.group_name}
              titleLang={metaLang}
              titleFontClass={fontClass}
              onJoin={() => {
                setJoined(true)
                track('event_join', { wb_event_id: data.id })
              }}
              onExited={() => setUncovered(true)}
            />
          )}

          <IdentityDialog
            open={identityOpen}
            onOpenChange={(open) => {
              setIdentityOpen(open)
              if (!open) afterIdentity.current = null
            }}
            onDone={() => {
              const action = afterIdentity.current
              afterIdentity.current = null
              action?.()
            }}
          />
        </RequestWordingProvider>
      </main>
    </>
  )
}

export default EventView
