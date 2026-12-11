import { useId } from 'react'
import { people } from '../text/people'
import { Button } from './Button'
import { Dialog } from './Dialog'

const text = people.discard

interface DiscardDialogProps {
  /** What will be lost. */
  body?: string
  onKeep: () => void
  onDiscard: () => void
}

/** Asks before unsaved changes are lost. */
export function DiscardDialog({ body = text.body, onKeep, onDiscard }: DiscardDialogProps) {
  const titleId = useId()

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onKeep}>
      <div className="p-[22px]">
        <h2 id={titleId} className="mb-2 text-18 font-bold">
          {text.title}
        </h2>
        <p className="text-14 leading-[1.55] text-body">{body}</p>
        <div className="mt-[18px] flex flex-col-reverse justify-end gap-2.5 tablet:flex-row">
          <Button variant="secondary" size="bar" onClick={onDiscard}>
            {text.discard}
          </Button>
          <Button size="bar" onClick={onKeep}>
            {text.keep}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
