import { useId, useRef, type ChangeEvent, type KeyboardEvent, type Ref } from 'react'
import { common } from '../text/common'

export const emptyCode: readonly string[] = ['', '', '', '', '', '']

const sizes = {
  md: { row: 'gap-2 justify-between', box: 'tablet:h-14 tablet:w-12 tablet:text-22' },
  lg: { row: 'gap-2.5', box: 'tablet:h-[60px] tablet:w-[52px] tablet:text-24' },
}

interface CodeInputProps {
  label: string
  value: readonly string[]
  onChange: (value: readonly string[]) => void
  error?: string
  size?: 'md' | 'lg'
  firstBoxRef?: Ref<HTMLInputElement>
  /** Puts the cursor in the first box as soon as it is shown. For screens that only ask for the code. */
  autoFocus?: boolean
}

/** Six boxes for an authenticator code. Typing moves to the next box; a whole code can be pasted. */
export function CodeInput({ label, value, onChange, error, size = 'md', firstBoxRef, autoFocus }: CodeInputProps) {
  const errorId = useId()
  const rowRef = useRef<HTMLDivElement>(null)

  function focusBox(index: number) {
    const boxes = rowRef.current?.querySelectorAll('input')
    boxes?.[Math.min(Math.max(index, 0), value.length - 1)]?.focus()
  }

  function replaceDigit(position: number, digit: string) {
    onChange(value.map((current, index) => (index === position ? digit : current)))
  }

  function handleChange(index: number, event: ChangeEvent<HTMLInputElement>) {
    if (event.target.value === '') return replaceDigit(index, '')

    let digits = event.target.value.replace(/\D/g, '')
    // A second digit typed into a full box replaces the first one.
    const current = value[index]
    if (digits.length === 2 && current) digits = digits.replace(current, '')
    if (!digits) return

    onChange(value.map((existing, i) => digits[i - index] ?? existing))
    focusBox(index + digits.length)
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && !value[index] && index > 0) {
      event.preventDefault()
      replaceDigit(index - 1, '')
      focusBox(index - 1)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      focusBox(index + (event.key === 'ArrowLeft' ? -1 : 1))
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div
        ref={rowRef}
        role="group"
        aria-label={label}
        aria-describedby={error ? errorId : undefined}
        className={`flex ${sizes[size].row}`}
      >
        {value.map((digit, index) => (
          <input
            key={index}
            ref={index === 0 ? firstBoxRef : undefined}
            autoFocus={autoFocus && index === 0}
            aria-label={common.digit(index + 1)}
            aria-invalid={error ? true : undefined}
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            value={digit}
            onChange={(event) => handleChange(index, event)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onFocus={(event) => event.target.select()}
            className={`h-[52px] max-w-[52px] min-w-0 flex-1 rounded-box border border-input-border bg-surface text-center text-20 font-semibold text-text tablet:flex-none aria-invalid:border-danger ${sizes[size].box}`}
          />
        ))}
      </div>
      {error && (
        <span id={errorId} role="alert" className="text-13 font-medium text-danger">
          {error}
        </span>
      )}
    </div>
  )
}
