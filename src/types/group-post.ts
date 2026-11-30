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

/** Mirrors `GroupPostCommentDTO` from /api/v1/groups/author/posts/{post_id}/comments. */
export interface GroupPostCommentUser {
  first_name: string
  last_name?: string | null
  display_name?: string | null
  avatar_url?: string | null
}

export interface GroupPostComment {
  id: string
  post_id: string
  parent_comment_id?: string | null
  user: GroupPostCommentUser
  text: string
  created_at: string
  updated_at?: string | null
  like_count: number
  liked_by_me: boolean
}

export interface GroupPostCommentsResponse {
  comments: GroupPostComment[]
  skip: number
  limit: number
  total: number
}

/** POST .../likes on a post or a comment: the count after the like. */
export interface LikeResponse {
  liked: boolean
  like_count: number
}
