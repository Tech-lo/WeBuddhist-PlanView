import { useQuery } from '@tanstack/react-query'
import { useWordedT } from './request-wording'
import { fetchEditionLines } from '@/services/library/lines'

/**
 * Chant-along text (sample.md 12), as the words on the page.
 *
 * The mock picks out the line being chanted and greys the rest, but nothing
 * in the data says when a line is sung: the collection's audio carries only
 * a total `duration_ms`, and the library's segments carry character offsets,
 * not times. Guessing from the elapsed fraction looked right and drifted,
 * which is worse than not guessing — it points at the wrong line to someone
 * reading along. So every line is set the same until real timings exist, and
 * the reader keeps their own place.
 */
function ChantText({ editionId }: { editionId: string }) {
  const t = useWordedT()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['editionLines', editionId],
    queryFn: () => fetchEditionLines(editionId),
    staleTime: 60 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const lines = data ?? []

  if (isLoading) {
    return (
      <p className="py-10 text-center text-sm text-[#6b6560]">{t('common.loading')}</p>
    )
  }
  if (isError || lines.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-[#6b6560]">
        {t('chant.textUnavailable')}
      </p>
    )
  }

  return (
    <ol className="flex flex-col gap-4 py-6">
      {lines.map((line, index) => (
        <li
          key={index}
          className="text-center text-lg leading-relaxed text-[#222222]"
        >
          {line}
        </li>
      ))}
    </ol>
  )
}

export default ChantText
