import { useEffect, useRef, useState, type ReactNode } from 'react'

interface PopupMenuProps {
  /** Name of the button for screen readers. */
  label: string
  icon: ReactNode
  buttonClass: string
  /** Size and position of the popup. */
  popupClass: string
  className?: string
  children: (close: () => void) => ReactNode
}

/** A button that opens a small menu. Closes on a click outside it and with Esc. */
export function PopupMenu({ label, icon, buttonClass, popupClass, className = '', children }: PopupMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setIsOpen(false)
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setIsOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <div ref={rootRef} className={className}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className={`grid flex-none place-items-center aria-expanded:border-primary aria-expanded:text-primary ${buttonClass}`}
      >
        {icon}
      </button>
      {isOpen && (
        <div
          className={`absolute z-40 rounded-panel border border-border bg-surface font-normal text-text shadow-[0_16px_40px_var(--color-menu-shadow)] ${popupClass}`}
        >
          {children(() => setIsOpen(false))}
        </div>
      )}
    </div>
  )
}

interface PopupMenuItemProps {
  icon: ReactNode
  isDanger?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}

export function PopupMenuItem({ icon, isDanger, disabled, onClick, children }: PopupMenuItemProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-14 font-medium disabled:cursor-not-allowed disabled:text-inactive pointer-coarse:min-h-11 ${
        isDanger ? 'text-danger enabled:hover:bg-danger-soft' : 'enabled:hover:bg-page-tint'
      }`}
    >
      {icon}
      {children}
    </button>
  )
}
