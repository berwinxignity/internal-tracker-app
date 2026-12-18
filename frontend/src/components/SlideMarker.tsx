import type { Ref } from 'react'

/** The block that slides under the active item of a menu or tabs. useActiveSlide moves it; className gives its colours and shape. */
export function SlideMarker({ ref, className }: { ref: Ref<HTMLSpanElement>; className: string }) {
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute opacity-0 motion-reduce:transition-none data-ready:transition-[top,left,width,height,opacity] data-ready:duration-300 data-ready:ease-[cubic-bezier(.2,.7,.2,1)] ${className}`}
    />
  )
}
