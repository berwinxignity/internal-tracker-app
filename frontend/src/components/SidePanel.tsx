import type { ReactNode } from 'react'

interface SidePanelProps {
  labelledBy: string
  onClose: () => void
  isWide?: boolean
  children: ReactNode
}

/** Panel on the right of the screen, full width on phones. Esc or a click beside it closes it. */
export function SidePanel({ labelledBy, onClose, isWide, children }: SidePanelProps) {
  return (
    <dialog
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        // A popup inside the panel sends this event too.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className={`m-0 ml-auto h-dvh max-h-none w-full ${isWide ? 'max-w-[460px]' : 'max-w-[420px]'} overflow-hidden bg-surface text-text shadow-[-16px_0_40px_var(--color-drawer-shadow)] backdrop:bg-scrim`}
    >
      <div className="flex h-full flex-col">{children}</div>
    </dialog>
  )
}
