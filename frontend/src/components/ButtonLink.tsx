import { Link, type LinkProps } from 'react-router'

const variants = {
  primary: 'border-transparent bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border-input-border bg-surface text-text hover:bg-inset',
}

const sizes = { sm: 'h-8 px-4 text-13', md: 'h-10 px-4 text-14', lg: 'h-[42px] px-[18px] text-14' }

interface ButtonLinkProps extends LinkProps {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
}

/** A link that looks like a button. */
export function ButtonLink({ variant = 'primary', size = 'md', className = '', ...props }: ButtonLinkProps) {
  return (
    <Link
      className={`inline-flex flex-none items-center justify-center gap-2 rounded-control border font-semibold whitespace-nowrap ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    />
  )
}
