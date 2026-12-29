/** The password rules shown while typing. The backend checks them again, against its own list. */
import { MIN_PASSWORD_LENGTH } from '../validation'

const commonPasswords = ['password1234', '123456789012', 'qwertyuiop12', 'administrator']

/** @param personal Values the password must not contain, such as the email. */
export function getPasswordChecks(password: string, personal: readonly string[]) {
  const lower = password.toLowerCase()
  return {
    longEnough: password.length >= MIN_PASSWORD_LENGTH,
    notBreached: password !== '' && !commonPasswords.includes(lower),
    notPersonal: password !== '' && !personal.some((value) => value !== '' && lower.includes(value.trim().toLowerCase())),
  }
}
