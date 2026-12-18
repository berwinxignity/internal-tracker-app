import { useEffect, useSyncExternalStore } from 'react'
import * as data from '../data/welcome'

/** Opens the welcome guide, for example from the keyboard shortcuts list. */
export const useShowWelcomeGuide = () => () => data.welcomeStore.set(true)

/** The welcome guide: opens by itself the first time a person signs in. Use it once, in the layout. */
export function useWelcomeGuide() {
  const isOpen = useSyncExternalStore(data.welcomeStore.subscribe, data.welcomeStore.get)

  useEffect(() => {
    let isCurrent = true
    data
      .readWelcomeSeen()
      .then(({ seen }) => isCurrent && !seen && data.welcomeStore.set(true))
      .catch(() => undefined) // no guide is better than a broken page
    return () => {
      isCurrent = false
    }
  }, [])

  return {
    isOpen,
    /** Skipping, finishing and Esc all count as seen. */
    close() {
      data.welcomeStore.set(false)
      void data.markWelcomeSeen().catch(() => undefined)
    },
  }
}
