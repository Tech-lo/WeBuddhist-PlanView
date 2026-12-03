import { useMemo, useRef, useState } from 'react'
import type React from 'react'
import type { InfiniteData } from '@tanstack/react-query'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { isAxiosError } from 'axios'
import { Check, CheckCircle2, HandHeart, Loader2, LogOut, Mic } from 'lucide-react'
import { AnjaliIcon } from './EventBottomNav'
import api from '@/lib/api'
import { track } from '@/lib/track'
import { Button } from '@/components/ui/atom/button'
import { cn } from '@/lib/utils'
import { useDateLocale } from '@/i18n/use-date-locale'
import { useAuth } from '@/auth/AuthContext'
import { loadGuestIdentity } from '@/auth/identity'
import { auth } from '@/firebase'
import type {
  CreatePrayerRequestBody,
  PrayerIntentionsResponse,
  PrayerLanguage,
  PrayerRequest,
  PrayerRequestsResponse,
  PrayingPeopleResponse,
  PrayResponse,
} from '@/types/prayer-request'
import IdentityDialog from './IdentityDialog'
import { fallbackMantra, showFloatingMantra } from './floating-mantra'
import { useWordedT, type WordedT } from './request-wording'
import { intentionGradient, intentionTextColor } from './intentions'
import { useVoiceInput } from './use-voice-input'

type Origin = { x: number; y: number }

const PAGE_SIZE = 20
const BODY_MAX_LENGTH = 280
const NO_INTENTION = '__none__'

const fetchPrayerRequests = async (
  eventId: string,
  skip: number,
  language: PrayerLanguage,
): Promise<PrayerRequestsResponse> => {
  const { data } = await api.get<PrayerRequestsResponse>(
    `/api/v1/events/${eventId}/prayer-requests`,
    { params: { skip, limit: PAGE_SIZE, language } },
  )
  return data
}

const fetchPrayingPeople = async (
  eventId: string,
  messageId: string,
): Promise<PrayingPeopleResponse> => {
  const { data } = await api.get<PrayingPeopleResponse>(
    `/api/v1/events/${eventId}/prayer-requests/${messageId}/praying-people`,
  )
  return data
}

const fetchIntentions = async (eventId: string): Promise<PrayerIntentionsResponse> => {
  const { data } = await api.get<PrayerIntentionsResponse>('/api/v1/intentions', {
    params: { event: eventId },
  })
  return data
}

/** A user-facing message for a failed post or prayer. */
function errorMessage(error: unknown, t: WordedT): string {
  if (!isAxiosError(error)) return t('prayerRequests.errors.generic')
  const status = error.response?.status
  const detail = error.response?.data?.detail
  const code = typeof detail === 'string' ? detail : detail?.code
  switch (code) {
    case 'EVENT_ENDED':
      return t('prayerRequests.errors.eventEnded')
    case 'GUEST_NAME_REQUIRED':
    case 'GUEST_KEY_REQUIRED':
    case 'INVALID_GUEST_KEY':
      return t('prayerRequests.errors.identityRequired')
    case 'TOO_MANY_PRAYER_REQUESTS':
      return t('prayerRequests.errors.tooManyRequests')
    case 'PRAYER_BODY_TOO_LONG':
      return t('prayerRequests.errors.tooLong', { max: BODY_MAX_LENGTH })
    case 'INVALID_PRAYER_INTENTION':
      return t('prayerRequests.errors.invalidIntention')
    case 'INAPPROPRIATE_LANGUAGE':
      return t('prayerRequests.errors.inappropriate')
    case 'PRAYER_REQUEST_COMPLETED':
      return t('prayerRequests.errors.completed')
    case 'CANNOT_PRAY_OWN_REQUEST':
      return t('prayerRequests.errors.ownRequest')
  }
  if (status === 401) return t('prayerRequests.errors.signedOut')
  if (status === 429) return t('prayerRequests.errors.tooMany')
  if (status === 404) return t('prayerRequests.errors.notFound')
  return t('prayerRequests.errors.generic')
}

function initials(name: string | null | undefined): string {
  if (!name) return '?'
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

/** The "N praying" label. Hovering it lists up to 10 people praying and how
 * many times each prayed, on every request, whoever posted it. */
function PrayingLabel({ eventId, request }: { eventId: string; request: PrayerRequest }) {
  const t = useWordedT()
  const [open, setOpen] = useState(false)
  const canPeek = request.prayer_count > 0

  const { data, isLoading, isError } = useQuery({
    queryKey: ['prayingPeople', eventId, request.id],
    queryFn: () => fetchPrayingPeople(eventId, request.id),
    enabled: open && canPeek,
    staleTime: 30 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const label = (
    <span className="flex items-center gap-1">
      <HandHeart className="h-3.5 w-3.5" />
      {t('prayerRequests.praying', { count: request.prayer_count })}
    </span>
  )
  if (!canPeek) return label

  // A guest who gave no name is in the count but not in the list, as is
  // anyone past the first ten.
  const anonymous = data ? Math.max(data.prayer_count - data.people.length, 0) : 0

  return (
    <span
      className="relative cursor-default"
      tabIndex={0}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <span className="underline decoration-dotted underline-offset-4">{label}</span>
      {open && (
        <div
          role="tooltip"
          className="absolute left-0 top-full z-20 mt-1.5 w-max max-w-[240px] rounded-md border border-[#ECECEC] bg-white p-2 shadow-md"
        >
          {isLoading && (
            <p className="text-xs text-muted-foreground">{t('common.loading')}</p>
          )}
          {isError && (
            <p className="text-xs text-muted-foreground">{t('prayerRequests.errors.generic')}</p>
          )}
          {data && (
            <ul className="flex flex-col gap-1.5">
              {data.people.map((person, index) => (
                <li key={index} className="flex items-center gap-1.5">
                  {person.avatar_url ? (
                    <img
                      src={person.avatar_url}
                      alt=""
                      className="h-4 w-4 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div
                      aria-hidden
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-muted text-[8px] font-medium text-muted-foreground"
                    >
                      {initials(person.name)}
                    </div>
                  )}
                  <span className="truncate text-xs text-[#3D3D3A]">
                    {person.name || t('prayerRequests.anonymous')}
                  </span>
                  <span className="ml-auto shrink-0 pl-2 text-xs tabular-nums text-muted-foreground">
                    {t('prayerRequests.personTimes', { count: person.prayer_count })}
                  </span>
                </li>
              ))}
              {anonymous > 0 && (
                <li className="text-xs text-muted-foreground">
                  {t('prayerRequests.prayingOthers', { count: anonymous })}
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </span>
  )
}

/**
 * The request card: a button when it can be ticked for a chant, a plain
 * container when it cannot. An event with no chant collection has nothing
 * to chant with, so its cards must not announce themselves as controls.
 */
function Card({
  selectable,
  selected,
  onSelect,
  className,
  style,
  children,
}: {
  selectable: boolean
  selected: boolean
  onSelect: () => void
  className: string
  style?: React.CSSProperties
  children: React.ReactNode
}) {
  if (!selectable) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    )
  }
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={className}
      style={style}
    >
      {children}
    </button>
  )
}

function PrayerRequestItem({
  eventId,
  request,
  onPray,
  praying,
  selected,
  onToggleSelected,
  selectable,
}: {
  eventId: string
  request: PrayerRequest
  onPray: (request: PrayerRequest, origin: Origin) => void
  praying: boolean
  selected: boolean
  onToggleSelected: (request: PrayerRequest) => void
  /** The event has a chant collection, so requests can be ticked for one. */
  selectable: boolean
}) {
  const t = useWordedT()
  const dateLocale = useDateLocale()
  const [showOriginal, setShowOriginal] = useState(false)
  const name = request.sender_name || t('prayerRequests.anonymous')
  const myCount = request.my_prayer_count ?? 0
  const canShowOriginal = !!request.is_translated && !!request.original_body
  const body = showOriginal && canShowOriginal ? request.original_body! : request.body

  // sample.md 2: the card is one big toggle, but the joined hands and the
  // "show original" link are their own taps and must not select through.
  const stopToggle = (e: React.MouseEvent) => e.stopPropagation()

  return (
    <li>
      {/* A button, not a div with onClick, so selection reaches the keyboard
          and carries its own pressed state — but only where there is a
          chant to select for. With no collection on the event the card is
          not a control at all, so it must not announce itself as one. */}
      <Card
        selectable={selectable}
        selected={selected}
        onSelect={() => onToggleSelected(request)}
        className={cn(
          'flex w-full flex-col gap-2 rounded-2xl p-4 text-left transition-colors',
          // sample.md 4: unselected cards stay white; the intention's colour
          // is the on state, not the resting state.
          selected ? 'border border-black/5' : 'border border-[#ECECEC] bg-white',
        )}
        style={selected ? { background: intentionGradient(request.intention?.slug) } : undefined}
      >
        <div className="flex items-center gap-2">
          {request.sender_avatar_url ? (
            <img
              src={request.sender_avatar_url}
              alt=""
              className="h-7 w-7 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div
              aria-hidden
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/70 text-[11px] font-medium text-[#6b6560]"
            >
              {initials(request.sender_name)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[#3D3D3A]">
              {name}
              {request.is_guest && (
                <span className="ml-1 text-xs font-normal text-[#6b6560]">
                  {t('prayerRequests.guestBadge')}
                </span>
              )}
            </p>
            {request.created_at && (
              <p className="text-xs text-[#6b6560]">
                {formatDistanceToNow(parseISO(request.created_at), {
                  addSuffix: true,
                  locale: dateLocale,
                })}
              </p>
            )}
          </div>
        </div>

        {request.intention && (
          <span
            // Held on white rather than a wash of its own colour, which all
            // but vanishes once the card behind it is tinted too.
            className="w-fit rounded-full bg-white/70 px-2 py-0.5 text-xs font-medium"
            style={{ color: intentionTextColor(request.intention.color) }}
          >
            {request.intention.label}
          </span>
        )}

        <p className="whitespace-pre-line break-words text-sm leading-relaxed text-[#3D3D3A]">
          {body}
        </p>

        {canShowOriginal && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              stopToggle(e)
              setShowOriginal((v) => !v)
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return
              e.preventDefault()
              e.stopPropagation()
              setShowOriginal((v) => !v)
            }}
            className="w-fit cursor-pointer text-xs text-[#6b6560] underline underline-offset-4 hover:text-[#3D3D3A]"
          >
            {showOriginal
              ? t('prayerRequests.showTranslation')
              : t('prayerRequests.translatedShowOriginal')}
          </span>
        )}

        <div className="mt-1 flex items-center gap-3">
          {/* sample.md 3: a small round checkbox, bottom left, border always
              visible, no label. Presentational — the card itself is the
              control, so this must not be a second focus stop. */}
          {selectable && (
            <span
              aria-hidden
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors',
                selected
                  ? 'border-transparent bg-[#a9683f] text-white'
                  : 'border-[#c9c4bf] bg-transparent text-transparent',
              )}
            >
              <Check className="size-4" strokeWidth={3} />
            </span>
          )}

          <span className="flex items-center gap-2 text-xs text-[#6b6560]">
            <PrayingLabel eventId={eventId} request={request} />
            {request.is_completed && (
              <span className="flex items-center gap-1 text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t('prayerRequests.accomplished')}
              </span>
            )}
          </span>

          {/* sample.md 5 and 7: joined hands bottom right, icon only, no
              emoji. Its own tap — it offers the short prayer and must not
              change the selection. */}
          {!request.is_completed && !request.is_mine && (
            <span
              role="button"
              tabIndex={0}
              aria-label={
                myCount > 0
                  ? t('prayerRequests.prayedTimes', { count: myCount })
                  : t('prayerRequests.pray')
              }
              aria-disabled={praying}
              onClick={(e) => {
                stopToggle(e)
                if (praying) return
                const box = e.currentTarget.getBoundingClientRect()
                onPray(request, {
                  x: box.left + box.width / 2,
                  y: box.top + box.height / 2,
                })
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                e.stopPropagation()
                if (praying) return
                const box = e.currentTarget.getBoundingClientRect()
                onPray(request, {
                  x: box.left + box.width / 2,
                  y: box.top + box.height / 2,
                })
              }}
              className={cn(
                'ml-auto flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors',
                myCount > 0
                  ? 'border-transparent bg-[#a9683f] text-white'
                  : 'border-[#e8e6e3] bg-white/70 text-[#a9683f] hover:bg-white',
              )}
            >
              <AnjaliIcon className="size-[18px]" />
            </span>
          )}
        </div>
      </Card>
    </li>
  )
}

function Composer({
  eventId,
  onRequireIdentity,
  onPosted,
}: {
  eventId: string
  onRequireIdentity: (then: () => void) => void
  onPosted: (request: PrayerRequest) => void
}) {
  const t = useWordedT()
  const { hasIdentity, guest } = useAuth()
  const [body, setBody] = useState('')
  const [intention, setIntention] = useState(NO_INTENTION)
  const [voiceError, setVoiceError] = useState<string>()

  const voice = useVoiceInput({
    // Dictation adds to what is already typed rather than replacing it, so a
    // half-written request survives a change of mind about how to finish it.
    onText: (text) =>
      setBody((current) => {
        const joined = current.trim() ? `${current.trim()} ${text}` : text
        return joined.slice(0, BODY_MAX_LENGTH)
      }),
    onError: (code) => setVoiceError(t(`prayerRequests.voice.${code}`)),
  })
  const holding = voice.status === 'recording'

  const { data: intentions } = useQuery({
    queryKey: ['prayerIntentions', eventId],
    queryFn: () => fetchIntentions(eventId),
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const mutation = useMutation({
    mutationFn: async (payload: CreatePrayerRequestBody) => {
      const { data } = await api.post<PrayerRequest>(
        `/api/v1/events/${eventId}/prayer-requests`,
        payload,
      )
      return data
    },
    onSuccess: (created, payload) => {
      track('prayer_request_post', {
        event_id: eventId,
        has_intention: !!payload.intention,
        signed_in: !!auth.currentUser,
      })
      setBody('')
      setIntention(NO_INTENTION)
      onPosted(created)
    },
  })

  const trimmed = body.trim()
  const submit = () => {
    if (!trimmed || trimmed.length > BODY_MAX_LENGTH) return
    // Read the guest name when the post goes out: a guest identity chosen in
    // the dialog just now is not in this render's `guest` yet.
    const send = (guestName?: string) =>
      mutation.mutate({
        body: trimmed,
        ...(intention !== NO_INTENTION ? { intention } : {}),
        ...(guestName ? { display_name: guestName } : {}),
      })
    if (!hasIdentity) {
      // Signed in through the dialog: no guest identity is stored, so no name.
      onRequireIdentity(() => send(auth.currentUser ? undefined : loadGuestIdentity()?.name))
      return
    }
    send(guest?.name)
  }

  const intentionOptions = intentions?.intentions ?? []

  return (
    <form
      className="flex flex-col gap-2 border-b border-[#ECECEC] px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={BODY_MAX_LENGTH}
        rows={3}
        placeholder={t('prayerRequests.composerPlaceholder')}
        aria-label={t('prayerRequests.composerPlaceholder')}
        className="w-full resize-none rounded-md border border-[#ECECEC] p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      {intentionOptions.length > 0 && (
        /* The intentions as their own colours, named underneath: the colour
           is what the request is marked with once posted, so choosing one
           should show it, not a word in a list. Choosing the one already
           chosen clears it, which is what the old "no intention" entry did. */
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-1 text-sm font-medium text-[#222222]">
            {t('prayerRequests.chooseIntention')}
          </legend>
          {/* Five to a row, so the whole choice is on screen at once and
              nobody has to scroll to find the one they came for. Fixed
              columns rather than wrapping: equal widths keep the discs on a
              grid, and a sixth intention starts a second row of five. */}
          <div
            role="radiogroup"
            aria-label={t('prayerRequests.chooseIntention')}
            className="grid grid-cols-5 gap-x-1 gap-y-3"
          >
            {[...intentionOptions]
              .sort((a, b) => a.display_order - b.display_order)
              .map((option) => {
                const on = intention === option.slug
                return (
                  <button
                    key={option.slug}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    title={option.description || option.label}
                    onClick={() => setIntention(on ? NO_INTENTION : option.slug)}
                    className="flex w-full min-w-0 flex-col items-center gap-1"
                  >
                    <span
                      // A hairline border so a pale intention still reads as
                      // a disc on white.
                      className={cn(
                        'size-8 shrink-0 rounded-full border border-black/10 ring-2 ring-offset-2 transition sm:size-9',
                        on ? 'ring-[#222222]' : 'ring-transparent',
                      )}
                      style={{ backgroundColor: option.color }}
                    />
                    <span
                      // Two lines if a name needs them: a column is narrow
                      // at five across, and clipping "Safe birth" would hide
                      // which intention it is.
                      //
                      // Lowercased for display only, so the row reads as a
                      // quiet set of words under the discs rather than five
                      // capitalised nouns. The catalog keeps its own casing
                      // ("Peace", "Healing"), which the app and Studio still
                      // show; caseless scripts (Tibetan, Chinese) are
                      // untouched by `lowercase`.
                      className={cn(
                        'w-full text-center text-[10px] leading-tight break-words hyphens-auto lowercase',
                        on ? 'font-semibold text-[#222222]' : 'text-[#6b6560]',
                      )}
                    >
                      {option.label}
                    </span>
                  </button>
                )
              })}
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {voice.supported && (
          /* Hold to record, release to send. Pointer events rather than
             mouse/touch pairs: one set covers finger, pen and mouse, and
             `onPointerLeave` ends a hold that slid off the button, which
             otherwise never gets its release. */
          <button
            type="button"
            aria-label={t('prayerRequests.voice.hold')}
            aria-pressed={holding}
            disabled={voice.status === 'transcribing'}
            onPointerDown={(e) => {
              e.preventDefault()
              // Keeps the hold alive if the finger drifts off the button.
              e.currentTarget.setPointerCapture(e.pointerId)
              setVoiceError(undefined)
              void voice.start()
            }}
            onPointerUp={voice.stop}
            onPointerCancel={voice.stop}
            onPointerLeave={voice.stop}
            // A hold is not a text selection; stop the long-press menu.
            onContextMenu={(e) => e.preventDefault()}
            className={cn(
              'flex size-9 shrink-0 select-none items-center justify-center rounded-full border transition-colors',
              holding
                ? 'border-transparent bg-[#f34645] text-white'
                : 'border-[#ECECEC] bg-white text-[#6b6560] hover:bg-[#fff4e3]',
              voice.status === 'transcribing' && 'opacity-60',
            )}
          >
            {voice.status === 'transcribing' ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Mic className="size-4" />
            )}
          </button>
        )}
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {holding
            ? t('prayerRequests.voice.recording')
            : voice.status === 'transcribing'
              ? t('prayerRequests.voice.transcribing')
              : ''}
        </span>
        <span className="ml-auto text-xs text-muted-foreground">
          {body.length}/{BODY_MAX_LENGTH}
        </span>
        <Button type="submit" size="sm" disabled={!trimmed || mutation.isPending}>
          {mutation.isPending ? t('common.loading') : t('prayerRequests.submit')}
        </Button>
      </div>
      {voiceError && <p className="text-xs text-destructive">{voiceError}</p>}
      {mutation.isError && (
        <p className="text-xs text-destructive">{errorMessage(mutation.error, t)}</p>
      )}
    </form>
  )
}

export function PrayerRequests({
  eventId,
  language,
  selectedIds,
  onToggleSelected,
  selectable,
}: {
  eventId: string
  /** The live stream's language: requests are listed translated into it. */
  language: PrayerLanguage
  /**
   * Which requests are ticked for a chant. Owned by the event shell, not
   * here: the "Chant for N" bar has to sit in the shell's flow above the
   * bottom nav, so the shell is what needs the selection.
   */
  selectedIds: Set<string>
  /** The whole request, so the chant screen can list what is being chanted
   * for without fetching the list a second time. */
  onToggleSelected: (request: PrayerRequest) => void
  /**
   * Whether requests can be ticked for a chant at all.
   *
   * False when the event has no chant collection: there would be nothing to
   * chant with, so the ticks, the card's on state and the "Chant for N" bar
   * are all withheld rather than leading to an empty picker.
   */
  selectable: boolean
}) {
  const { i18n } = useTranslation()
  const t = useWordedT()
  const queryClient = useQueryClient()
  const { user, guest, hasIdentity, displayName, signOut } = useAuth()
  const [dialogOpen, setDialogOpen] = useState(false)
  const pendingAction = useRef<(() => void) | null>(null)
  const [prayError, setPrayError] = useState<string>()

  // The caller's identity changes my_prayer_count, so it is part of the key.
  const viewer = user?.uid ?? guest?.key ?? 'anonymous'
  const queryKey = ['eventPrayerRequests', eventId, language, viewer]

  const { data, isLoading, error, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey,
      queryFn: ({ pageParam }) => fetchPrayerRequests(eventId, pageParam, language),
      initialPageParam: 0,
      getNextPageParam: (last) => {
        const next = last.skip + last.prayer_requests.length
        return next < last.total ? next : undefined
      },
      retry: false,
      refetchOnWindowFocus: false,
    })

  const updateRequests = (update: (request: PrayerRequest) => PrayerRequest) =>
    queryClient.setQueryData<InfiniteData<PrayerRequestsResponse>>(queryKey, (old) =>
      old
        ? {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              prayer_requests: page.prayer_requests.map(update),
            })),
          }
        : old,
    )

  const pray = useMutation({
    mutationFn: async (messageId: string) => {
      // A guest's name travels with the prayer so the request's sender can
      // see who is praying. Read at send time, as the composer does: an
      // identity chosen in the dialog just now is not in this render yet.
      const guestName = auth.currentUser ? undefined : loadGuestIdentity()?.name
      const { data } = await api.post<PrayResponse>(
        `/api/v1/events/${eventId}/prayer-requests/prayers`,
        {
          message_ids: [messageId],
          count: 1,
          ...(guestName ? { display_name: guestName } : {}),
        },
      )
      return data
    },
    onMutate: () => setPrayError(undefined),
    onSuccess: (result) => {
      track('prayer_bless', { event_id: eventId, signed_in: !!auth.currentUser })
      const states = new Map(result.prayers.map((p) => [p.message_id, p]))
      updateRequests((request) => {
        const state = states.get(request.id)
        return state
          ? {
              ...request,
              prayer_count: state.prayer_count,
              total_prayer_count: state.total_prayer_count,
              my_prayer_count: state.my_prayer_count,
            }
          : request
      })
    },
    onError: (e, messageId) => {
      setPrayError(errorMessage(e, t))
      if (isAxiosError(e) && e.response?.data?.detail === 'PRAYER_REQUEST_COMPLETED') {
        updateRequests((request) =>
          request.id === messageId ? { ...request, is_completed: true } : request,
        )
      }
    },
  })

  const requireIdentity = (then: () => void) => {
    pendingAction.current = then
    setDialogOpen(true)
  }

  // As in the app: the event's mantra (pronunciation first), else the
  // built-in one for the UI language.
  const eventMantra = data?.pages[0]?.mantra
  const mantraText =
    eventMantra?.pronunciation?.trim() ||
    eventMantra?.mantra?.trim() ||
    fallbackMantra(i18n.language)

  const handlePray = (request: PrayerRequest, origin: Origin) => {
    const send = () => {
      // Floats on every tap, before the server answers, like a tapped heart.
      showFloatingMantra({ origin, text: mantraText, accent: request.intention?.color })
      pray.mutate(request.id)
    }
    if (!hasIdentity) requireIdentity(send)
    else send()
  }

  const handlePosted = () => {
    // Refetch from the first page: the new request lands at the top, with its
    // translation status as the backend sees it.
    queryClient.invalidateQueries({ queryKey: ['eventPrayerRequests', eventId] })
  }

  const requests = useMemo(
    () => data?.pages.flatMap((page) => page.prayer_requests) ?? [],
    [data],
  )
  const total = data?.pages[0]?.total ?? 0


  return (
    <section className="flex flex-col rounded-lg border border-[#ECECEC] lg:max-h-[calc(100dvh-5rem)]">
      <header className="flex items-baseline justify-between gap-2 border-b border-[#ECECEC] px-4 py-3">
        <h2 className="text-base font-medium text-[#3D3D3A]">
          {t('prayerRequests.title')}
        </h2>
        {total > 0 && <span className="text-sm text-muted-foreground">{total}</span>}
      </header>

      {hasIdentity && displayName && (
        <div className="flex items-center justify-between gap-2 border-b border-[#ECECEC] px-4 py-2 text-xs text-muted-foreground">
          <span className="truncate">
            {user
              ? t('identity.signedInAs', { name: displayName })
              : t('identity.guestAs', { name: displayName })}
          </span>
          <button
            type="button"
            onClick={() => signOut()}
            className="flex shrink-0 items-center gap-1 underline underline-offset-4 hover:text-[#3D3D3A]"
          >
            <LogOut className="h-3 w-3" />
            {t('identity.signOut')}
          </button>
        </div>
      )}

      <Composer
        eventId={eventId}
        onRequireIdentity={requireIdentity}
        onPosted={handlePosted}
      />

      <div className="flex-1 overflow-y-auto px-4">
        {prayError && <p className="pt-3 text-xs text-destructive">{prayError}</p>}
        {isLoading && (
          <p className="py-4 text-sm text-muted-foreground">{t('prayerRequests.loading')}</p>
        )}
        {error && (
          <p className="py-4 text-sm text-muted-foreground">{t('prayerRequests.error')}</p>
        )}
        {data && requests.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">{t('prayerRequests.empty')}</p>
        )}

        {requests.length > 0 && (
          <ul className="flex flex-col gap-3 py-3">
            {requests.map((request) => (
              <PrayerRequestItem
                key={request.id}
                eventId={eventId}
                request={request}
                onPray={handlePray}
                praying={pray.isPending && pray.variables === request.id}
                selected={selectable && selectedIds.has(request.id)}
                onToggleSelected={onToggleSelected}
                selectable={selectable}
              />
            ))}
          </ul>
        )}

        {hasNextPage && (
          <div className="py-3">
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              disabled={isFetchingNextPage}
              onClick={() => fetchNextPage()}
            >
              {isFetchingNextPage ? t('common.loading') : t('prayerRequests.loadMore')}
            </Button>
          </div>
        )}
      </div>

      <IdentityDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          // Dismissed without choosing: drop the post or prayer it was for.
          if (!open) pendingAction.current = null
        }}
        onDone={() => {
          const action = pendingAction.current
          pendingAction.current = null
          action?.()
        }}
      />
    </section>
  )
}

export default PrayerRequests
