import { common } from '../text/common'
import type { ButtonHTMLAttributes } from 'react'

const colors = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  danger: 'bg-danger-solid text-on-primary hover:bg-danger-solid-hover',
  dangerOutline: 'border border-danger-outline bg-surface text-danger hover:bg-danger-soft',
  secondary: 'border border-input-border bg-surface text-text',
}

const sizes = {
  primary: {
    sm: 'h-[42px] rounded-box text-15',
    md: 'h-[46px] rounded-control text-15',
    lg: 'h-12 rounded-box text-15',
    xs: 'h-8 rounded-control px-4 text-13',
    bar: 'h-10 rounded-control px-4 text-14 whitespace-nowrap',
    form: 'h-[46px] rounded-box px-[22px] text-15',
    dialog: 'h-[42px] rounded-control px-[18px] text-14',
  },
  secondary: {
    sm: 'h-[42px] rounded-control text-14',
    md: 'h-11 rounded-box text-14',
    lg: 'h-11 rounded-box text-14',
    xs: 'h-8 rounded-control px-4 text-13',
    bar: 'h-10 rounded-control px-4 text-14 whitespace-nowrap',
    form: 'h-[46px] rounded-box px-[22px] text-15',
    dialog: 'h-[42px] rounded-control px-[18px] text-14',
  },
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof colors
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'bar' | 'form' | 'dialog'
  /**
   * For a button that saves: 'busy' shows a spinner and 'done' a tick in place of the label, and the button keeps
   * its width. Leave it out for a plain button.
   */
  status?: 'idle' | 'busy' | 'done'
}

const layer = 'col-start-1 row-start-1 transition-[opacity,scale] duration-200 motion-reduce:transition-none'

export function Button({ variant = 'primary', size = 'md', type = 'button', status, className = '', children, ...props }: ButtonProps) {
  const look = `flex items-center justify-center font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${colors[variant]} ${sizes[variant === 'primary' ? 'primary' : 'secondary'][size]} ${className}`
  if (status === undefined) {
    return (
      <button type={type} className={look} {...props}>
        {children}
      </button>
    )
  }
  const isIdle = status === 'idle'
  return (
    <button type={type} aria-busy={status === 'busy'} className={`${look} ${isIdle ? '' : 'pointer-events-none'}`} {...props}>
      {/* The label, the spinner and the tick sit on top of each other, so the button never changes width. */}
      <span className="grid place-items-center">
        <span className={`${layer} flex items-center justify-center gap-2 ${isIdle ? '' : 'scale-90 opacity-0'}`}>{children}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          aria-hidden="true"
          className={`${layer} size-5 motion-safe:animate-spin ${status === 'busy' ? '' : 'scale-50 opacity-0'}`}
        >
          <circle cx="12" cy="12" r="9" strokeDasharray="40 20" />
        </svg>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`${layer} size-5 ${status === 'done' ? '' : 'scale-50 opacity-0'}`}
        >
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={status === 'done' ? 0 : 1}
            className="transition-[stroke-dashoffset] delay-100 duration-300 motion-reduce:transition-none"
          />
        </svg>
      </span>
      <span role="status" className="sr-only">
        {status === 'busy' ? common.buttonBusy : status === 'done' ? common.buttonDone : ''}
      </span>
    </button>
  )
}
