import { useSyncExternalStore } from 'react'
import { adminProfile, reloadAdminProfile, saveAdminProfile } from '../data/adminProfile'
import { changePassword } from '../data/password'
import { getPasswordChecks } from '../data/passwordRules'
import { useAdminSession } from './useAdminSession'

export function useAdminProfile() {
  const profile = useSyncExternalStore(adminProfile.subscribe, adminProfile.get)
  const { session, rename } = useAdminSession()
  const email = session?.email ?? ''

  return {
    profile,
    reloadProfile: reloadAdminProfile,

    async saveProfile(name: string, changes: { photo: string | null; timeZone: string }) {
      await saveAdminProfile({ name, ...changes })
      rename(name)
    },

    isPasswordAllowed(password: string, current: string) {
      const { longEnough, notBreached, notPersonal } = getPasswordChecks(password, [email])
      return longEnough && notBreached && notPersonal && password !== current
    },

    changePassword,
  }
}
