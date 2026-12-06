import { useEffect, useMemo, useRef, useState } from 'react'
import type React from 'react'
import type { InfiniteData } from '@tanstack/react-query'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { isAxiosError } from 'axios'
import { Check, CheckCircle2, Trash2 } from 'lucide-react'
import { AnjaliIcon } from './EventBottomNav'
import api from '@/lib/api'
import { track } from '@/lib/track'
import { Button } from '@/components/ui/atom/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/atom/dialog'
import { cn } from '@/lib/utils'
import { useDateLocale } from '@/i18n/use-date-locale'
import { useLocale } from '@/i18n/use-locale'
import { APP_LANGUAGES } from '@/i18n'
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
  PrayingPerson,
  PrayResponse,
} from '@/types/prayer-request'
import IdentityDialog from './IdentityDialog'
import LanguageMenu from './LanguageMenu'
import { fallbackMantra, showFloatingMantra } from './floating-mantra'
import { showFallingFlowers } from './falling-flowers'
import { useWordedT, type WordedT } from './request-wording'
import {
  defaultIntentionSlug,
  intentionBorderFromCatalog,
  intentionGradient,
  intentionInk,
  type IntentionCardStyle,
  intentionTextColor,
  intentionTintGradientFromCatalog,
  useIntentionText,
} from './intentions'

type Origin = { x: number; y: number }

const PAGE_SIZE = 20
const BODY_MAX_LENGTH = 280

/** The order the server lists requests in. */
type RequestSort = 'newest' | 'oldest'

/**
 * The chips over the list. Newest and Oldest are everyone's, in the server's
 * order; Mine is the viewer's own, newest first.
 */
type RequestFilter = RequestSort | 'mine'

const FILTER_LABEL_KEYS: Record<RequestFilter, string> = {
  newest: 'prayerRequests.filterNewest',
  oldest: 'prayerRequests.filterOldest',
  mine: 'prayerRequests.filterMine',
}

const fetchPrayerRequests = async (
  eventId: string,
  skip: number,
  language: PrayerLanguage,
  sort: RequestSort,
): Promise<PrayerRequestsResponse> => {
  const { data } = await api.get<PrayerRequestsResponse>(
    `/api/v1/events/${eventId}/prayer-requests`,
    { params: { skip, limit: PAGE_SIZE, language, sort } },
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

/**
 * A user-facing message for a failed delete.
 *
 * Not `errorMessage`: there a 404 means the request is gone, but the delete
 * already counts the route's own 404 as done. Any 404 left over — a backend
 * without the route, say — is a delete that did not happen, and saying the
 * request "is no longer available" would claim the opposite.
 */
function deleteErrorMessage(error: unknown, t: WordedT): string {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail
    const code = typeof detail === 'string' ? detail : detail?.code
    if (code === 'GUEST_KEY_REQUIRED' || code === 'INVALID_GUEST_KEY') {
      return t('prayerRequests.errors.identityRequired')
    }
    if (error.response?.status === 401) return t('prayerRequests.errors.signedOut')
  }
  return t('prayerRequests.errors.deleteFailed')
}

/** Whether a `#rgb` / `#rrggbb` colour is white or close enough to it to
 * disappear against a white background. */
function isNearWhite(color: string | null | undefined): boolean {
  const hex = (color ?? '').trim().replace(/^#/, '')
  const full = hex.length === 3 ? hex.replace(/./g, (c) => c + c) : hex
  if (!/^[0-9a-f]{6}$/i.test(full)) return false
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.93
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
/** At most this many faces on a card; everyone else is in the count. */
const FACEPILE_MAX = 3

/**
 * The colour behind someone's initials when they have no picture.
 *
 * Picked from their name rather than their position, so a person keeps the
 * same colour on every card and across reloads — a row of faces that
 * reshuffles its colours as counts change reads as noise.
 */
const AVATAR_COLORS = [
  '#c0564a',
  '#4a78c2',
  '#2f8f6f',
  '#b5802c',
  '#8a5fb0',
  '#1f7f8c',
]

function avatarColor(name: string | null | undefined): string {
  const key = (name ?? '').trim().toLowerCase()
  // A guest who gave no name has nothing to key on, so they all share the
  // neutral grey rather than borrowing someone else's colour.
  if (!key) return '#6b6560'
  let hash = 0
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) % 1000003
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

function PersonAvatar({
  person,
  className,
}: {
  person: PrayingPerson
  className?: string
}) {
  if (person.avatar_url) {
    return (
      <img
        src={person.avatar_url}
        alt=""
        className={cn('object-cover', className)}
      />
    )
  }
  return (
    <span
      aria-hidden
      style={{ backgroundColor: avatarColor(person.name) }}
      className={cn(
        'flex items-center justify-center font-semibold text-white',
        className,
      )}
    >
      {initials(person.name)}
    </span>
  )
}

/**
 * Who has prayed for a request, along the foot of its card: the first few
 * faces, then "8 people · 11 chants".
 *
 * Both counts come off the request itself, so the line is right as soon as
 * the card renders and stays right the moment someone prays. Only the faces
 * need `praying-people`, so a slow or failed call costs the faces and
 * nothing else. Hovering still opens the full list, which that same call
 * already has.
 *
 * Nothing at all until someone has prayed: "0 people" is not worth a row.
 */
function PrayingSummary({
  eventId,
  request,
}: {
  eventId: string
  request: PrayerRequest
}) {
  const t = useWordedT()
  const [open, setOpen] = useState(false)
  const hasPrayers = request.prayer_count > 0

  const { data, isLoading, isError } = useQuery({
    queryKey: ['prayingPeople', eventId, request.id],
    queryFn: () => fetchPrayingPeople(eventId, request.id),
    enabled: hasPrayers,
    staleTime: 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  if (!hasPrayers) return null

  const faces = (data?.people ?? []).slice(0, FACEPILE_MAX)
  // A guest who gave no name is in the count but not in the list, as is
  // anyone past the first ten.
  const anonymous = data ? Math.max(data.prayer_count - data.people.length, 0) : 0

  const summary = (
    <span className="flex items-center gap-2">
      {faces.length > 0 && (
        <span aria-hidden className="flex shrink-0 -space-x-1.5">
          {faces.map((person, index) => (
            <PersonAvatar
              key={index}
              person={person}
              // A ring in the card's own light, so overlapping faces stay
              // separate whatever intention colour is behind them.
              className="size-5 shrink-0 rounded-full text-[9px] leading-none ring-2 ring-white/80"
            />
          ))}
        </span>
      )}
      <span>
        {t('prayerRequests.peopleCount', { count: request.prayer_count })}
        {' · '}
        {t('prayerRequests.chantCount', { count: request.total_prayer_count })}
      </span>
    </span>
  )

  return (
    <span
      className="relative cursor-default"
      tabIndex={0}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {summary}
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
                  <PersonAvatar
                    person={person}
                    className="size-4 shrink-0 rounded-full text-[8px] leading-none"
                  />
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
  onDelete,
  praying,
  selected,
  onToggleSelected,
  selectable,
}: {
  eventId: string
  request: PrayerRequest
  onPray: (request: PrayerRequest, origin: Origin) => void
  /** Asks to delete one of the viewer's own requests; the list confirms first. */
  onDelete: (request: PrayerRequest) => void
  praying: boolean
  selected: boolean
  onToggleSelected: (request: PrayerRequest) => void
  /** The event has a chant collection, so requests can be ticked for one. */
  selectable: boolean
}) {
  const t = useWordedT()
  const dateLocale = useDateLocale()
  const intentionText = useIntentionText()
  const [showOriginal, setShowOriginal] = useState(false)
  const name = request.sender_name || t('prayerRequests.anonymous')
  const myCount = request.my_prayer_count ?? 0
  const canShowOriginal = !!request.is_translated && !!request.original_body
  const body = showOriginal && canShowOriginal ? request.original_body! : request.body

  // sample.md 2: the card is one big toggle, but the joined hands and the
  // "show original" link are their own taps and must not select through.
  const stopToggle = (e: React.MouseEvent) => e.stopPropagation()

  // A selected card is its intention at full strength, so its text is not
  // always dark. Carried down as custom properties rather than branching at
  // every span.
  const colors = intentionInk(request.intention?.slug, selected)
  const cardStyle: IntentionCardStyle = {
    '--card-ink': colors.ink,
    '--card-muted': colors.muted,
    '--card-chip': colors.chip,
    ...(selected
      ? { background: intentionGradient(request.intention?.slug) }
      : {
          // This space's own colour for the intention — `color`, as the
          // catalog sends it — not the app's fixed-six palette: a request
          // tagged Metta reads as whatever this space has Metta set to.
          background: intentionTintGradientFromCatalog(
            request.intention?.slug,
            request.intention?.color,
          ),
          borderColor: intentionBorderFromCatalog(
            request.intention?.slug,
            request.intention?.color,
          ),
        }),
  }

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
          'flex w-full flex-col gap-2 rounded-2xl border p-4 text-left transition-colors',
          selected && 'border-black/5',
        )}
        // Every card carries its intention's colour at rest, as a flat wash;
        // selecting it lifts that same family into the gradient. So the list
        // reads as its intentions at a glance, and the on state is still a
        // clear step up rather than colour appearing out of nowhere.
        style={cardStyle}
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
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[color:var(--card-chip)] text-[11px] font-medium text-[#6b6560]"
            >
              {initials(request.sender_name)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[color:var(--card-ink)]">
              {name}
            </p>
            {request.created_at && (
              <p className="text-xs text-[color:var(--card-muted)]">
                {formatDistanceToNow(parseISO(request.created_at), {
                  addSuffix: true,
                  locale: dateLocale,
                })}
              </p>
            )}
          </div>

          {/* A small round checkbox in the top right corner, border always
              visible, no label. Presentational — the card itself is the
              control, so this must not be a second focus stop. */}
          {selectable && (
            <span
              aria-hidden
              className={cn(
                'flex size-7 shrink-0 items-center justify-center self-start rounded-full border transition-colors',
                selected
                  ? 'border-transparent bg-white text-[#a9683f]'
                  : 'border-white/70 bg-white/35 text-transparent',
              )}
            >
              <Check className="size-4" strokeWidth={3} />
            </span>
          )}
        </div>

        <p className="whitespace-pre-line break-words text-sm leading-relaxed text-[color:var(--card-ink)]">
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
            className="w-fit cursor-pointer text-xs text-[color:var(--card-muted)] underline underline-offset-4 hover:text-[color:var(--card-ink)]"
          >
            {showOriginal
              ? t('prayerRequests.showTranslation')
              : t('prayerRequests.translatedShowOriginal')}
          </span>
        )}

        <div className="mt-1 flex items-center gap-3">
          {request.intention && (
            <span
              // Held on white rather than a wash of its own colour, which
              // all but vanishes once the card behind it is tinted too.
              // Bottom row now, level with the pray button, rather than its
              // own line under the name.
              className="w-fit shrink-0 rounded-full px-2 py-0.5 text-xs font-medium"
              style={{
                background: 'var(--card-chip)',
                color: intentionTextColor(request.intention.color),
              }}
            >
              {intentionText(request.intention).label}
            </span>
          )}

          <span className="flex items-center gap-2 text-xs text-[color:var(--card-muted)]">
            <PrayingSummary eventId={eventId} request={request} />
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
                  ? 'border-transparent bg-white text-[#a9683f] shadow-sm'
                  : 'border-white/60 bg-[color:var(--card-chip)] text-[#a9683f] hover:bg-white',
              )}
            >
              <AnjaliIcon className="size-[18px]" />
            </span>
          )}

          {/* The writer's own request has no joined hands — they cannot pray
              for it — so the same corner holds its delete. A span, not a
              button, for the same reason as the hands: the card may itself
              be a button. Its own tap, so it never toggles the selection. */}
          {request.is_mine && (
            <span
              role="button"
              tabIndex={0}
              aria-label={t('prayerRequests.delete')}
              title={t('prayerRequests.delete')}
              onClick={(e) => {
                stopToggle(e)
                onDelete(request)
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                e.stopPropagation()
                onDelete(request)
              }}
              className="ml-auto flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-[color:var(--card-chip)] text-[color:var(--card-muted)] transition-colors hover:bg-white hover:text-destructive"
            >
              <Trash2 className="size-4" />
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
  const intentionText = useIntentionText()
  const { hasIdentity, guest } = useAuth()
  const [body, setBody] = useState('')

  // Deliberately not focused on arrival: the box opens into its larger form
  // only when the writer taps into it, so the page does not open with a
  // keyboard up or a form already unfolded.
  /**
   * The intention the writer picked, or null for "whatever this space opens
   * on" — Metta. Held as an override rather than seeded with that default,
   * so the catalog arriving a moment later cannot leave the composer on a
   * slug this space does not serve.
   */
  const [intention, setIntention] = useState<string | null>(null)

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
        wb_event_id: eventId,
        has_intention: !!payload.intention,
        intention: payload.intention,
        signed_in: !!auth.currentUser,
      })
      setBody('')
      // Back to Metta, not to the last thing posted: every request starts
      // on the default.
      setIntention(null)
      onPosted(created)
    },
  })

  /** The catalog in the order this space shows it. */
  const intentionOptions = useMemo(
    () =>
      [...(intentions?.intentions ?? [])].sort(
        (a, b) => a.display_order - b.display_order,
      ),
    [intentions],
  )

  /** The intention the request will carry: the writer's pick, else Metta. */
  const chosen = intention ?? defaultIntentionSlug(intentionOptions)

  /** The colour the request will carry; the box takes its tint and edge from it. */
  const chosenColor =
    intentionOptions.find((option) => option.slug === chosen)?.color ||
    intentionBorderFromCatalog(chosen, undefined)

  const trimmed = body.trim()

  /**
   * One line and nothing else until there is something to send. Writing
   * opens the box into the intentions, the count and the submit button, all
   * inside its foot — an empty composer is a single field rather than a
   * form.
   */
  const open = trimmed.length > 0

  const submit = () => {
    if (!trimmed || trimmed.length > BODY_MAX_LENGTH) return
    // Read the guest name when the post goes out: a guest identity chosen in
    // the dialog just now is not in this render's `guest` yet.
    const send = (guestName?: string) =>
      mutation.mutate({
        body: trimmed,
        ...(chosen ? { intention: chosen } : {}),
        ...(guestName ? { display_name: guestName } : {}),
      })
    if (!hasIdentity) {
      // Signed in through the dialog: no guest identity is stored, so no name.
      onRequireIdentity(() => send(auth.currentUser ? undefined : loadGuestIdentity()?.name))
      return
    }
    send(guest?.name)
  }

  /**
   * Whether the composer is in use — the textarea itself focused, or an
   * intention button just clicked (which moves focus to the button, still
   * inside this form) — rather than sitting at rest as a single closed line.
   * Both the intention picker's own visibility and the box's colour follow
   * this, so the picker appears exactly when there is a colour for it to
   * set, and collapses away again once the writer is done rather than
   * sitting permanently under the panel's heading.
   */
  const [focused, setFocused] = useState(false)
  const showIntentions = focused || open

  return (
    <form
      className="flex flex-col"
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        // Focus moving from the box to an intention button, or back, is
        // still inside the form and so still "in use".
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      {intentionOptions.length > 0 && (
        /* Always mounted and opened by animating its row height from 0, so
           the form unfolds instead of jumping; `inert` while closed keeps
           the hidden buttons out of the tab order. */
        <div
          inert={!showIntentions}
          className={cn(
            'grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none',
            showIntentions ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
          )}
        >
          <div className="min-h-0 overflow-hidden">
          <div className="px-4 pb-2 pt-3">
          <fieldset
          className="flex flex-col gap-2"
          // A tap on a disc must not pull focus off the form first: the
          // blur check above only sees it land on the disc if this runs.
          onMouseDown={(e) => e.preventDefault()}
        >
          <legend className="pb-1 text-sm font-medium text-[#222222]">
            {t('prayerRequests.chooseIntention')}
          </legend>
          {/* Six to a row, so the six intentions of the spec all sit on one
              line and nobody has to scroll to find the one they came for.
              Fixed columns rather than wrapping: equal widths keep the discs
              on a grid, and a seventh intention starts a second row of six. */}
          <div
            role="radiogroup"
            aria-label={t('prayerRequests.chooseIntention')}
            // No gap between the columns, and reaching a little into the
            // form's own padding: all the width there is goes to the names,
            // which is what keeps each of them on one line. The discs are
            // centred in their column, so losing the gap does not crowd
            // them — it is only the labels that were running out of room.
            className="-mx-1 grid grid-cols-6 gap-y-3"
          >
            {intentionOptions.map((option) => {
              const on = chosen === option.slug
              const { label, description } = intentionText(option)
              return (
                <button
                  key={option.slug}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  title={description || label}
                  onClick={() => setIntention(option.slug)}
                  className="flex w-full min-w-0 flex-col items-center gap-1"
                >
                  <span
                    // A border in a darker shade of the disc's own colour,
                    // so a pale intention still reads as a disc on white.
                    className={cn(
                      'size-8 shrink-0 rounded-full border-2 ring-2 ring-offset-2 transition sm:size-9',
                      on ? 'ring-[#222222]' : 'ring-transparent',
                    )}
                    style={{
                      backgroundColor: option.color,
                      // Only a white disc needs an edge, or it vanishes on
                      // the white form; a coloured one is its own edge.
                      borderColor: isNearWhite(option.color) ? '#d4d4d4' : 'transparent',
                    }}
                  />
                  <span
                    // The name as the catalog and the translation table
                    // write it ("Metta", "Deceased"), not lowercased: these
                    // are the names of the six, and a run of small grey
                    // lower-case words under the discs is hard to read at a
                    // glance. Body ink rather than faded grey for the same
                    // reason — the ring on the disc and the weight here are
                    // what mark the chosen one.
                    //
                    // Sized so one name is one line. The longest of the six
                    // is "Protection": in Geist at 600 (the chosen one's
                    // weight) it measures 49.2px at 10px with
                    // `tracking-tight` and 54.2px at 11px, against columns
                    // of 50.7px on a 360px phone and 56px in the 360px
                    // column `lg` lays out. So 10px up to `lg` and 11px
                    // from there, each with about 3% to spare. Two words
                    // ("Safe birth") still take two lines, which is right;
                    // it was one word broken in half that read as a bug.
                    className={cn(
                      'w-full text-center text-[10px] leading-tight tracking-tight break-words lg:text-[11px]',
                      on
                        ? 'font-semibold text-[#222222]'
                        : 'font-medium text-[#3D3D3A]',
                    )}
                  >
                    {label}
                  </span>
                </button>
              )
            })}
          </div>
        </fieldset>
          </div>
          </div>
        </div>
      )}

      <div className="relative px-3 py-3">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={BODY_MAX_LENGTH}
          placeholder={t('prayerRequests.composerPlaceholder')}
          aria-label={t('prayerRequests.composerPlaceholder')}
          // In use: a very light wash of the intention's own colour and a
          // darker shade of it for the edge, mixed in CSS from the catalog
          // colour so each space's own palette is honoured.
          style={
            showIntentions
              ? {
                  backgroundColor: `color-mix(in srgb, ${chosenColor} 12%, white)`,
                  borderColor: `color-mix(in srgb, ${chosenColor} 60%, black)`,
                }
              : undefined
          }
          className={cn(
            'block w-full resize-none rounded-2xl border p-4 text-sm text-[#3D3D3A] placeholder:text-[#4a443f] outline-none',
            // Height is animated, which `rows` cannot be: one line at rest,
            // a modest box in use with room for the count and the post
            // button inside its foot.
            'transition-[height,background-color,border-color,padding] duration-300 ease-out motion-reduce:transition-none',
            showIntentions ? 'h-32 pb-12' : 'h-14 border-[#e6dfd3] bg-[#faf7f2]',
          )}
        />
        {showIntentions && (
          <div className="absolute inset-x-6 bottom-5 flex items-center justify-end gap-2">
            <span className="text-xs text-muted-foreground">
              {body.length}/{BODY_MAX_LENGTH}
            </span>
            <Button type="submit" size="sm" disabled={!trimmed || mutation.isPending}>
              {mutation.isPending ? t('common.loading') : t('prayerRequests.submit')}
            </Button>
          </div>
        )}
      </div>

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
  const { user, guest, hasIdentity } = useAuth()
  const { current: uiLanguage, setLocale } = useLocale()
  const [dialogOpen, setDialogOpen] = useState(false)
  const pendingAction = useRef<(() => void) | null>(null)
  const [prayError, setPrayError] = useState<string>()
  const [filter, setFilter] = useState<RequestFilter>('newest')
  /** The viewer's own request they asked to delete, while the confirm is up. */
  const [pendingDelete, setPendingDelete] = useState<PrayerRequest | null>(null)

  // Mine needs an identity to match requests against. Without one there is
  // nothing to show under it, so the second chip is oldest first instead.
  const filters: RequestFilter[] = ['newest', hasIdentity ? 'mine' : 'oldest']
  // A choice no longer on offer — Mine after signing out, Oldest once an
  // identity is chosen — falls back to Newest.
  const activeFilter: RequestFilter = filters.includes(filter) ? filter : 'newest'
  const showingMine = activeFilter === 'mine'
  const sort: RequestSort = activeFilter === 'oldest' ? 'oldest' : 'newest'

  // The caller's identity changes my_prayer_count, so it is part of the key.
  const viewer = user?.uid ?? guest?.key ?? 'anonymous'
  const queryKey = ['eventPrayerRequests', eventId, language, viewer, sort]

  const { data, isLoading, error, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey,
      queryFn: ({ pageParam }) => fetchPrayerRequests(eventId, pageParam, language, sort),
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
      track('prayer_bless', {
        wb_event_id: eventId,
        signed_in: !!auth.currentUser,
        surface: 'requests_list',
      })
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

  const remove = useMutation({
    mutationFn: async (request: PrayerRequest) => {
      try {
        await api.delete(`/api/v1/events/${eventId}/prayer-requests/${request.id}`)
      } catch (e) {
        // Already gone — deleted from another tab or the app: the card goes
        // either way, which is what the writer asked for. Only the route's
        // own 404: a bare one is a backend without the route, not a delete.
        const gone =
          isAxiosError(e) &&
          e.response?.status === 404 &&
          e.response.data?.detail === 'NOT_A_PRAYER_REQUEST'
        if (!gone) throw e
      }
    },
    onSuccess: (_, request) => {
      track('prayer_request_delete', {
        wb_event_id: eventId,
        signed_in: !!auth.currentUser,
      })
      // A ticked request must not be chanted for after it is gone.
      if (selectedIds.has(request.id)) onToggleSelected(request)
      // Out of every list of this event held — each language and order —
      // straight away, then refetched so the totals are the server's.
      queryClient.setQueriesData<InfiniteData<PrayerRequestsResponse>>(
        { queryKey: ['eventPrayerRequests', eventId] },
        (old) => {
          if (!old) return old
          const held = old.pages.some((page) =>
            page.prayer_requests.some((entry) => entry.id === request.id),
          )
          if (!held) return old
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              prayer_requests: page.prayer_requests.filter(
                (entry) => entry.id !== request.id,
              ),
              total: Math.max(page.total - 1, 0),
            })),
          }
        },
      )
      queryClient.invalidateQueries({ queryKey: ['eventPrayerRequests', eventId] })
      setPendingDelete(null)
    },
  })

  const closeDelete = () => {
    if (remove.isPending) return
    setPendingDelete(null)
    remove.reset()
  }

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
      // Floats on every tap, before the server answers, like a tapped heart,
      // and the flowers come down as it goes up.
      showFloatingMantra({ origin, text: mantraText, accent: request.intention?.color })
      showFallingFlowers(request.intention?.color)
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

  const allRequests = useMemo(
    () => data?.pages.flatMap((page) => page.prayer_requests) ?? [],
    [data],
  )
  const requests = useMemo(
    () => (showingMine ? allRequests.filter((request) => request.is_mine) : allRequests),
    [allRequests, showingMine],
  )
  const total = showingMine ? requests.length : (data?.pages[0]?.total ?? 0)

  // The server has no "mine" filter, so the viewer's own requests are found
  // by walking the list; keep loading until it is all in, so the filter and
  // its count are complete rather than whatever the first page held.
  useEffect(() => {
    if (showingMine && hasNextPage && !isFetchingNextPage) fetchNextPage()
  }, [showingMine, hasNextPage, isFetchingNextPage, fetchNextPage])


  return (
    // From `lg` up the shell gives this a column of a known height, so the
    // panel takes what is left in it rather than capping itself: whatever
    // follows it there — the chant bar — then keeps its place under it.
    <section className="flex flex-col overflow-hidden rounded-lg border border-[#ECECEC] lg:min-h-0 lg:flex-1">
      <header className="flex items-center justify-between gap-2 border-b border-[#ECECEC] px-4 py-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 className="truncate text-base font-medium text-[#3D3D3A]">
            {t('prayerRequests.title')}
          </h2>
        </div>

        {/* This tab's own language control, on a phone only: the requests
            are read here, so the language is changed here rather than on
            whichever other tab the viewer last had open. From `lg` up both
            panes are on screen at once and one page-wide control would do,
            so this one stands down. Changing it switches the whole page,
            the requests with it — they are served in the interface
            language. */}
        <LanguageMenu
          className="-mr-2 min-w-0 border border-[#e8e6e3] lg:hidden"
          label={t('languages.uiLanguage')}
          items={APP_LANGUAGES.map(({ code, nativeName }) => ({
            value: code,
            language: code,
            label: nativeName,
          }))}
          value={uiLanguage}
          onPick={setLocale}
          showValue
        />
      </header>

      <Composer
        eventId={eventId}
        onRequireIdentity={requireIdentity}
        onPosted={handlePosted}
      />

      <div className="flex items-center justify-between gap-2 px-4 pb-2">
        {/* Newest and Mine with an identity; Newest and Oldest without. */}
        <div role="group" className="flex items-center gap-1.5">
          {filters.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeFilter === key}
              onClick={() => setFilter(key)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                activeFilter === key
                  ? 'border-[#362a26] bg-[#362a26] text-white'
                  : 'border-[#e6dfd3] bg-[#faf7f2] text-[#3D3D3A] hover:bg-[#f1ebe0]',
              )}
            >
              {t(FILTER_LABEL_KEYS[key])}
            </button>
          ))}
        </div>
        {total > 0 && (
          <p className="text-xs font-medium text-[#3D3D3A]">
            {t('prayerRequests.totalCount', { count: total })}
          </p>
        )}
      </div>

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
                onDelete={setPendingDelete}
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

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) closeDelete()
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t('prayerRequests.deleteTitle')}</DialogTitle>
            <DialogDescription>{t('prayerRequests.deleteBody')}</DialogDescription>
          </DialogHeader>
          {/* Which request, so a writer with several knows it is the right one. */}
          {pendingDelete && (
            <p className="line-clamp-3 whitespace-pre-line break-words rounded-lg bg-[#faf7f2] px-3 py-2 text-sm text-[#3D3D3A]">
              {pendingDelete.body}
            </p>
          )}
          {remove.isError && (
            <p className="text-xs text-destructive">{deleteErrorMessage(remove.error, t)}</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={closeDelete} disabled={remove.isPending}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => pendingDelete && remove.mutate(pendingDelete)}
            >
              {remove.isPending ? t('common.loading') : t('prayerRequests.deleteConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
