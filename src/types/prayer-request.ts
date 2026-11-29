/** Mirrors `PublicPrayerRequestsResponse` from GET /api/v1/events/{event_id}/prayer-requests. */

export interface PrayerIntention {
  slug: string
  label: string
  color: string
  description: string
  display_order: number
}

export interface PrayerRequest {
  id: string
  body: string
  sender_name?: string | null
  sender_avatar_url?: string | null
  intention?: PrayerIntention | null
  /** Unique people praying. */
  prayer_count: number
  /** Every prayer summed. */
  total_prayer_count: number
  is_completed: boolean
  created_at?: string | null
}

export interface PrayerRequestsResponse {
  prayer_requests: PrayerRequest[]
  skip: number
  limit: number
  total: number
}
