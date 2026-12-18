import type { ReactNode } from 'react'

const widths = { sm: 'max-w-[480px]', md: 'max-w-[520px]', lg: 'max-w-[620px]', xl: 'max-w-[640px]' }

interface DialogProps {
  labelledBy: string
  onClose: () => void
  size?: keyof typeof widths
  children: ReactNode
}

/** Popup over the page. The browser keeps the keyboard inside it; Esc closes it. */
export function Dialog({ labelledBy, onClose, size = 'lg', children }: DialogProps) {
  return (
    <dialog
      ref={(element) => {
        if (element && !element.open) {
          element.showModal()
          // A popup that is not open yet cannot take the cursor, so autoFocus comes too early. Ask again now.
          element.querySelector<HTMLElement>('[data-autofocus]')?.focus()
        }
      }}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className={`mx-auto mt-[min(72px,5dvh)] mb-auto max-h-[90dvh] w-[calc(100%-24px)] ${widths[size]} overflow-y-auto overscroll-contain rounded-card bg-surface text-text shadow-[0_24px_60px_var(--color-dialog-shadow)] backdrop:bg-dialog-scrim`}
    >
      {children}
    </dialog>
  )
}
