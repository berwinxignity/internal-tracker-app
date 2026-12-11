import { useEffect, useRef, useState } from 'react'
import type { WorkspaceLayoutContext } from './useWorkspaceLayout'

const MESSAGE_MS = 2400

/** What the layouts of Workspace Admins and Users both remember. */
export function useLayoutState() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isFullScreen, setIsFullScreen] = useState(false)
  const [areShortcutsOpen, setAreShortcutsOpen] = useState(false)
  const [message, setMessage] = useState('')
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isMenuOpen) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setIsMenuOpen(false)
      menuButtonRef.current?.focus()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isMenuOpen])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), MESSAGE_MS)
    return () => clearTimeout(timer)
  }, [message])

  /** For the pages inside the layout. */
  const context: WorkspaceLayoutContext = {
    showMessage: setMessage,
    isFullScreen,
    setIsFullScreen,
    openShortcuts: () => setAreShortcutsOpen(true),
  }

  return {
    isMenuOpen,
    setIsMenuOpen,
    menuButtonRef,
    message,
    isFullScreen,
    areShortcutsOpen,
    closeShortcuts: () => setAreShortcutsOpen(false),
    context,
  }
}
