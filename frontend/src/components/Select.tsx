import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { CheckIcon, ChevronDownIcon } from './icons'

interface SelectProps<Value extends string> {
  label: string
  value: Value
  options: readonly { value: Value; label: string; isDisabled?: boolean }[]
  onChange: (value: Value) => void
  /** Shown before the chosen option. */
  icon?: ReactNode
  className?: string
}

/**
 * Dropdown list. Used instead of the browser's own one, whose list ignores our
 * styles and can be wider than the phone screen.
 */
export function Select<Value extends string>({
  label,
  value,
  options,
  onChange,
  icon,
  className = '',
}: SelectProps<Value>) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value))
  const [highlighted, setHighlighted] = useState(selectedIndex)

  function open() {
    setHighlighted(selectedIndex)
    setIsOpen(true)
  }

  function choose(index: number) {
    const option = options[index]
    if (!option || option.isDisabled) return
    onChange(option.value)
    setIsOpen(false)
  }

  function handleKeyDown(event: KeyboardEvent) {
    const isChoose = event.key === 'Enter' || event.key === ' '
    if (event.key === 'Tab') return setIsOpen(false)
    if (!isChoose && !['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape'].includes(event.key)) return
    if (event.key === 'Escape' && !isOpen) return

    event.preventDefault()
    const last = options.length - 1
    if (event.key === 'Escape') setIsOpen(false)
    else if (!isOpen) open()
    else if (isChoose) choose(highlighted)
    else if (event.key === 'ArrowDown') setHighlighted(Math.min(highlighted + 1, last))
    else if (event.key === 'ArrowUp') setHighlighted(Math.max(highlighted - 1, 0))
    else setHighlighted(event.key === 'Home' ? 0 : last)
  }

  return (
    <div className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-list` : undefined}
        aria-activedescendant={isOpen ? `${id}-${highlighted}` : undefined}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        onKeyDown={handleKeyDown}
        onBlur={() => setIsOpen(false)}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-control border border-input-border bg-surface px-2.5 text-left text-14 font-medium text-text"
      >
        {icon}
        <span className="flex-1 truncate">{options[selectedIndex]?.label}</span>
        <ChevronDownIcon size={16} />
      </button>
      {isOpen && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          // Keeps the focus on the button, so pressing an option does not close the list first.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-[min(320px,50dvh)] overflow-y-auto rounded-control border border-border bg-surface p-1 shadow-[0_8px_24px_var(--color-menu-shadow)]"
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={`${id}-${index}`}
              role="option"
              aria-selected={option.value === value}
              aria-disabled={option.isDisabled}
              onClick={() => choose(index)}
              onMouseEnter={() => setHighlighted(index)}
              className={`flex min-h-9 items-center justify-between gap-2 rounded-[6px] px-2.5 py-1.5 text-14 pointer-coarse:min-h-11 ${
                option.isDisabled ? 'cursor-not-allowed text-inactive' : 'cursor-pointer text-text'
              } ${
                index === highlighted ? 'bg-page-tint' : ''
              } ${option.value === value ? 'font-semibold' : ''}`}
            >
              {option.label}
              {option.value === value && (
                <span className="text-primary">
                  <CheckIcon size={16} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
