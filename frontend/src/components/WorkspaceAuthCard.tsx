import type { ReactNode } from 'react'
import { usePlatformSettings } from '../hooks/usePlatformSettings'
import { BrandTile } from './BrandTile'
import { tabTitle } from '../text/common'

interface WorkspaceAuthCardProps {
  pageTitle: string
  /** Shows a faint board behind the card. */
  hasBackground?: boolean
  /** Maximum width of the card. */
  widthClass: string
  /** Text below the card. */
  footer?: string
  children: ReactNode
}

/** Logo and a centred card: the sign-in and reset pages of client users. */
export function WorkspaceAuthCard({ pageTitle, hasBackground, widthClass, footer, children }: WorkspaceAuthCardProps) {
  const { settings } = usePlatformSettings()

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 overflow-hidden bg-auth-page px-4 py-8 tablet:px-5 short:gap-3 short:py-3">
      <title>{tabTitle(pageTitle)}</title>
      {hasBackground && <FaintBoard />}
      <div className="relative flex items-center gap-2.5 text-17 font-bold">
        <BrandTile iconSize={19} className="size-[34px] rounded-logo" />
        {settings.name}
      </div>
      <main
        className={`relative flex w-full flex-col gap-5 rounded-[18px] border border-border bg-surface px-[18px] pt-[26px] pb-[22px] shadow-[0_20px_50px_var(--color-auth-shadow)] tablet:px-9 tablet:pt-9 tablet:pb-[30px] short:py-4 ${widthClass}`}
      >
        {children}
      </main>
      {footer && <p className="relative text-center text-13 text-muted">{footer}</p>}
    </div>
  )
}

// Title width and card heights of each column; an empty column leaves room for the sign-in card.
const columns: { title: string; cards: string[] }[] = [
  { title: 'w-2/5', cards: ['h-[90px]', 'h-[120px]', 'h-[70px]'] },
  { title: 'w-1/2', cards: ['h-[120px]', 'h-20'] },
  { title: '', cards: [] },
  { title: '', cards: [] },
  { title: 'w-[35%]', cards: ['h-[70px]', 'h-[130px]'] },
  { title: 'w-[45%]', cards: ['h-[100px]', 'h-[90px]', 'h-[60px]'] },
]

function FaintBoard() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex gap-[22px] p-[60px] opacity-55">
      {columns.map(({ title, cards }, index) => (
        <div key={index} className="flex flex-1 flex-col gap-3.5">
          {title && <div className={`h-3.5 rounded-[6px] bg-auth-ghost ${title}`} />}
          {cards.map((height) => (
            <div key={height} className={`rounded-panel bg-surface ${height}`} />
          ))}
        </div>
      ))}
    </div>
  )
}
