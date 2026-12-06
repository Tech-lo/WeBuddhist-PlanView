import type { ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * A drawer that rises from the bottom of the screen over the page.
 *
 * It is drawn inside `container` (the app's shell) rather than on <body>, so
 * it sits within the frame the app is given: in an embed taller than the
 * screen, a body-level `fixed` drawer would land below the fold.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  container,
  children,
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  container: HTMLElement | null
  children: ReactNode
  className?: string
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal container={container ?? undefined}>
        <DialogPrimitive.Overlay
          className={cn(
            container ? 'absolute' : 'fixed',
            'inset-0 z-40 bg-black/40 duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
          )}
        />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            container ? 'absolute' : 'fixed',
            'inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85%] w-full max-w-[720px] flex-col rounded-t-2xl bg-background shadow-xl outline-none duration-300',
            'data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom',
            className,
          )}
        >
          <div className="relative flex shrink-0 items-center justify-center px-4 pb-2 pt-3">
            <span aria-hidden="true" className="absolute top-2 h-1 w-10 rounded-full bg-[#d9d4cf]" />
            <DialogPrimitive.Title className="pt-3 text-base font-semibold text-[#3D3D3A]">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close"
              className="absolute right-3 top-4 flex size-8 items-center justify-center rounded-full text-[#6b6560] hover:bg-muted"
            >
              <XIcon className="size-5" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom))]">
            {children}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
