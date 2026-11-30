import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { ChevronLeft, ChevronRight, ExternalLink, Heart, MessageCircle, X } from 'lucide-react'
import api from '@/lib/api'
import { Button } from '@/components/ui/atom/button'
import { useDateLocale } from '@/i18n/use-date-locale'
import type { GroupPost, GroupPostMedia, GroupPostsResponse } from '@/types/group-post'

const PAGE_SIZE = 10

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
  const step = (delta: number) =>
    onIndexChange((current + delta + images.length) % images.length)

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
          <DialogPrimitive.Title className="sr-only">{t('spacePosts.imageViewer')}</DialogPrimitive.Title>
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

function PostItem({ post, groupName }: { post: GroupPost; groupName?: string | null }) {
  const { t } = useTranslation()
  const dateLocale = useDateLocale()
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

      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Heart className="h-3.5 w-3.5" />
          {t('spacePosts.likes', { count: post.like_count })}
        </span>
        <span className="flex items-center gap-1">
          <MessageCircle className="h-3.5 w-3.5" />
          {t('spacePosts.comments', { count: post.comment_count })}
        </span>
      </div>
    </li>
  )
}

/** The posts of the space (group) the event belongs to, newest first. */
export function SpacePosts({ groupId, groupName }: { groupId: string; groupName?: string | null }) {
  const { t } = useTranslation()

  const { data, isLoading, error, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ['spacePosts', groupId],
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
            <PostItem key={post.id} post={post} groupName={groupName} />
          ))}
        </ul>
      )}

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
