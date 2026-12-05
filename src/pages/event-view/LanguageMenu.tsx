import { useState } from 'react'
import { Check, ChevronDown, Globe } from 'lucide-react'

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/atom/popover'
import { contentLanguageFontClass } from '@/components/ui/molecules/ContentLanguageSelect'
import { cn } from '@/lib/utils'

export interface LanguageMenuItem<T extends string = string> {
  /** Handed back to `onPick`, and the row's key. */
  value: T
  /** The code the label is written in: sets `lang` and the script's font. */
  language: string
  /** The language's own name, in its own script. */
  label: string
  /** A second line — which stream, where a language has more than one. */
  note?: string
}

/**
 * A globe that opens the languages on offer.
 *
 * On a phone each tab carries one of its own: the stream pane's switches
 * stream, the requests pane's switches the interface. A row of named
 * buttons is what the wide layout has the room for — here there is a single
 * icon, and the names live inside it. A globe rather than the word
 * "language", which nobody should have to be able to read to find it.
 */
function LanguageMenu<T extends string>({
  items,
  value,
  onPick,
  label,
  className,
  align = 'end',
  showValue = false,
}: {
  items: readonly LanguageMenuItem<T>[]
  /** The item that is on. */
  value: T | undefined
  onPick: (value: T) => void
  /** Names the control and the group inside it; never shown. */
  label: string
  className?: string
  align?: 'start' | 'center' | 'end'
  /** Show the chosen language's name and a chevron beside the globe, so the
   * control says what is on rather than only where to change it. */
  showValue?: boolean
}) {
  const [open, setOpen] = useState(false)
  const current = items.find((item) => item.value === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            'flex shrink-0 items-center justify-center rounded-full text-[#222222] transition-colors hover:bg-[#f3f1ee]',
            showValue ? 'h-9 max-w-full gap-1.5 px-3' : 'size-9',
            className,
          )}
        >
          <Globe className="size-5 shrink-0" aria-hidden="true" />
          {showValue && current && (
            <>
              <span
                lang={current.language}
                className={cn(
                  'truncate text-sm font-medium',
                  contentLanguageFontClass(current.language),
                )}
              >
                {current.label}
              </span>
              <ChevronDown className="size-4 shrink-0 opacity-70" aria-hidden="true" />
            </>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align={align} className="w-56 gap-0 p-1.5">
        <div role="radiogroup" aria-label={label} className="flex flex-col">
          {items.map((item) => {
            const on = item.value === value
            return (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  // Closed on every pick, the chosen one included: the menu
                  // has said what it had to say.
                  setOpen(false)
                  if (!on) onPick(item.value)
                }}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-[#f3f1ee]',
                  on && 'font-semibold',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span
                    lang={item.language}
                    className={cn(
                      'block truncate text-sm',
                      contentLanguageFontClass(item.language),
                    )}
                  >
                    {item.label}
                  </span>
                  {item.note && (
                    <span className="block truncate text-xs font-normal text-[#6b6560]">
                      {item.note}
                    </span>
                  )}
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

export default LanguageMenu
