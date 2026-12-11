import type { ReactNode } from 'react'

/** Yellow label of someone on leave. */
export function AwayTag({ tooltip, children }: { tooltip: string; children: ReactNode }) {
  return (
    <span
      data-tooltip={tooltip}
      className="flex-none rounded-full bg-pill-pending px-2 py-0.5 text-11 font-semibold whitespace-nowrap text-pill-pending-text"
    >
      {children}
    </span>
  )
}
