import { createStore } from './createStore'

export type Theme = 'light' | 'dark' | 'system'

// Remembered in this browser. The backend must save it to the account, so it follows the person to other devices.
const STORAGE_KEY = 'admin-theme'

function read(): Theme {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'dark' || value === 'system' ? value : 'light'
  } catch {
    return 'light'
  }
}

const store = createStore<Theme>(read())

export const themeStore = {
  ...store,
  set(theme: Theme) {
    store.set(theme)
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // Storage is blocked: the choice lasts until the page is refreshed.
    }
  },
}
