import type { ReactNode } from 'react'
import { tabTitle } from '../text/common'

interface EmptyPageProps {
  icon: ReactNode
  /** Colours of the icon. */
  iconClass: string
  title: string
  intro: string
  children?: ReactNode
}

/** Icon and text in the middle of a page that has nothing to show. */
export function EmptyPage({ icon, iconClass, title, intro, children }: EmptyPageProps) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3.5 px-[18px] py-7 text-center tablet:p-10">
      <title>{tabTitle(title)}</title>
      <span className={`grid size-[72px] place-items-center rounded-[20px] ${iconClass}`}>{icon}</span>
      <h1 className="text-20 font-bold">{title}</h1>
      <p className="max-w-[380px] text-15 leading-[1.55] text-body">{intro}</p>
      {children}
    </main>
  )
}
