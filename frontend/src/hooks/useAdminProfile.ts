import { useSyncExternalStore } from 'react'
import * as auth from '../data/adminAuthService'
import { adminProfile, type AdminProfile } from '../data/adminProfile'
import { useAdminSession } from './useAdminSession'

export function useAdminProfile() {
  const profile = useSyncExternalStore(adminProfile.subscribe, adminProfile.get)
  const email = useAdminSession().session?.email ?? ''

  const updateProfile = (changes: Partial<AdminProfile>) => adminProfile.set({ ...adminProfile.get(), ...changes })

  return {
    profile,
    updateProfile,

    async changePassword(currentPassword: string, newPassword: string, code: string) {
      const passwordResult = await auth.checkPassword(email, currentPassword)
      if (passwordResult === 'invalid') return 'invalidPassword'
      if (passwordResult === 'locked') return 'locked'
      const result = await auth.resetPassword(email, newPassword, code)
      if (result === 'success') updateProfile({ passwordChanged: 'just now' })
      return result === 'invalid' ? 'invalidCode' : result
    },

    replaceDevice() {
      const now = new Date()
      const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
      updateProfile({ mfaSince: local.toISOString().slice(0, 10) })
    },

    regenerateRecoveryCodes() {
      const codes = auth.regenerateRecoveryCodes()
      updateProfile({ unusedRecoveryCodes: codes.length })
      return codes
    },

    signOutDevices: (ids: readonly string[]) =>
      updateProfile({ devices: adminProfile.get().devices.filter((device) => !ids.includes(device.id)) }),
  }
}
