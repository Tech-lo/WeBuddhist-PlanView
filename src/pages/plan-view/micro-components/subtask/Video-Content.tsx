import { extractYouTubeId } from '@/lib/utils'

/**
 * `autoPlay` starts the video as soon as it is embedded. Browsers only allow
 * that without a gesture when the player is muted, so autoplay implies muted
 * — the viewer unmutes from the player's own control.
 */
const VideoContent = ({
    content,
    autoPlay = false,
}: {
    content: string
    autoPlay?: boolean
}) => {
    const videoId = extractYouTubeId(content)
    if (!videoId) {
        return (
            <a
                href={content}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block break-all text-sm text-[#1a1a1a] underline decoration-[#9a9a9a] decoration-1 underline-offset-4 transition-colors hover:decoration-[#1a1a1a]"
            >
                {content}
            </a>
        )
    }
    const params = new URLSearchParams({ playsinline: '1' })
    if (autoPlay) {
        params.set('autoplay', '1')
        params.set('mute', '1')
    }

    return (
        <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#ECECEC] bg-black">
            <iframe
                src={`https://www.youtube.com/embed/${videoId}?${params}`}
                title="Video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
            />
        </div>
    )
}

export default VideoContent