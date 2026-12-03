import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { useWordedT } from './request-wording'
import { fetchEditionLines } from '@/services/library/lines'

/**
 * Chant-along text (sample.md 12): large lines, the current one picked out,
 * the rest greyed.
 *
 * There are no per-line timings anywhere in the data, so "current" is the
 * line the elapsed fraction lands on. Chant lines are not evenly spoken, so
 * this drifts — it is a reading aid that keeps roughly in step, not an
 * alignment. Real timings would have to come from the recording.
 */
function ChantText({
  editionId,
  progress,
}: {
  /** The chant's edition id — what a collection item's `text_id` holds. */
  editionId: string
  /** How far through the recording, 0 to 1. */
  progress: number
}) {
  const t = useWordedT()
  const listRef = useRef<HTMLOListElement>(null)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['editionLines', editionId],
    queryFn: () => fetchEditionLines(editionId),
    staleTime: 60 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const lines = data ?? []
  const current =
    lines.length === 0
      ? -1
      : Math.min(Math.floor(progress * lines.length), lines.length - 1)

  // Keep the current line in view, the way a lyrics sheet scrolls itself.
  useEffect(() => {
    const el = listRef.current?.children[current] as HTMLElement | undefined
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [current])

  if (isLoading) {
    return <p className="py-10 text-center text-sm text-[#6b6560]">{t('common.loading')}</p>
  }
  if (isError || lines.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-[#6b6560]">
        {t('chant.textUnavailable')}
      </p>
    )
  }

  return (
    <ol ref={listRef} className="flex flex-col gap-4 py-6">
      {lines.map((line, index) => (
        <li
          key={index}
          aria-current={index === current ? 'true' : undefined}
          className={cn(
            'text-center text-lg leading-relaxed transition-colors',
            index === current
              ? 'font-semibold text-[#222222]'
              : 'text-[#b5afa9]',
          )}
        >
          {line}
        </li>
      ))}
    </ol>
  )
}

export default ChantText
