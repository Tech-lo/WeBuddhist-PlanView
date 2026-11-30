import { useEffect, useRef, useState } from 'react'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { InfiniteData, QueryKey } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { Dialog as DialogPrimitive } from 'radix-ui'
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  MessageCircle,
  Send,
  X,
} from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Button } from '@/components/ui/atom/button'
import { useDateLocale } from '@/i18n/use-date-locale'
import type {
  GroupPost,
  GroupPostComment,
  GroupPostCommentsResponse,
  GroupPostMedia,
  GroupPostsResponse,
  LikeResponse,
} from '@/types/group-post'
import IdentityDialog from './IdentityDialog'

const PAGE_SIZE = 10
const COMMENTS_PAGE_SIZE = 20
const COMMENT_MAX_LENGTH = 5000

/** Runs `then` once the viewer has a real account; guests are asked to sign in. */
type RequireSignIn = (then: () => void) => void

const fetchComments = async (postId: string, skip: number): Promise<GroupPostCommentsResponse> => {
  const { data } = await api.get<GroupPostCommentsResponse>(
    `/api/v1/groups/author/posts/${postId}/comments`,
    { params: { skip, limit: COMMENTS_PAGE_SIZE } },
  )
  return data
}

/** Likes or unlikes; the like call returns the new count, the unlike does not. */
const setLiked = async (path: string, liked: boolean): Promise<number | undefined> => {
  if (liked) {
    const { data } = await api.post<LikeResponse>(path)
    return data.like_count
  }
  await api.delete(path)
  return undefined
}

type Likeable = { id: string; like_count: number; liked_by_me: boolean }

/** Applies a like toggle to the item `id`, wherever it sits in a paged list. */
function patchLike<P, T extends Likeable>(
  data: InfiniteData<P> | undefined,
  items: (page: P) => T[],
  withItems: (page: P, items: T[]) => P,
  id: string,
  liked: boolean,
  count?: number,
): InfiniteData<P> | undefined {
  if (!data) return data
  return {
    ...data,
    pages: data.pages.map((page) =>
      withItems(
        page,
        items(page).map((item) =>
          item.id === id
            ? {
                ...item,
                liked_by_me: liked,
                like_count:
                  count ??
                  Math.max(0, item.like_count + (liked === item.liked_by_me ? 0 : liked ? 1 : -1)),
              }
            : item,
        ),
      ),
    ),
  }
}

function LikeButton({
  liked,
  count,
  label,
  onClick,
}: {
  liked: boolean
  count: number
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={liked}
      className={`flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-[#F5F5F4] ${
        liked ? 'text-rose-600' : ''
      }`}
    >
      <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
      {label}
      <span className="sr-only">{count}</span>
    </button>
  )
}

const commenterName = (comment: GroupPostComment) =>
  comment.user.display_name?.trim() ||
  [comment.user.first_name, comment.user.last_name].filter(Boolean).join(' ')

function PostComments({
  post,
  postsKey,
  requireSignIn,
}: {
  post: GroupPost
  postsKey: QueryKey
  requireSignIn: RequireSignIn
}) {
  const { t } = useTranslation()
  const dateLocale = useDateLocale()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [text, setText] = useState('')
  const [sendError, setSendError] = useState(false)
  const commentsKey = ['postComments', post.id]

  const { data, isLoading, error, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: commentsKey,
      queryFn: ({ pageParam }) => fetchComments(post.id, pageParam),
      initialPageParam: 0,
      getNextPageParam: (last) => {
        const next = last.skip + last.comments.length
        return next < last.total && last.comments.length > 0 ? next : undefined
      },
      refetchOnWindowFocus: false,
    })
  const comments = data?.pages.flatMap((page) => page.comments) ?? []

  const updateComments = (
    update: (
      data: InfiniteData<GroupPostCommentsResponse> | undefined,
    ) => InfiniteData<GroupPostCommentsResponse> | undefined,
  ) => queryClient.setQueryData<InfiniteData<GroupPostCommentsResponse>>(commentsKey, update)

  const bumpCommentCount = () =>
    queryClient.setQueryData<InfiniteData<GroupPostsResponse>>(
      postsKey,
      (old) =>
        old && {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            posts: page.posts.map((p) =>
              p.id === post.id ? { ...p, comment_count: p.comment_count + 1 } : p,
            ),
          })),
        },
    )

  const create = useMutation({
    mutationFn: async (body: string) => {
      const { data } = await api.post<GroupPostComment>(
        `/api/v1/groups/author/posts/${post.id}/comments`,
        { text: body },
      )
      return data
    },
    onMutate: () => setSendError(false),
    onSuccess: (comment) => {
      setText('')
      // Newest first, as the list comes from the server.
      updateComments(
        (old) =>
          old && {
            ...old,
            pages: old.pages.map((page, i) =>
              i === 0
                ? {
                    ...page,
                    comments: [comment, ...page.comments],
                    total: page.total + 1,
                  }
                : page,
            ),
          },
      )
      bumpCommentCount()
    },
    onError: () => setSendError(true),
  })

  const likeComment = useMutation({
    mutationFn: ({ id, liked }: { id: string; liked: boolean }) =>
      setLiked(`/api/v1/groups/author/comments/${id}/likes`, liked),
    onMutate: ({ id, liked }) =>
      updateComments((old) =>
        patchLike(
          old,
          (p) => p.comments,
          (p, comments) => ({ ...p, comments }),
          id,
          liked,
        ),
      ),
    onSuccess: (count, { id, liked }) => {
      if (count !== undefined) {
        updateComments((old) =>
          patchLike(
            old,
            (p) => p.comments,
            (p, comments) => ({ ...p, comments }),
            id,
            liked,
            count,
          ),
        )
      }
    },
    onError: (_error, { id, liked }) =>
      updateComments((old) =>
        patchLike(
          old,
          (p) => p.comments,
          (p, comments) => ({ ...p, comments }),
          id,
          !liked,
        ),
      ),
  })

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const body = text.trim()
    if (!body || create.isPending) return
    // The text stays in the box while a guest signs in, then goes out.
    requireSignIn(() => create.mutate(body))
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-[#FAFAF9] p-3">
      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={COMMENT_MAX_LENGTH}
          rows={1}
          placeholder={user ? t('spacePosts.commentPlaceholder') : t('spacePosts.signInToComment')}
          aria-label={t('spacePosts.commentPlaceholder')}
          className="min-h-9 flex-1 resize-y rounded-md border border-[#ECECEC] bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button
          type="submit"
          size="sm"
          disabled={!text.trim() || create.isPending}
          aria-label={t('spacePosts.sendComment')}
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
      {sendError && <p className="text-xs text-destructive">{t('spacePosts.commentError')}</p>}

      {isLoading && (
        <p className="text-xs text-muted-foreground">{t('spacePosts.loadingComments')}</p>
      )}
      {error && <p className="text-xs text-muted-foreground">{t('spacePosts.commentsError')}</p>}
      {data && comments.length === 0 && (
        <p className="text-xs text-muted-foreground">{t('spacePosts.noComments')}</p>
      )}

      {comments.length > 0 && (
        <ul className="flex flex-col gap-3">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-2">
              {comment.user.avatar_url ? (
                <img
                  src={comment.user.avatar_url}
                  alt=""
                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ECECEC] text-xs font-medium text-[#3D3D3A]">
                  {commenterName(comment).charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs">
                  <span className="font-medium text-[#3D3D3A]">{commenterName(comment)}</span>{' '}
                  <span className="text-muted-foreground">
                    {formatDistanceToNow(parseISO(comment.created_at), {
                      addSuffix: true,
                      locale: dateLocale,
                    })}
                  </span>
                </p>
                <p className="whitespace-pre-line break-words text-sm text-[#3D3D3A]">
                  {comment.text}
                </p>
                <div className="text-xs text-muted-foreground">
                  <LikeButton
                    liked={comment.liked_by_me}
                    count={comment.like_count}
                    label={t('spacePosts.likes', { count: comment.like_count })}
                    onClick={() =>
                      requireSignIn(() =>
                        likeComment.mutate({
                          id: comment.id,
                          liked: !comment.liked_by_me,
                        }),
                      )
                    }
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {hasNextPage && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          disabled={isFetchingNextPage}
          onClick={() => fetchNextPage()}
        >
          {isFetchingNextPage ? t('common.loading') : t('spacePosts.loadMoreComments')}
        </Button>
      )}
    </div>
  )
}

// Public feed of the space's published posts; 404s for a private space, which
// the section treats as "nothing to show".
const fetchSpacePosts = async (groupId: string, skip: number): Promise<GroupPostsResponse> => {
  const { data } = await api.get<GroupPostsResponse>(`/api/v1/groups/author/${groupId}/posts`, {
    params: { skip, limit: PAGE_SIZE },
  })
  return data
}

const byOrder = <T extends { display_order: number }>(items: T[] | undefined) =>
  [...(items ?? [])].sort((a, b) => a.display_order - b.display_order)

/** Full-screen view of a post's images, like a web lightbox: the arrows (or
 * arrow keys) step through them; Esc or a click on the dark area closes. */
function ImageLightbox({
  images,
  index,
  onIndexChange,
  onClose,
}: {
  images: string[]
  index: number | null
  onIndexChange: (index: number) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const open = index !== null
  const current = index ?? 0
  const many = images.length > 1
  const step = (delta: number) => onIndexChange((current + delta + images.length) % images.length)

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 data-open:animate-in data-open:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex items-center justify-center outline-none"
          aria-describedby={undefined}
          onKeyDown={(e) => {
            if (!many) return
            if (e.key === 'ArrowRight') step(1)
            if (e.key === 'ArrowLeft') step(-1)
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose()
          }}
        >
          <DialogPrimitive.Title className="sr-only">
            {t('spacePosts.imageViewer')}
          </DialogPrimitive.Title>
          {open && (
            <img
              src={images[current]}
              alt=""
              className="max-h-[90dvh] max-w-[92vw] select-none object-contain"
            />
          )}

          <DialogPrimitive.Close
            className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label={t('spacePosts.close')}
          >
            <X className="h-5 w-5" />
          </DialogPrimitive.Close>

          {many && (
            <>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label={t('spacePosts.previousImage')}
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label={t('spacePosts.nextImage')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
              <span className="absolute bottom-4 left-1/2 -translate-x-1/2 text-sm text-white/80">
                {current + 1} / {images.length}
              </span>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function PostMedia({ media }: { media: GroupPostMedia[] }) {
  const { t } = useTranslation()
  const [zoomed, setZoomed] = useState<number | null>(null)
  const visual = media.filter((m) => m.url && m.media_type !== 'AUDIO')
  const audio = media.filter((m) => m.url && m.media_type === 'AUDIO')
  const images = visual.filter((m) => m.media_type === 'IMAGE').map((m) => m.url!)
  if (!visual.length && !audio.length) return null

  return (
    <div className="flex flex-col gap-2">
      {visual.length > 0 && (
        <div className={`grid gap-2 ${visual.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {visual.map((m) =>
            m.media_type === 'VIDEO' ? (
              <video
                key={m.id}
                src={m.url!}
                poster={m.thumbnail_url ?? undefined}
                controls
                preload="metadata"
                className="w-full max-h-[480px] rounded-lg bg-black object-contain"
              />
            ) : (
              <button
                key={m.id}
                type="button"
                onClick={() => setZoomed(images.indexOf(m.url!))}
                aria-label={t('spacePosts.zoomImage')}
                className="block w-full cursor-zoom-in overflow-hidden rounded-lg"
              >
                <img
                  src={m.url!}
                  alt=""
                  loading="lazy"
                  className={`w-full object-cover transition-transform hover:scale-[1.02] ${
                    visual.length > 1 ? 'aspect-square' : 'max-h-[480px]'
                  }`}
                />
              </button>
            ),
          )}
        </div>
      )}
      <ImageLightbox
        images={images}
        index={zoomed}
        onIndexChange={setZoomed}
        onClose={() => setZoomed(null)}
      />
      {audio.map((m) => (
        <audio key={m.id} src={m.url!} controls preload="none" className="w-full" />
      ))}
    </div>
  )
}

function PostItem({
  post,
  groupName,
  postsKey,
  requireSignIn,
}: {
  post: GroupPost
  groupName?: string | null
  postsKey: QueryKey
  requireSignIn: RequireSignIn
}) {
  const { t } = useTranslation()
  const dateLocale = useDateLocale()
  const queryClient = useQueryClient()
  const [showComments, setShowComments] = useState(false)

  const updatePosts = (liked: boolean, count?: number) =>
    queryClient.setQueryData<InfiniteData<GroupPostsResponse>>(postsKey, (old) =>
      patchLike(
        old,
        (p) => p.posts,
        (p, posts) => ({ ...p, posts }),
        post.id,
        liked,
        count,
      ),
    )

  // Optimistic, like a tapped heart; put back if the server refuses.
  const like = useMutation({
    mutationFn: (liked: boolean) => setLiked(`/api/v1/groups/author/posts/${post.id}/likes`, liked),
    onMutate: (liked) => updatePosts(liked),
    onSuccess: (count, liked) => {
      if (count !== undefined) updatePosts(liked, count)
    },
    onError: (_error, liked) => updatePosts(!liked),
  })
  // Posts speak for the space, so the space is named, not whoever wrote them.
  const spaceName = post.group_name || groupName

  return (
    <li className="flex flex-col gap-3 border-b border-[#ECECEC] py-5 last:border-b-0">
      <div className="flex items-center gap-2">
        {post.group_avatar_url && (
          <img
            src={post.group_avatar_url}
            alt=""
            className="h-8 w-8 shrink-0 rounded-full object-cover"
          />
        )}
        <div className="min-w-0">
          {spaceName && <p className="truncate text-sm font-medium text-[#3D3D3A]">{spaceName}</p>}
          <p className="text-xs text-muted-foreground">
            {formatDistanceToNow(parseISO(post.published_at), {
              addSuffix: true,
              locale: dateLocale,
            })}
          </p>
        </div>
      </div>

      {post.caption && (
        <p className="whitespace-pre-line break-words text-sm leading-relaxed text-[#3D3D3A]">
          {post.caption}
        </p>
      )}

      <PostMedia media={byOrder(post.media)} />

      {post.links.length > 0 && (
        <div className="flex flex-col gap-1">
          {byOrder(post.links).map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm underline underline-offset-4 break-all"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              {link.label ?? link.url}
            </a>
          ))}
        </div>
      )}

      <div className="-ml-1.5 flex items-center gap-2 text-xs text-muted-foreground">
        <LikeButton
          liked={post.liked_by_me}
          count={post.like_count}
          label={t('spacePosts.likes', { count: post.like_count })}
          onClick={() => requireSignIn(() => like.mutate(!post.liked_by_me))}
        />
        <button
          type="button"
          onClick={() => setShowComments((open) => !open)}
          aria-expanded={showComments}
          className="flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-[#F5F5F4]"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          {t('spacePosts.comments', { count: post.comment_count })}
        </button>
      </div>

      {showComments && (
        <PostComments post={post} postsKey={postsKey} requireSignIn={requireSignIn} />
      )}
    </li>
  )
}

/** The posts of the space (group) the event belongs to, newest first. */
export function SpacePosts({ groupId, groupName }: { groupId: string; groupName?: string | null }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { user, ready } = useAuth()
  const [dialogOpen, setDialogOpen] = useState(false)
  const pendingAction = useRef<(() => void) | null>(null)
  const postsKey = ['spacePosts', groupId]

  // Liking and commenting need an account: a guest name is not enough.
  const requireSignIn: RequireSignIn = (then) => {
    if (user) return then()
    pendingAction.current = then
    setDialogOpen(true)
  }

  // `liked_by_me` belongs to whoever is signed in: refetch when that changes.
  const uid = user?.uid ?? null
  const seenUid = useRef(uid)
  useEffect(() => {
    if (seenUid.current === uid) return
    seenUid.current = uid
    void queryClient.invalidateQueries({ queryKey: ['spacePosts', groupId] })
    void queryClient.invalidateQueries({ queryKey: ['postComments'] })
  }, [uid, groupId, queryClient])

  const { data, isLoading, error, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: postsKey,
      // Wait for a restored sign-in, so `liked_by_me` is the viewer's.
      enabled: ready,
      queryFn: ({ pageParam }) => fetchSpacePosts(groupId, pageParam),
      initialPageParam: 0,
      getNextPageParam: (last) => {
        const next = last.skip + last.posts.length
        return next < last.total && last.posts.length > 0 ? next : undefined
      },
      retry: false,
      refetchOnWindowFocus: false,
    })

  const posts = data?.pages.flatMap((page) => page.posts) ?? []

  // A private space (404) or a space with no posts: leave the section out.
  if (error || (data && posts.length === 0)) return null

  return (
    <section className="flex flex-col gap-1">
      <h2 className="text-lg font-medium text-[#3D3D3A]">
        {groupName ? t('spacePosts.titleNamed', { name: groupName }) : t('spacePosts.title')}
      </h2>

      {isLoading && <p className="py-4 text-sm text-muted-foreground">{t('spacePosts.loading')}</p>}

      {posts.length > 0 && (
        <ul>
          {posts.map((post) => (
            <PostItem
              key={post.id}
              post={post}
              groupName={groupName}
              postsKey={postsKey}
              requireSignIn={requireSignIn}
            />
          ))}
        </ul>
      )}

      <IdentityDialog
        open={dialogOpen}
        allowGuest={false}
        onOpenChange={(open) => {
          setDialogOpen(open)
          // Dismissed without signing in: drop the like or comment it was for.
          if (!open) pendingAction.current = null
        }}
        onDone={() => {
          const action = pendingAction.current
          pendingAction.current = null
          action?.()
        }}
      />

      {hasNextPage && (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          disabled={isFetchingNextPage}
          onClick={() => fetchNextPage()}
        >
          {isFetchingNextPage ? t('common.loading') : t('spacePosts.loadMore')}
        </Button>
      )}
    </section>
  )
}

export default SpacePosts
