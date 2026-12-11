import type { ReactNode } from 'react'

/** A key of the keyboard. */
export function Key({ isSmall = false, children }: { isSmall?: boolean; children: ReactNode }) {
  return (
    <kbd
      className={`inline-grid place-items-center rounded-[6px] border border-b-2 border-input-border bg-inset font-sans text-12 font-semibold text-text ${
        isSmall ? 'h-5 min-w-5 px-[5px]' : 'h-6 min-w-6 px-[7px]'
      }`}
    >
      {children}
    </kbd>
  )
}
