/**
 * Ref for the heading of a new step, so keyboard and screen-reader users start there.
 * Keep it a module-level function: an inline ref would run again on every render.
 */
export function focusOnMount(element: HTMLElement | null) {
  element?.focus()
}
