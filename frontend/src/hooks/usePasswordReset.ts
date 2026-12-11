import { getPasswordChecks, requestResetLink, resetPassword } from '../data/adminAuthService'

export function usePasswordReset() {
  return { requestResetLink, getPasswordChecks, resetPassword }
}
