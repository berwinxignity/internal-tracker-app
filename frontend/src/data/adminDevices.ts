/**
 * Stand-in for the backend's list of known devices: remembers, in this browser, who finished
 * signing in here. A browser cannot see its own IP address, so the backend must add the IP check.
 */
const STORAGE_KEY = 'admin-known-device-emails'

function readEmails(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((email) => typeof email === 'string') : []
  } catch {
    return []
  }
}

export const isKnownDevice = (email: string) => readEmails().includes(email)

export function rememberDevice(email: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...new Set([...readEmails(), email])]))
  } catch {
    // Storage is blocked: the next sign-in is treated as a new device.
  }
}

/** For testing: opening the sign-in page with ?device=new acts like an unknown device. */
export const isPretendingNewDevice = () => new URLSearchParams(window.location.search).get('device') === 'new'

export function forgetDevice(email: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(readEmails().filter((known) => known !== email)))
  } catch {
    // Storage is blocked: nothing was remembered.
  }
}
