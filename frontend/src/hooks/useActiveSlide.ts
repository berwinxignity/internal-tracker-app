import { useLayoutEffect, useRef } from 'react'

/**
 * A marker that slides to the active item of a menu or a row of tabs, so the highlight moves instead of jumping.
 * The container (positioned) holds the marker and the items; the active item is found with a selector.
 *
 * @param key Changes when another item becomes active: the address of a menu, or the chosen tab.
 * @param activeSelector Finds the active item, such as '[aria-current="page"]' or '[aria-pressed="true"]'.
 * @param shape 'fill' covers the whole item. 'underline' is a thin line under it.
 */
export function useActiveSlide<T extends HTMLElement>(key: string, activeSelector: string, shape: 'fill' | 'underline' = 'fill') {
  const container = useRef<T>(null)
  const marker = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const box = container.current
    const mark = marker.current
    if (!box || !mark) return

    function place() {
      if (!box || !mark) return
      const item = box.querySelector<HTMLElement>(activeSelector)
      mark.style.opacity = item ? '1' : '0'
      if (!item) return
      mark.style.left = `${item.offsetLeft}px`
      mark.style.width = `${item.offsetWidth}px`
      mark.style.top = `${shape === 'underline' ? item.offsetTop + item.offsetHeight - 2 : item.offsetTop}px`
      mark.style.height = shape === 'underline' ? '2px' : `${item.offsetHeight}px`
    }

    place()
    // The first place is taken without sliding; every move after it slides.
    const frame = requestAnimationFrame(() => mark.setAttribute('data-ready', ''))
    // Items can change size later (a number arrives, a font loads), which moves the others.
    const observer = new ResizeObserver(place)
    observer.observe(box)
    for (const child of box.children) if (child !== mark) observer.observe(child)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [key, activeSelector, shape])

  return { container, marker }
}
