import { adminWorkspaces } from './text/adminWorkspaces'
import { validateEmail } from './validation'

const text = adminWorkspaces.form.errors

export const isClientNameValid = (name: string) => name.trim().length >= 2 && name.trim().length <= 100

/** Checks shared by the create and edit popups. Expects trimmed values. */
export function validateWorkspace(values: { clientName: string; domain: string; email: string; phone: string }) {
  const errors: { clientName?: string; domain?: string; email?: string; phone?: string } = {}
  if (!isClientNameValid(values.clientName)) errors.clientName = text.clientName
  if (values.domain && !/^([a-z\d]([a-z\d-]*[a-z\d])?\.)+[a-z]{2,}$/i.test(values.domain)) errors.domain = text.domain
  const emailError = validateEmail(values.email)
  if (emailError) errors.email = emailError
  // Digits with an optional + at the start; spaces, dashes, dots and brackets are fine. 15 digits is the world maximum.
  if (values.phone && !/^[+]?[0-9]{7,15}$/.test(values.phone.replace(/[\s().-]/g, ''))) errors.phone = text.phone
  return errors
}
