import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { ExternalLink, Heart, MessageCircle } from 'lucide-react'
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

function PostMedia({ media }: { media: GroupPostMedia[] }) {
  const visual = media.filter((m) => m.url && m.media_type !== 'AUDIO')
  const audio = media.filter((m) => m.url && m.media_type === 'AUDIO')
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
              <img
                key={m.id}
                src={m.url!}
                alt=""
                loading="lazy"
                className={`w-full rounded-lg object-cover ${
                  visual.length > 1 ? 'aspect-square' : 'max-h-[480px]'
                }`}
              />
            ),
          )}
        </div>
      )}
      {audio.map((m) => (
        <audio key={m.id} src={m.url!} controls preload="none" className="w-full" />
      ))}
    </div>
  )
}

function PostItem({ post }: { post: GroupPost }) {
  const { t } = useTranslation()
  const dateLocale = useDateLocale()
  const author = post.creator_name || post.group_name

  return (
    <li className="flex flex-col gap-3 border-b border-[#ECECEC] py-5 last:border-b-0">
      <div className="flex items-center gap-2">
        {(post.creator_image_url || post.group_avatar_url) && (
          <img
            src={(post.creator_image_url || post.group_avatar_url)!}
            alt=""
            className="h-8 w-8 shrink-0 rounded-full object-cover"
          />
        )}
        <div className="min-w-0">
          {author && <p className="truncate text-sm font-medium text-[#3D3D3A]">{author}</p>}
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
            <PostItem key={post.id} post={post} />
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
