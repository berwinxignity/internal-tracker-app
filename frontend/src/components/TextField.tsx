import { useId, type ComponentProps, type ReactNode } from 'react'

const sizes = {
  sm: 'h-[42px] rounded-control px-3 text-14',
  md: 'h-11 rounded-control px-3 text-15',
  lg: 'h-[46px] rounded-box px-3.5 text-15',
}

interface TextFieldProps extends ComponentProps<'input'> {
  label: ReactNode
  error?: string
  /** Help text under the input. Replaced by the error when there is one. */
  hint?: ReactNode
  fieldSize?: keyof typeof sizes
  /** Shown at the right end of the label row, for example a link. */
  labelAction?: ReactNode
}

export function TextField({ label, error, hint, fieldSize = 'md', labelAction, ...inputProps }: TextFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`

  return (
    <div className="flex flex-col gap-1.5 text-13 font-semibold text-label">
      <div className="flex justify-between">
        <label htmlFor={id}>{label}</label>
        {labelAction}
      </div>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={`w-full border border-input-border bg-surface font-normal text-text pointer-coarse:text-16 read-only:bg-inset read-only:text-body aria-invalid:border-danger ${sizes[fieldSize]}`}
        {...inputProps}
      />
      {error && (
        <span id={errorId} className="font-medium text-danger">
          {error}
        </span>
      )}
      {hint && !error && (
        <span id={hintId} className="text-12 font-normal text-muted">
          {hint}
        </span>
      )}
    </div>
  )
}
