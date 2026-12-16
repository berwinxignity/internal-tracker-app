import { useSyncExternalStore } from 'react'
import * as auth from '../data/adminAuthService'
import { adminProfile, type AdminProfile } from '../data/adminProfile'
import { changePassword } from '../data/password'
import { useAdminSession } from './useAdminSession'

export function useAdminProfile() {
  const profile = useSyncExternalStore(adminProfile.subscribe, adminProfile.get)
  const email = useAdminSession().session?.email ?? ''

  const updateProfile = (changes: Partial<AdminProfile>) => adminProfile.set({ ...adminProfile.get(), ...changes })

  return {
    profile,
    updateProfile,

    isPasswordAllowed(password: string, current: string) {
      const { longEnough, notBreached } = auth.getPasswordChecks(email, password)
      return longEnough && notBreached && password !== current && !password.toLowerCase().includes(email.toLowerCase())
    },

    changePassword,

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
