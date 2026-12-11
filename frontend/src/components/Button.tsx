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
}

export function Button({ variant = 'primary', size = 'md', type = 'button', className = '', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={`flex items-center justify-center font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${colors[variant]} ${sizes[variant === 'primary' ? 'primary' : 'secondary'][size]} ${className}`}
      {...props}
    />
  )
}
