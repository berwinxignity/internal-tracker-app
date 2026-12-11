import type { ReactNode } from 'react'
import { CheckCircleIcon } from './icons'

export function SuccessMessage({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-panel border border-success-box-border bg-success-box px-[18px] py-3.5 text-14 text-success"
    >
      <CheckCircleIcon size={20} />
      {children}
    </div>
  )
}
