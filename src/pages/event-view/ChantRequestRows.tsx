import { useState } from 'react'
import { ChevronDown, ChevronUp, Plus } from 'lucide-react'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { cn } from '@/lib/utils'
import { useDateLocale } from '@/i18n/use-date-locale'
import {
  intentionGradient,
  intentionInk,
  useIntentionText,
  type IntentionCardStyle,
} from './intentions'
import { AnjaliIcon } from './EventBottomNav'
import { useWordedT } from './request-wording'
import type { PrayerRequest } from '@/types/prayer-request'

function initials(name: string | null | undefined): string {
  if (!name) return '?'
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

/**
 * The requests being chanted for, above the player (sample.md 11 and 11a).
 *
 * Collapsed to one line by default so the whole set is in view while the
 * chant runs; tapping a row opens it for the full text, its intention and
 * time, and the Sādhu button. Each row carries its intention's gradient, the
 * same one the card on the requests page uses.
 */
function ChantRequestRows({
  requests,
  onPray,
  onAddOwn,
}: {
  requests: PrayerRequest[]
  onPray: (request: PrayerRequest, origin: { x: number; y: number }) => void
  onAddOwn: () => void
}) {
  const t = useWordedT()
  const dateLocale = useDateLocale()
  const intentionText = useIntentionText()
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <ul className="flex flex-col gap-2">
      <li>
        <button
          type="button"
          onClick={onAddOwn}
          className="flex w-full items-center gap-3 rounded-full bg-[#f3f1ee] px-3 py-2.5 text-left transition-colors hover:bg-[#ebe8e4]"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-[#222222]">
            <Plus className="size-4" />
          </span>
          <span className="text-sm font-medium text-[#222222]">
            {t('chant.addOwnRequest')}
          </span>
        </button>
      </li>

      {requests.map((request) => {
        const open = openId === request.id
        const name = request.sender_name || t('prayerRequests.anonymous')
        // These rows are always painted at full strength, so they take the
        // selected card's text colours whether open or not.
        const colors = intentionInk(request.intention?.slug, true)
        const rowStyle: IntentionCardStyle = {
          '--card-ink': colors.ink,
          '--card-muted': colors.muted,
          '--card-chip': colors.chip,
          background: intentionGradient(request.intention?.slug),
        }
        return (
          <li key={request.id}>
            <div
              className={cn('rounded-2xl', open ? 'px-3 py-3' : 'px-3 py-2.5')}
              style={rowStyle}
            >
              <button
                type="button"
                onClick={() => setOpenId(open ? null : request.id)}
                aria-expanded={open}
                className="flex w-full items-center gap-3 text-left"
              >
                {request.sender_avatar_url ? (
                  <img
                    src={request.sender_avatar_url}
                    alt=""
                    className="size-9 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--card-chip)] text-[11px] font-medium text-[#6b6560]"
                  >
                    {initials(request.sender_name)}
                  </span>
                )}

                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium text-[color:var(--card-ink)]">
                    {name}
                  </span>
                  {open ? (
                    <span className="truncate text-xs">
                      {request.intention && (
                        <span className="font-medium text-[color:var(--card-ink)]">
                          {intentionText(request.intention).label}
                        </span>
                      )}
                      {request.intention && request.created_at && (
                        <span className="text-[color:var(--card-muted)]"> · </span>
                      )}
                      {request.created_at && (
                        <span className="text-[color:var(--card-muted)]">
                          {formatDistanceToNow(parseISO(request.created_at), {
                            addSuffix: true,
                            locale: dateLocale,
                          })}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="truncate text-xs text-[color:var(--card-muted)]">
                      {request.body}
                    </span>
                  )}
                </span>

                <span aria-hidden className="shrink-0 text-[color:var(--card-muted)]">
                  {open ? (
                    <ChevronUp className="size-4" />
                  ) : (
                    <ChevronDown className="size-4" />
                  )}
                </span>
              </button>

              {open && (
                <>
                  <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-[color:var(--card-ink)]">
                    {request.body}
                  </p>
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        const box = e.currentTarget.getBoundingClientRect()
                        onPray(request, {
                          x: box.left + box.width / 2,
                          y: box.top + box.height / 2,
                        })
                      }}
                      aria-label={t('prayerRequests.pray')}
                      className="flex size-9 items-center justify-center rounded-full border border-white/60 bg-[color:var(--card-chip)] text-[#a9683f] transition-colors hover:bg-white"
                    >
                      <AnjaliIcon className="size-[18px]" />
                    </button>
                  </div>
                </>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export default ChantRequestRows
