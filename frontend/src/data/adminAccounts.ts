/** Old sample sign-in accounts. Empty: Platform Admins now sign in through the backend. */
export const adminAccounts: {
  name: string
  email: string
  password: string
  /** Codes accepted in place of Microsoft Authenticator. */
  authenticatorCodes: string[]
}[] = []

/** A few well-known passwords, standing in for the real data-breach check. */
export const breachedPasswords = ['password1234', '123456789012', 'qwertyuiop12', 'administrator']
