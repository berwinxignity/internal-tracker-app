import { useEffect, useRef } from 'react'

const DELAY_MS = 250
const GAP = 6
const EDGE = 8
/** A button with more text than this, such as a "4" on the bell, already says what it does. */
const SHORT_TEXT = 3

function findTarget(node: EventTarget | null) {
  if (!(node instanceof Element)) return null
  const target = node.closest<HTMLElement>('[data-tooltip], button[aria-label], a[aria-label]')
  if (!target || target.dataset.tooltip) return target
  return (target.textContent ?? '').trim().length <= SHORT_TEXT ? target : null
}

/**
 * The dark label shown when the mouse is on an icon button, or the keyboard is.
 * Rendered once, for the whole app. Icon buttons get it from their aria-label.
 * Anything else can ask for it with data-tooltip, and show keys with data-shortcut.
 */
export function Tooltip() {
  const tipRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLSpanElement>(null)
  const shortcutRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const isMac = /mac|iphone|ipad/i.test(navigator.userAgent)
    let current: HTMLElement | null = null
    let timer = 0

    function hide() {
      clearTimeout(timer)
      const tip = tipRef.current
      if (tip?.matches(':popover-open')) tip.hidePopover()
    }

    function show(target: HTMLElement) {
      const tip = tipRef.current
      if (!tip || !nameRef.current || !shortcutRef.current || !target.isConnected) return
      const shortcut = target.dataset.shortcut ?? ''
      nameRef.current.textContent = target.dataset.tooltip || target.getAttribute('aria-label')
      shortcutRef.current.textContent = isMac ? shortcut.replace('Ctrl', '⌘').replace('Alt', '⌥') : shortcut
      shortcutRef.current.hidden = !shortcut
      // A popover opens on top of everything, also over a dialog.
      tip.showPopover()
      const box = target.getBoundingClientRect()
      const left = box.left + box.width / 2 - tip.offsetWidth / 2
      const above = box.top - tip.offsetHeight - GAP
      tip.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - tip.offsetWidth - EDGE))}px`
      tip.style.top = `${above < EDGE ? box.bottom + GAP : above}px`
    }

    function change(target: HTMLElement | null) {
      if (target === current) return
      hide()
      current = target
      if (target) timer = window.setTimeout(() => show(target), DELAY_MS)
    }

    function handleOver(event: PointerEvent) {
      // A finger has no hover: the label would stay on the screen after a tap.
      if (event.pointerType !== 'touch') change(findTarget(event.target))
    }
    function handleFocus(event: FocusEvent) {
      const isKeyboard = event.target instanceof Element && event.target.matches(':focus-visible')
      change(isKeyboard ? findTarget(event.target) : null)
    }
    const leave = () => change(null)

    const controller = new AbortController()
    const { signal } = controller
    document.addEventListener('pointerover', handleOver, { signal })
    document.documentElement.addEventListener('pointerleave', leave, { signal })
    document.addEventListener('focusin', handleFocus, { signal })
    document.addEventListener('focusout', leave, { signal })
    // These hide it until the mouse goes to something else.
    for (const type of ['pointerdown', 'keydown', 'wheel', 'dragstart']) {
      document.addEventListener(type, hide, { signal, capture: true, passive: true })
    }
    document.addEventListener('scroll', hide, { signal, capture: true, passive: true })
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [])

  return (
    <div
      ref={tipRef}
      popover="manual"
      aria-hidden="true"
      className="pointer-events-none inset-auto m-0 max-w-[280px] rounded-[6px] bg-tooltip px-2 py-[5px] text-12 font-medium text-on-tooltip wrap-anywhere"
    >
      <span ref={nameRef} />
      <span ref={shortcutRef} className="ml-1.5 whitespace-nowrap opacity-75" />
    </div>
  )
}
