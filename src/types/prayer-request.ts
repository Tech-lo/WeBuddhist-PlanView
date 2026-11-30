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

/** Languages prayer requests are translated into. */
export type PrayerLanguage = 'EN' | 'BO' | 'ZH'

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
  is_completed: boolean
  created_at?: string | null
}

export interface PrayerRequestsResponse {
  prayer_requests: PrayerRequest[]
  skip: number
  limit: number
  total: number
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
