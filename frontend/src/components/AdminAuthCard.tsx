import type { ReactNode } from 'react'
import { useAdminSession } from '../hooks/useAdminSession'
import { usePlatformSettings } from '../hooks/usePlatformSettings'
import { paths } from '../paths'
import { adminAuthenticator as text } from '../text/adminAuthenticator'
import { common, tabTitle } from '../text/common'
import { BrandTile } from './BrandTile'
import { TextLink } from './TextLink'

interface AdminAuthCardProps {
  pageTitle: string
  /** Shown between the logo and the card, for example progress steps. */
  steps?: ReactNode
  children: ReactNode
}

/** Centred white card used by the pages between the password and the dashboard. */
export function AdminAuthCard({ pageTitle, steps, children }: AdminAuthCardProps) {
  const { signOut } = useAdminSession()
  const { settings } = usePlatformSettings()

  return (
    <div className="flex min-h-dvh flex-col items-center gap-7 bg-page-tint px-5 py-10 short:gap-4 short:py-4">
      <title>{tabTitle(pageTitle)}</title>
      <div className="flex items-center gap-2.5 text-16 font-bold">
        <BrandTile iconSize={17} className="size-[30px] rounded-control" />
        <span>{settings.name}</span>
        <span className="font-medium text-muted">{text.area}</span>
      </div>
      {steps}
      <main className="w-full max-w-[560px] rounded-card border border-border bg-surface px-[18px] py-6 tablet:px-10 tablet:py-9">
        {children}
      </main>
      <TextLink to={paths.adminSignIn} onClick={signOut} className="text-14">
        {common.backToSignIn}
      </TextLink>
    </div>
  )
}
