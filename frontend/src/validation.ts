import { common } from './text/common'

export const MIN_PASSWORD_LENGTH = 12
/** The backend cuts longer titles too. */
export const MAX_CARD_TITLE = 120

/** Returns the message to show, or undefined when the email is fine. */
export function validateEmail(email: string): string | undefined {
  if (!email.trim()) return common.emailRequired
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return common.emailInvalid
  return undefined
}
