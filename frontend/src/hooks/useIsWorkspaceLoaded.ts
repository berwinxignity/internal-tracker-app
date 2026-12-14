import { useSyncExternalStore } from 'react'
import { workspaceLoadedStore } from '../data/workspaceData'

/** True when the boards and cards of the signed-in person have arrived. */
export const useIsWorkspaceLoaded = () => useSyncExternalStore(workspaceLoadedStore.subscribe, workspaceLoadedStore.get)
