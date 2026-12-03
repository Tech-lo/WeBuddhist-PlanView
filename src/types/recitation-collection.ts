/** Mirrors GET /api/v1/author/groups/recitation-collections/{collection_id}. */

/** One recording on a collection item (the backend's `GroupAssetDTO`). */
export interface RecitationAudio {
  id: string
  title?: string | null
  file_name?: string | null
  /** Presigned, and the only place a chant's audio comes from: the library
   * serves the texts but carries no recordings. */
  asset_url?: string | null
  mime_type?: string | null
  duration_ms?: number | null
  reciter_name?: string | null
  image_url?: string | null
}

export interface RecitationCollectionItem {
  id: string
  /** An edition id, not always a UUID: pecha-style text ids live here too. */
  text_id: string
  /** Null when the collection was asked for without `text_details`. */
  title?: string | null
  language?: string | null
  display_order: number
  /** Ordered by display order; empty when the space uploaded no recording. */
  audio?: RecitationAudio[]
}

export interface RecitationCollectionDetail {
  id: string
  group_id: string
  name: string
  img_url?: string | null
  items: RecitationCollectionItem[]
}

/** A chant as the picker shows it: one item paired with its first playable
 * recording. Items with no playable audio are not chants you can chant to. */
export interface PlayableChant {
  itemId: string
  textId: string
  title: string
  /** The text's language, for fetching its words; null when unresolved. */
  language?: string | null
  audioUrl: string
  durationMs?: number | null
  reciterName?: string | null
}

/** Only `https`/`http` URLs can be fed to an <audio> element. */
export function hasPlayableAudio(url: string | null | undefined): boolean {
  const value = (url ?? '').trim()
  return value.startsWith('http://') || value.startsWith('https://')
}

/**
 * The collection's items as playable chants, in display order.
 *
 * A chant's name comes from the text when the backend resolved it
 * (`text_details`, on by default), and otherwise from the recording itself —
 * the same fallback the app makes, so a collection whose text lookup failed
 * still lists something a person can read.
 */
export function playableChants(
  detail: RecitationCollectionDetail | undefined,
): PlayableChant[] {
  if (!detail) return []
  return [...detail.items]
    .sort((a, b) => a.display_order - b.display_order)
    .flatMap((item) => {
      const audio = (item.audio ?? []).find((track) => hasPlayableAudio(track.asset_url))
      if (!audio) return []
      const title =
        item.title?.trim() || audio.title?.trim() || audio.file_name?.trim() || ''
      return [
        {
          itemId: item.id,
          textId: item.text_id,
          title,
          language: item.language,
          audioUrl: audio.asset_url!,
          durationMs: audio.duration_ms,
          reciterName: audio.reciter_name,
        },
      ]
    })
}
