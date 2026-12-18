import type { MouseEvent } from 'react'
import { common } from '../text/common'

/** The first stop for the Tab key: jumps past the side menu and top bar. Hidden until it has the focus. */
export function SkipLink() {
  function skip(event: MouseEvent) {
    event.preventDefault() // the address stays as it is
    const main = document.querySelector('main')
    if (!main) return
    main.tabIndex = -1
    main.classList.add('outline-none')
    main.focus()
  }

  return (
    <a
      href="#main"
      onClick={skip}
      className="fixed top-2 left-2 z-[80] -translate-y-[200%] rounded-control border border-border bg-surface px-3 py-2 text-14 font-semibold text-link-strong focus:translate-y-0"
    >
      {common.skipToMain}
    </a>
  )
}
