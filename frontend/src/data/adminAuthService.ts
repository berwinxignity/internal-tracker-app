/**
 * Stand-in for the sign-in backend. Everything is kept in memory and resets on refresh.
 * Only hooks use this file; real API calls replace it later.
 */
import { adminAccounts, breachedPasswords } from './adminAccounts'
import { sampleAuthenticator } from './adminAuthenticator'
import { createAttemptTracker, type AuthResult } from './signInAttempts'

export type { AuthResult }

export interface PasswordChecks {
  longEnough: boolean
  notBreached: boolean
  differentFromLast: boolean
}

const SAMPLE_DELAY_MS = 400
const MIN_PASSWORD_LENGTH = 12

const tracker = createAttemptTracker()

const normalize = (email: string) => email.trim().toLowerCase()
const findAccount = (email: string) => adminAccounts.find((account) => account.email === normalize(email))
const wait = () => new Promise((resolve) => setTimeout(resolve, SAMPLE_DELAY_MS))

const attempt = (email: string, isCorrect: boolean) => tracker.attempt(normalize(email), isCorrect)

export async function checkPassword(email: string, password: string): Promise<AuthResult> {
  await wait()
  return attempt(email, findAccount(email)?.password === password)
}

/** A correct code also clears the failed attempts. A correct password alone does not. */
export async function checkCode(email: string, code: string): Promise<AuthResult> {
  await wait()
  const result = attempt(email, findAccount(email)?.authenticatorCodes.includes(code) ?? false)
  if (result === 'success') tracker.clear(normalize(email))
  return result
}

const usedRecoveryCodes = new Set<string>()
const compact = (code: string) => code.replace(/[\s-]/g, '').toUpperCase()

/** Each recovery code works once. Capital letters, spaces and the dash do not matter. */
export async function checkRecoveryCode(email: string, typedCode: string): Promise<AuthResult> {
  await wait()
  const code = compact(typedCode)
  const isCorrect =
    findAccount(email) !== undefined &&
    sampleAuthenticator.recoveryCodes.some((saved) => compact(saved) === code) &&
    !usedRecoveryCodes.has(code)
  const result = attempt(email, isCorrect)
  if (result === 'success') {
    usedRecoveryCodes.add(code)
    tracker.clear(normalize(email))
  }
  return result
}

/** Replaces all recovery codes; the old ones stop working. */
export function regenerateRecoveryCodes(): readonly string[] {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const part = () => [...crypto.getRandomValues(new Uint8Array(4))].map((n) => letters.charAt(n % letters.length)).join('')
  sampleAuthenticator.recoveryCodes = Array.from({ length: 10 }, () => `${part()}-${part()}`)
  usedRecoveryCodes.clear()
  return sampleAuthenticator.recoveryCodes
}

export function setAdminName(email: string, name: string) {
  const account = findAccount(email)
  if (account) account.name = name
}

export const getAdminName = (email: string) => findAccount(email)?.name ?? email

/** Behaves the same whether or not the account exists. */
export async function requestResetLink(): Promise<void> {
  await wait()
}

// The backend must run the last-password check only after the reset link has been verified.
export function getPasswordChecks(email: string, password: string): PasswordChecks {
  return {
    longEnough: password.length >= MIN_PASSWORD_LENGTH,
    notBreached: password !== '' && !breachedPasswords.includes(password.toLowerCase()),
    differentFromLast: password !== '' && findAccount(email)?.password !== password,
  }
}

export async function resetPassword(email: string, newPassword: string, code: string): Promise<AuthResult> {
  const result = await checkCode(email, code)
  const account = findAccount(email)
  if (result === 'success' && account) account.password = newPassword
  return result
}
