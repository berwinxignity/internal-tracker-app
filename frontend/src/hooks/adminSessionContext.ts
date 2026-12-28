/**
 * The sign-in context, in a file of its own: when the file with its provider is edited during development, the
 * context stays the same one, so pages do not lose it ("must be used inside AdminSessionProvider").
 */
import { createContext } from 'react'
import type { AuthResult } from '../data/adminAuthService'

/**
 * 'setup': must set up the authenticator (after a reset), or save the recovery codes of a new account.
 * 'verify': password accepted, waiting for the authenticator or recovery code.
 */
export type AdminStage = 'setup' | 'verify' | 'signedIn'

/** Who the backend says signed in. The email decides the role; the page never chooses it. */
export interface SignedInUser {
  role: 'platform_admin' | 'tenant_admin' | 'tenant_user'
  name: string
  email: string
  /** The client's number (the 1001 of /t/1001). Only for client people. */
  tenantRef?: number
  tenantName?: string
}

/** What goes in the authenticator app. `setup` is handed back with the first code. */
export interface AuthenticatorSetup {
  setup: string
  setupKey: string
  qrPath: string
  qrSize: number
}

type SignInResult = { result: 'success'; stage: AdminStage } | { result: Exclude<AuthResult, 'success'> | 'error' }
type ConfirmResult = { result: 'success'; user: SignedInUser } | { result: Exclude<AuthResult, 'success'> | 'error' | 'expired' }

export interface AdminSessionValue {
  session: { email: string; name: string; stage: AdminStage } | null
  /** False until the backend has said whether someone is already signed in (page refresh). */
  isReady: boolean
  signIn: (email: string, password: string) => Promise<SignInResult>
  /** The second step of signing in: an authenticator code or a recovery code. */
  confirmSignIn: (code: string) => Promise<ConfirmResult>
  /** Sample check, still used by the authenticator and profile pages until those are connected. */
  verifyCode: (code: string) => Promise<AuthResult>
  completeSignIn: () => void
  /** After an MFA reset: a new QR code and key. null: the sign-in ran out, start again. */
  startSetup: () => Promise<AuthenticatorSetup | null>
  completeSetup: (setup: string, code: string) => Promise<'success' | 'invalid' | 'locked' | 'error'>
  /** Shown once, before going on to the dashboard. */
  recoveryCodes: readonly string[] | null
  /** An invitation was just accepted: signed in, with recovery codes still to save. */
  adoptNewAdmin: (admin: { email: string; name: string }, recoveryCodes: readonly string[]) => void
  rename: (name: string) => void
  signOut: () => void
}

export const AdminSessionContext = createContext<AdminSessionValue | null>(null)
