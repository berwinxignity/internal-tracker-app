import { useOutletContext } from 'react-router'

export interface WorkspaceLayoutContext {
  /** Shows a short message at the bottom of the screen. */
  showMessage: (message: string) => void
  /** The side menu and top bar are hidden. */
  isFullScreen: boolean
  setIsFullScreen: (isFullScreen: boolean) => void
  openShortcuts: () => void
}

/** What WorkspaceLayout offers the pages inside it. */
export const useWorkspaceLayout = () => useOutletContext<WorkspaceLayoutContext>()
