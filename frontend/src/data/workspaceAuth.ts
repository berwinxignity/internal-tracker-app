/** Stand-in for the client sign-in backend. Kept in memory; changes disappear on refresh. */
import { breachedPasswords } from './adminAccounts'
import { createStore } from './createStore'
import type { Member } from './people'
import { createAttemptTracker, type AuthResult } from './signInAttempts'
import type { Workspace } from './workspaces'

/** Codes accepted in place of Microsoft Authenticator. */
const SAMPLE_CODES = ['730518', '294603', '604815']

interface WorkspaceAccount {
  /** The workspace the account belongs to. The same email in another workspace is another account. */
  tenantId: string
  name: string
  email: string
  workspaceName: string
  role: Member['role']
  password: string
  /** Codes accepted in place of Microsoft Authenticator. */
  authenticatorCodes: string[]
}

/** Sample accounts. Not real credentials. */
const accounts: WorkspaceAccount[] = [
  {
    tenantId: '1001',
    name: 'Lena Okafor',
    email: 'pm@halcyonfreight.com',
    workspaceName: 'Halcyon Freight',
    role: 'Workspace Admin',
    password: 'correcthorse',
    authenticatorCodes: SAMPLE_CODES,
  },
  {
    tenantId: '1001',
    name: 'Priya Nair',
    email: 'priya.nair@halcyonfreight.com',
    workspaceName: 'Halcyon Freight',
    role: 'User',
    password: 'correcthorse',
    authenticatorCodes: SAMPLE_CODES,
  },
  // Has no boards.
  {
    tenantId: '1001',
    name: 'Sofia Nunes',
    email: 'sofia@halcyonfreight.com',
    workspaceName: 'Halcyon Freight',
    role: 'User',
    password: 'correcthorse',
    authenticatorCodes: SAMPLE_CODES,
  },
]

/** The invitation of a workspace's first admin, with the sample authenticator values shown in it. */
export function getInvitation(workspace?: Workspace) {
  const isDesignSample = workspace?.tenantId === '1001'
  return {
    workspaceName: workspace?.workspaceName ?? '',
    name: isDesignSample ? 'Lena Okafor' : (workspace?.contactName ?? ''),
    email: workspace?.email ?? '',
    hoursLeft: 61,
    setupKey: 'KRSX G5CT MVRX EZLU',
    /** Shape of the sample QR code on a 29 x 29 grid. */
    qrPath:
      'M0 0h7v7H0zM1 1v5h5V1zM2 2h3v3H2zM22 0h7v7h-7zM23 1v5h5V1zM24 2h3v3h-3zM0 22h7v7H0zM1 23v5h5v-5zM2 24h3v3H2zM9 1h3v2H9zM14 0h2v3h-2zM17 2h3v2h-3zM10 4h2v3h-2zM13 5h4v2h-4zM18 6h2v1h-2zM1 9h3v2H1zM5 8h2v3H5zM9 9h2v2H9zM12 9h3v3h-3zM16 8h2v2h-2zM20 9h3v1h-3zM24 8h3v3h-3zM0 13h2v3H0zM3 13h3v1H3zM8 13h4v2H8zM14 13h2v4h-2zM18 12h3v2h-3zM23 13h2v3h-2zM26 12h3v1h-3zM2 17h4v2H2zM8 17h3v3H8zM12 18h2v1h-2zM17 16h3v3h-3zM21 17h2v2h-2zM25 17h4v2h-4zM9 22h3v2H9zM13 21h2v3h-2zM16 22h4v1h-4zM22 21h3v3h-3zM9 26h2v3H9zM12 25h4v2h-4zM17 26h3v3h-3zM21 25h2v2h-2zM25 26h4v3h-4z',
  }
}

export interface WorkspaceSession {
  tenantId: string
  email: string
  name: string
  workspaceName: string
  role: Member['role']
  /** 'code': the password was accepted, but the authenticator code was not entered yet. */
  stage: 'code' | 'signedIn'
}

// Keeps a signed-in sample user signed in after a refresh. The backend replaces this.
const STORAGE_KEY = 'workspace-session'

function readSession(): WorkspaceSession | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as WorkspaceSession | null
    // Sessions saved by an older version have no role.
    return saved?.stage === 'signedIn' && saved.role ? saved : null
  } catch {
    return null
  }
}

export const workspaceSession = createStore<WorkspaceSession | null>(readSession())

function setSession(session: WorkspaceSession | null) {
  workspaceSession.set(session)
  try {
    if (session?.stage === 'signedIn') sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage is blocked: a refresh signs out.
  }
}

const tracker = createAttemptTracker()
const wait = () => new Promise((resolve) => setTimeout(resolve, 400))
const normalize = (value: string) => value.trim().toLowerCase()
const findByEmail = (tenantId: string, email: string) =>
  accounts.find((account) => account.tenantId === tenantId && account.email === normalize(email))
/** Failed attempts are counted per workspace. */
const toKey = (tenantId: string, name: string) => `${tenantId}/${normalize(name)}`

function startSession(account: WorkspaceAccount, stage: WorkspaceSession['stage']) {
  const { tenantId, email, name, workspaceName, role } = account
  setSession({ tenantId, email, name, workspaceName, role, stage })
}

/** Workspace Admins and Users have their own sign-in pages, which do not accept each other's accounts. */
export async function signIn(
  tenantId: string,
  email: string,
  password: string,
  role: Member['role'],
): Promise<AuthResult> {
  await wait()
  const account = findByEmail(tenantId, email)
  const result = tracker.attempt(toKey(tenantId, email), account?.role === role && account.password === password)
  if (result === 'success' && account) startSession(account, 'code')
  return result
}

export async function verifyCode(code: string): Promise<AuthResult> {
  await wait()
  const session = workspaceSession.get()
  const account = session && findByEmail(session.tenantId, session.email)
  if (!account) return 'invalid'
  const key = toKey(account.tenantId, account.email)
  const result = tracker.attempt(key, account.authenticatorCodes.includes(code))
  if (result === 'success') {
    tracker.clear(key)
    startSession(account, 'signedIn')
  }
  return result
}

export const signOut = () => setSession(null)

/** Not kept after a refresh, like the rest of the sample data. */
export function rename(name: string) {
  const session = workspaceSession.get()
  const account = session && findByEmail(session.tenantId, session.email)
  if (account) account.name = name
  if (session) workspaceSession.set({ ...session, name })
}

/** Used by "forgot password". Behaves the same whether or not the account exists. */
export async function requestEmail(): Promise<void> {
  await wait()
}

export async function resetPassword(
  tenantId: string,
  email: string,
  newPassword: string,
  code: string,
): Promise<AuthResult> {
  await wait()
  const account = findByEmail(tenantId, email)
  const key = toKey(tenantId, email)
  const result = tracker.attempt(key, account?.authenticatorCodes.includes(code) ?? false)
  if (result === 'success' && account) {
    tracker.clear(key)
    account.password = newPassword
  }
  return result
}

/** For someone who is signed in. */
export async function changePassword(tenantId: string, email: string, current: string, next: string, code: string) {
  await wait()
  const result = tracker.attempt(toKey(tenantId, email), findByEmail(tenantId, email)?.password === current)
  if (result === 'locked') return result
  if (result === 'invalid') return 'invalidPassword'
  const codeResult = await resetPassword(tenantId, email, next, code)
  return codeResult === 'invalid' ? 'invalidCode' : codeResult
}

/** @param personal Values the password must not contain, such as the email. */
export function getPasswordChecks(password: string, personal: readonly string[]) {
  const lower = password.toLowerCase()
  return {
    longEnough: password.length >= 12,
    notBreached: password !== '' && !breachedPasswords.includes(lower),
    notPersonal: password !== '' && !personal.some((value) => value !== '' && lower.includes(normalize(value))),
  }
}

export interface OnboardingDetails {
  workspaceName: string
  name: string
  password: string
}

/** Finishes onboarding if the authenticator code is correct, and signs the person in. */
export async function completeOnboarding(
  tenantId: string,
  email: string,
  role: Member['role'],
  details: OnboardingDetails,
  code: string,
): Promise<AuthResult> {
  await wait()
  const key = toKey(tenantId, email)
  const result = tracker.attempt(key, SAMPLE_CODES.includes(code))
  if (result !== 'success') return result

  tracker.clear(key)
  const account: WorkspaceAccount = {
    ...details,
    tenantId,
    role,
    email: normalize(email),
    authenticatorCodes: SAMPLE_CODES,
  }
  const previous = findByEmail(tenantId, email)
  if (previous) Object.assign(previous, account)
  else accounts.push(account)
  startSession(account, 'signedIn')
  return result
}
