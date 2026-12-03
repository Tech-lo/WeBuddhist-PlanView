/** The slice of the library's /v2 shapes this page uses. */

export type LibraryPage<T> = {
  items: T[]
  has_more: boolean
}

export type SegmentLine = {
  start: number
  end: number
}

export type LibrarySegmentSpan = {
  id: string
  lines: SegmentLine[]
  type?: string
  reference?: string | null
}

export type LocalizedTitle = Record<string, string> | string | null

export type LibraryRecording = {
  id: string
  edition_id: string
  text_id: string
  title?: LocalizedTitle | null
  language?: string | null
  duration_ms?: number | null
  format?: string
}
