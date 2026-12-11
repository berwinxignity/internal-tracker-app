import { Link, type LinkProps } from 'react-router'

export function TextLink({ className = '', ...props }: LinkProps) {
  return <Link className={`text-primary hover:text-primary-hover ${className}`} {...props} />
}
