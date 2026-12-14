import { useEffect, useSyncExternalStore } from 'react'
import { emptyDashboard, fetchDashboard, type Dashboard } from '../data/adminDashboard'
import { createStore } from '../data/createStore'

export type { ActivityItem, AttentionItem, InactiveUser } from '../data/adminDashboard'

interface State {
  status: 'loading' | 'ready' | 'error'
  dashboard: Dashboard
}

const store = createStore<State>({ status: 'loading', dashboard: emptyDashboard })

function load() {
  fetchDashboard().then(
    (dashboard) => store.set({ status: 'ready', dashboard }),
    () => store.set({ status: 'error', dashboard: emptyDashboard }),
  )
}

/** The dashboard page calls this once. It fetches fresh numbers every time the page opens. */
export function useLoadAdminDashboard() {
  useEffect(() => {
    store.set({ status: 'loading', dashboard: emptyDashboard })
    load()
  }, [])
  return useSyncExternalStore(store.subscribe, store.get).status
}

/** The numbers. Only read below the page, after `useLoadAdminDashboard` says "ready". */
export const useAdminDashboard = () => useSyncExternalStore(store.subscribe, store.get).dashboard
