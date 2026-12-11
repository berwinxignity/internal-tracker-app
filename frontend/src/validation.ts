import { common } from './text/common'

/** Returns the message to show, or undefined when the email is fine. */
export function validateEmail(email: string): string | undefined {
  if (!email.trim()) return common.emailRequired
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return common.emailInvalid
  return undefined
}
