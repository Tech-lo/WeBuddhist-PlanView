/** Mirrors `GroupPostsResponse` from GET /api/v1/groups/author/{group_id}/posts. */

export type GroupPostMediaType = 'IMAGE' | 'VIDEO' | 'AUDIO'

export interface GroupPostMedia {
  id: string
  media_type: GroupPostMediaType
  /** Presigned; may be missing when the file could not be signed. */
  url?: string | null
  thumbnail_url?: string | null
  width?: number | null
  height?: number | null
  duration_ms?: number | null
  display_order: number
}

export interface GroupPostLink {
  id: string
  type: string
  url: string
  label?: string | null
  display_order: number
}

export interface GroupPost {
  id: string
  group_id: string
  group_name?: string | null
  group_avatar_url?: string | null
  caption?: string | null
  status: string
  published_at: string
  media: GroupPostMedia[]
  links: GroupPostLink[]
  creator_name?: string | null
  creator_image_url?: string | null
  like_count: number
  comment_count: number
  share_count: number
  created_at: string
  updated_at?: string | null
  liked_by_me: boolean
}

export interface GroupPostsResponse {
  posts: GroupPost[]
  skip: number
  limit: number
  total: number
}
