import { useLayoutEffect, useSyncExternalStore } from 'react'
import { themeStore } from '../data/theme'
import { useMediaQuery } from './useMediaQuery'

export type { Theme } from '../data/theme'

export function useTheme() {
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.get)
  return { theme, setTheme: themeStore.set }
}

/** Shows the chosen theme while the calling component is on screen. The sign-in pages stay light. */
export function useApplyTheme() {
  const { theme } = useTheme()
  const deviceIsDark = useMediaQuery('(prefers-color-scheme: dark)')
  const isDark = theme === 'dark' || (theme === 'system' && deviceIsDark)

  useLayoutEffect(() => {
    document.documentElement.style.colorScheme = '' // set by index.html until now
    if (!isDark) return
    document.documentElement.dataset.theme = 'dark'
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [isDark])
}
