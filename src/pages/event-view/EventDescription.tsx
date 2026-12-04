import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * The event's description, rendered as Markdown.
 *
 * Its own module so that it can be loaded on its own: `react-markdown` with
 * `remark-gfm` is 200 kB (60 kB gzipped), more than the whole event page
 * around it, and the description sits below the video — nobody is waiting on
 * it to see the ceremony. `EventView` pulls it in lazily and shows the plain
 * text meanwhile, so the words are there either way and only their shaping
 * arrives late.
 */
export default function EventDescription({
  text,
  className,
  lang,
}: {
  text: string
  className: string
  lang?: string
}) {
  return (
    <div lang={lang} className={className}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  )
}
