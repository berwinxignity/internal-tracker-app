import { useId, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { toDay } from '../dates'
import { formatDate } from '../formatDate'
import { useDeletedCards } from '../hooks/useDeletedCards'
import { deletedCards as text } from '../text/deletedCards'
import { Button } from './Button'
import { Dialog } from './Dialog'

/** Open while the board's address ends in ?deletedCards (the link in the board menu). */
export function DeletedCardsDialog({ boardId }: { boardId: string }) {
  const [params, setParams] = useSearchParams()
  if (!params.has('deletedCards')) return null
  return <List boardId={boardId} onClose={() => setParams({}, { replace: true })} />
}

function List({ boardId, onClose }: { boardId: string; onClose: () => void }) {
  const { cards, isFailed, restore } = useDeletedCards(boardId)
  const titleId = useId()
  const [busy, setBusy] = useState('')
  const [hasError, setHasError] = useState(false)
  // Set at once: the second click of a double click arrives before the button is shown as disabled.
  const isRestoring = useRef(false)

  async function put(cardId: string) {
    if (isRestoring.current) return
    isRestoring.current = true
    setBusy(cardId)
    setHasError(false)
    try {
      await restore(cardId)
    } catch {
      setHasError(true)
    }
    setBusy('')
    isRestoring.current = false
  }

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <div className="flex flex-col gap-3 px-[18px] py-6 tablet:px-7">
        <h2 id={titleId} className="text-19 font-bold">
          {text.menu}
        </h2>
        {!cards && <p className="text-14 text-muted">{isFailed ? text.failed : text.loading}</p>}
        {cards?.length === 0 && <p className="text-14 text-muted">{text.none}</p>}
        {hasError && <p className="text-13 text-danger">{text.failed}</p>}
        <ul className="divide-y divide-divider">
          {cards?.map((card) => (
            <li key={card.id} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1 text-14 font-semibold wrap-anywhere">
                {card.id} · {card.title}
                <span className="block text-12 font-normal text-muted">{text.by(card.by ?? text.someone, formatDate(toDay(card.at)))}</span>
              </span>
              <Button size="xs" variant="secondary" aria-label={text.restoreLabel(card.id)} disabled={busy !== ''} onClick={() => put(card.id)}>
                {text.restore}
              </Button>
            </li>
          ))}
        </ul>
        <Button variant="secondary" size="bar" onClick={onClose}>
          {text.close}
        </Button>
      </div>
    </Dialog>
  )
}
