import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { CheckCircle2, HandHeart } from 'lucide-react'
import api from '@/lib/api'
import { Button } from '@/components/ui/atom/button'
import { useDateLocale } from '@/i18n/use-date-locale'
import type { PrayerRequest, PrayerRequestsResponse } from '@/types/prayer-request'

const PAGE_SIZE = 20

const fetchPrayerRequests = async (
  eventId: string,
  skip: number,
): Promise<PrayerRequestsResponse> => {
  const { data } = await api.get<PrayerRequestsResponse>(
    `/api/v1/events/${eventId}/prayer-requests`,
    { params: { skip, limit: PAGE_SIZE } },
  )
  return data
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

function PrayerRequestItem({ request }: { request: PrayerRequest }) {
  const { t } = useTranslation()
  const dateLocale = useDateLocale()
  const name = request.sender_name || t('prayerRequests.anonymous')

  return (
    <li className="flex flex-col gap-2 border-b border-[#ECECEC] py-4 last:border-b-0">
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
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground"
          >
            {initials(request.sender_name)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-[#3D3D3A]">{name}</p>
          {request.created_at && (
            <p className="text-xs text-muted-foreground">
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
          className="w-fit rounded-full px-2 py-0.5 text-xs font-medium"
          style={{
            color: request.intention.color,
            backgroundColor: `color-mix(in srgb, ${request.intention.color} 12%, transparent)`,
          }}
        >
          {request.intention.label}
        </span>
      )}

      <p className="whitespace-pre-line break-words text-sm leading-relaxed text-[#3D3D3A]">
        {request.body}
      </p>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <HandHeart className="h-3.5 w-3.5" />
          {t('prayerRequests.praying', { count: request.prayer_count })}
        </span>
        {request.is_completed && (
          <span className="flex items-center gap-1 text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t('prayerRequests.accomplished')}
          </span>
        )}
      </div>
    </li>
  )
}

export function PrayerRequests({ eventId }: { eventId: string }) {
  const { t } = useTranslation()

  const { data, isLoading, error, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ['eventPrayerRequests', eventId],
      queryFn: ({ pageParam }) => fetchPrayerRequests(eventId, pageParam),
      initialPageParam: 0,
      getNextPageParam: (last) => {
        const next = last.skip + last.prayer_requests.length
        return next < last.total ? next : undefined
      },
      retry: false,
      refetchOnWindowFocus: false,
    })

  const requests = data?.pages.flatMap((page) => page.prayer_requests) ?? []
  const total = data?.pages[0]?.total ?? 0

  return (
    <section className="flex flex-col rounded-lg border border-[#ECECEC] lg:max-h-[calc(100dvh-5rem)]">
      <header className="flex items-baseline justify-between gap-2 border-b border-[#ECECEC] px-4 py-3">
        <h2 className="text-base font-medium text-[#3D3D3A]">
          {t('prayerRequests.title')}
        </h2>
        {total > 0 && <span className="text-sm text-muted-foreground">{total}</span>}
      </header>

      <div className="flex-1 overflow-y-auto px-4">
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
          <ul>
            {requests.map((request) => (
              <PrayerRequestItem key={request.id} request={request} />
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
    </section>
  )
}

export default PrayerRequests
