import type { ReactNode } from 'react'
import { Button } from './Button'
import { ButtonLink } from './ButtonLink'
import { PlusIcon } from './icons'

interface PageHeadingProps {
  title: string
  /** Hidden on phones. */
  intro: string
  /** Button that adds something. Phones show it smaller, to the right of the title. Without it there is no button. */
  addLabel?: string
  addIcon?: ReactNode
  /** Address the button opens. Without it, the button runs onAdd. */
  addTo?: string
  onAdd?: () => void
  /** Given to the address as its state. */
  addState?: unknown
}

const buttonClass =
  'max-tablet:h-9 max-tablet:gap-1.5 max-tablet:px-3 max-tablet:text-13 tablet:col-start-2 tablet:row-span-2 tablet:row-start-1 tablet:self-end'

export function PageHeading({ title, intro, addLabel, addIcon, addTo, onAdd, addState }: PageHeadingProps) {
  const buttonContent = (
    <>
      {addIcon ?? <PlusIcon size={18} />}
      {addLabel}
    </>
  )

  return (
    // Phones: only the title and the button, in one row.
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 max-tablet:-my-1 tablet:gap-x-4 tablet:gap-y-1.5">
      <h1 className="text-18 leading-tight font-bold tracking-[-.01em] tablet:leading-normal tablet:text-26">{title}</h1>
      <p className="row-start-2 text-14 text-muted max-tablet:hidden">{intro}</p>
      {addLabel && addTo && (
        <ButtonLink to={addTo} state={addState} className={buttonClass}>
          {buttonContent}
        </ButtonLink>
      )}
      {addLabel && !addTo && (
        <Button size="bar" onClick={onAdd} className={`gap-2 ${buttonClass}`}>
          {buttonContent}
        </Button>
      )}
    </div>
  )
}
