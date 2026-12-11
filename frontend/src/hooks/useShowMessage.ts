import { useWorkspaceLayout } from './useWorkspaceLayout'

/** Shows a short message at the bottom of the screen. For pages inside WorkspaceLayout. */
export const useShowMessage = () => useWorkspaceLayout().showMessage
