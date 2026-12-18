import { Link, type LinkProps } from 'react-router'

export function TextLink({ className = '', ...props }: LinkProps) {
  return <Link className={`text-link hover:text-link-hover ${className}`} {...props} />
}
