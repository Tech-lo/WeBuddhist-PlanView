import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronDown, Globe } from 'lucide-react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/atom/popover'
import { contentLanguageFontClass } from '@/components/ui/molecules/ContentLanguageSelect'
import { nativeLanguageName } from '@/i18n/language-names'
import { cn } from '@/lib/utils'

export interface StreamMenuItem {
  /** Lowercase language code; handed back to `onPick`. */
  language: string
  /** The event has a video in this language. */
  live: boolean
}

/** The red blinking dot that marks a language with a live video. */
export function LiveDot() {
  return (
    <span className="relative flex size-2 shrink-0" role="img" aria-label="Live">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500 opacity-75" />
      <span className="relative inline-flex size-2 rounded-full bg-red-500" />
    </span>
  )
}

/**
 * "Stream: English ▾" under the live player: the page's one language
 * control. Picking a language plays its stream and moves the whole page
 * into it (see `handleVideoLanguageChange` in `EventView`).
 *
 * Every language is listed, stream or not: the ones with a video come first
 * and carry the live dot. Each is written in its own script, so a viewer who
 * cannot read the current one can still find theirs.
 */
function StreamMenu({
  items,
  value,
  onPick,
  className,
}: {
  items: readonly StreamMenuItem[]
  /** The language that is on. */
  value: string
  onPick: (language: string) => void
  className?: string
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex h-9 min-w-0 items-center gap-1.5 rounded-md text-[15px] text-[#222222] transition-colors hover:text-[#6b6560]',
            className,
          )}
        >
          {/* A globe in place of the word; the word stays for screen
              readers, so the button still says what it chooses. */}
          <Globe className="size-5 shrink-0" aria-hidden="true" />
          <span className="sr-only">{t('eventView.languageLabel')}</span>
          <span
            lang={value}
            className={cn('truncate font-medium', contentLanguageFontClass(value))}
          >
            {nativeLanguageName(value)}
          </span>
          <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
        </button>
      </PopoverTrigger>

      <PopoverContent align="start" className="max-h-72 w-56 gap-0 overflow-y-auto p-1.5">
        <div role="radiogroup" aria-label={t('eventView.videoLanguage')} className="flex flex-col">
          {items.map(({ language, live }) => {
            const on = language === value
            return (
              <button
                key={language}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  // Closed on every pick, the chosen one included.
                  setOpen(false)
                  if (!on) onPick(language)
                }}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-[#222222] transition-colors hover:bg-[#f3f1ee]',
                  on && 'font-semibold',
                )}
              >
                {live && <LiveDot />}
                <span
                  lang={language}
                  className={cn('min-w-0 flex-1 truncate', contentLanguageFontClass(language))}
                >
                  {nativeLanguageName(language)}
                </span>
                {on && <Check className="size-4 shrink-0" aria-hidden="true" />}
              </button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}

export default StreamMenu
