import type { ReactNode } from 'react'
import { Logo } from './Logo'
import { tabTitle } from '../text/common'

interface AuthLayoutProps {
  pageTitle: string
  /** Text of the dark panel below the logo. Shown on desktop only. */
  panel: ReactNode
  panelClassName: string
  mainClassName: string
  children: ReactNode
}

/** Dark panel on the left and a form on the right; on tablet and phone the panel is a slim header. */
export function AuthLayout({ pageTitle, panel, panelClassName, mainClassName, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface desktop:flex-row">
      <title>{tabTitle(pageTitle)}</title>
      <section
        className={`flex flex-col justify-between bg-brand-panel py-[18px] text-brand-panel-heading tablet:px-6 desktop:gap-12 desktop:px-14 desktop:py-12 short:py-1.5 ${panelClassName}`}
      >
        <Logo />
        <div className="hidden desktop:contents">{panel}</div>
      </section>
      <main className={`flex flex-1 items-center justify-center short:py-2 ${mainClassName}`}>{children}</main>
    </div>
  )
}
