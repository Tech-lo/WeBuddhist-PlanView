/** Mirrors `PublicPrayerRequestsResponse` from GET /api/v1/events/{event_id}/prayer-requests. */

export interface PrayerIntention {
  slug: string
  label: string
  color: string
  description: string
  display_order: number
}

export interface PrayerIntentionsResponse {
  intentions: PrayerIntention[]
}

/** A language code, uppercase (e.g. "EN", "HI", "ZH-HANS"). Requests are
 * translated into every site language; the backend reads any other as EN. */
export type PrayerLanguage = string

export interface PrayerRequest {
  id: string
  /** In the requested `language` when a translation is ready, else the original. */
  body: string
  /** The text as the sender wrote it. */
  original_body?: string | null
  source_language?: string | null
  /** `body` is a translation, not the original. */
  is_translated?: boolean
  /** Posted from guest mode: only a display name, no account. */
  is_guest?: boolean
  sender_name?: string | null
  sender_avatar_url?: string | null
  intention?: PrayerIntention | null
  /** Unique people praying. */
  prayer_count: number
  /** Every prayer summed. */
  total_prayer_count: number
  /** How many times the caller (signed-in user or guest) has prayed. */
  my_prayer_count?: number
  /** The caller posted it (as themselves or as this browser's guest). Own
   * requests have no Pray button. */
  is_mine?: boolean
  is_completed: boolean
  created_at?: string | null
}

/** One person praying, from GET
 * /api/v1/events/{event_id}/prayer-requests/{message_id}/praying-people.
 * Open to any viewer, whoever owns the request. */
export interface PrayingPerson {
  name?: string | null
  avatar_url?: string | null
  /** How many times this person prayed for the request. */
  prayer_count: number
}

export interface PrayingPeopleResponse {
  /** At most 10, heaviest pray-ers first. A guest who gave no name is not
   * listed, so prayer_count can exceed the list. */
  people: PrayingPerson[]
  /** Unique people praying, guests included. */
  prayer_count: number
}

/** The mantra floated up on each prayer: the event's, else its group's, else
 * its tradition's default. Only on the first page. */
export interface PrayerMantra {
  id: string
  language?: string | null
  title?: string | null
  mantra?: string | null
  pronunciation?: string | null
}

export interface PrayerRequestsResponse {
  prayer_requests: PrayerRequest[]
  skip: number
  limit: number
  total: number
  /** Left out when the event has none: the page uses its built-in one. */
  mantra?: PrayerMantra | null
}

export interface CreatePrayerRequestBody {
  body: string
  intention?: string
  /** Required for guests; ignored for signed-in users. */
  display_name?: string
}

export interface PrayerState {
  message_id: string
  prayer_count: number
  total_prayer_count: number
  my_prayer_count: number
}

export interface PrayResponse {
  prayers: PrayerState[]
}
