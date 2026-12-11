import type { ReactNode } from 'react'

interface LargeDialogProps {
  labelledBy: string
  onClose: () => void
  children: ReactNode
}

/** Large popup in the middle of the screen, full screen on phones. Esc or a click beside it closes it. */
export function LargeDialog({ labelledBy, onClose, children }: LargeDialogProps) {
  return (
    <dialog
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        // Closing a file window inside the popup also sends this event.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="m-auto h-dvh max-h-none w-full max-w-none overflow-hidden bg-surface text-text backdrop:bg-scrim tablet:h-[calc(100dvh-80px)] tablet:w-[calc(100%-64px)] tablet:max-w-[1280px] tablet:rounded-card tablet:shadow-[0_20px_50px_var(--color-menu-shadow)]"
    >
      <div className="flex h-full flex-col">{children}</div>
    </dialog>
  )
}
