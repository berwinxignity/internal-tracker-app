import { useEffect, useRef } from 'react'

/**
 * Short message at the bottom of the screen. A popup (the open card, for one) covers everything that is not in
 * the top layer, so the message is a popover. A hidden copy is always on the page, so screen readers notice new
 * messages.
 */
export function ShortMessage({ children }: { children: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const isShown = element.matches(':popover-open')
    if (children && !isShown) element.showPopover()
    else if (!children && isShown) element.hidePopover()
  }, [children])

  return (
    <>
      <div role="status" className="sr-only">
        {children}
      </div>
      <div
        ref={ref}
        popover="manual"
        aria-hidden="true"
        className="pointer-events-none inset-auto bottom-7 left-1/2 m-0 max-w-[calc(100%-32px)] -translate-x-1/2 rounded-box border-0 bg-tooltip px-[18px] py-3 text-14 text-on-tooltip"
      >
        {children}
      </div>
    </>
  )
}
