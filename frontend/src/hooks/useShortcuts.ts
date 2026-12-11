import { useEffect, useEffectEvent } from 'react'

/** Time to press the second key after G. */
const GO_MS = 1200
const textFields = 'input:not([type=checkbox], [type=radio], [type=file]), textarea, select, [contenteditable=true]'

// Shared by all callers, so "G then M" does not also run M.
let goUntil = 0

function getKeyName({ key, shiftKey }: KeyboardEvent) {
  const name = key.toLowerCase()
  return shiftKey && /^[a-z]$/.test(name) ? `shift+${name}` : name
}

/**
 * Runs actions on keys: 'c', '?', 'shift+z', 'escape', or 'g d' for G then D.
 * They do nothing while the user is typing, with Ctrl, Cmd or Alt, or when a popup is open.
 */
export function useShortcuts(actions: Readonly<Record<string, () => void>>) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.repeat || event.isComposing) return
    const name = getKeyName(event)
    const target = event.target instanceof HTMLElement ? event.target : null
    const field = target?.closest<HTMLElement>(textFields)
    const hasDialog = document.querySelector('dialog[open]') !== null

    if (name === 'escape') {
      // An open popup or menu closes itself first.
      if (hasDialog) return
      if (field) field.blur()
      else if (!document.querySelector('[aria-expanded=true]')) actions.escape?.()
      return
    }
    if (field || (hasDialog && name !== '?')) return
    if (name === 'g') {
      goUntil = event.timeStamp + GO_MS
      return
    }
    const isGo = event.timeStamp < goUntil
    const run = actions[isGo ? `g ${name}` : name]
    if (!run) return
    event.preventDefault()
    goUntil = 0
    run()
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event)
    // Before the menus, which close on Esc: otherwise one Esc would close a menu and also leave full screen.
    window.addEventListener('keydown', listener, { capture: true })
    return () => window.removeEventListener('keydown', listener, { capture: true })
  }, [])
}

/** The search of the page, or else the one in the top bar. */
export function focusSearch() {
  const fields = ['main input[type=search]', 'header input[type=search]']
  for (const field of fields) {
    const input = document.querySelector<HTMLInputElement>(field)
    if (input) return input.focus()
  }
}
