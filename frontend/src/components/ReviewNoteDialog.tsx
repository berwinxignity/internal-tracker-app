import { useId, useState } from 'react'
import { useCard } from '../hooks/useCard'
import { usePeople } from '../hooks/usePeople'
import { stopAskingForReviewNote, useReviewAsk } from '../hooks/useReviewAsk'
import { review as text } from '../text/review'
import { Button } from './Button'
import { Dialog } from './Dialog'

/** Asks what to check when a card is put into review. */
export function ReviewNoteDialog() {
  const ask = useReviewAsk()
  return ask ? <Form key={ask.cardId} {...ask} /> : null
}

function Form({ boardId, cardId }: { boardId: string; cardId: string }) {
  const { card, update } = useCard(boardId, cardId)
  const { currentPerson } = usePeople()
  const titleId = useId()
  const old = card?.reviewNote ?? ''
  const [note, setNote] = useState(old)
  if (!card) return null

  /** An empty note removes an old one, so it is not shown as if it were new. */
  function keep(value: string) {
    if (value !== old) update({ reviewNote: value, reviewBy: currentPerson.name }, value ? text.wrote : text.cleared)
    stopAskingForReviewNote()
  }

  return (
    <Dialog size="md" labelledBy={titleId} onClose={stopAskingForReviewNote}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          keep(note.trim())
        }}
        className="flex flex-col gap-3 px-[18px] py-[18px] tablet:px-[22px] tablet:py-[22px]"
      >
        <h2 id={titleId} className="text-20 font-bold">
          {text.title}
        </h2>
        <p className="text-14 text-body">{text.intro(cardId)}</p>
        <textarea
          data-autofocus
          rows={3}
          maxLength={500}
          aria-labelledby={titleId}
          placeholder={text.placeholder}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className="w-full rounded-control border border-input-border bg-surface px-3 py-2 text-14"
        />
        <div className="flex justify-end gap-2 max-tablet:flex-col-reverse">
          <Button variant="secondary" size="xs" className="max-tablet:h-10" onClick={() => keep('')}>
            {text.skip}
          </Button>
          <Button type="submit" size="xs" className="max-tablet:h-10">
            {text.save}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
