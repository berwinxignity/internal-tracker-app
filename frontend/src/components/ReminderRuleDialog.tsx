import { useId, useState } from 'react'
import { useBoards, type Board } from '../hooks/useBoards'
import { reminderRule as text } from '../text/reminderRule'
import { Button } from './Button'
import { Dialog } from './Dialog'

interface ReminderRuleDialogProps {
  board: Board
  onClose: () => void
  onSaved: (message: string) => void
}

/** Chooses after how many days without activity a card's assignees get a reminder. */
export function ReminderRuleDialog({ board, onClose, onSaved }: ReminderRuleDialogProps) {
  const { reminderOptions, updateBoard } = useBoards()
  const [days, setDays] = useState(board.reminderDays)
  const id = useId()

  return (
    <Dialog size="md" labelledBy={`${id}-title`} onClose={onClose}>
      <div className="p-[18px] tablet:p-[22px]">
        <h2 id={`${id}-title`} className="mb-1.5 text-18 font-bold">
          {text.title}
        </h2>
        <p className="text-14 leading-[1.55] text-body">{text.intro}</p>
        <div id={`${id}-after`} className="mt-3.5 mb-2 text-13 font-semibold text-label">
          {text.after}
        </div>
        <div role="radiogroup" aria-labelledby={`${id}-after`} className="flex flex-wrap gap-2">
          {reminderOptions.map((option) => (
            <label
              key={option}
              className={`relative inline-flex h-8 cursor-pointer items-center rounded-full border px-3 text-13 font-medium has-focus-visible:outline-2 has-focus-visible:outline-primary pointer-coarse:h-10 ${
                option === days
                  ? 'border-nav-active bg-nav-active text-nav-heading'
                  : 'border-input-border bg-surface text-label'
              }`}
            >
              <input
                type="radio"
                name={id}
                checked={option === days}
                onChange={() => setDays(option)}
                className="sr-only"
              />
              {text.option(option)}
            </label>
          ))}
        </div>
        <p className="mt-3.5 text-13 leading-[1.55] text-muted">{text.help(days)}</p>
        <div className="mt-[18px] flex flex-col-reverse justify-end gap-2.5 border-t border-border pt-4 tablet:flex-row">
          <Button variant="secondary" size="bar" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button
            size="bar"
            onClick={() => {
              if (days !== board.reminderDays) updateBoard(board.id, { reminderDays: days })
              onSaved(text.saved(days))
            }}
          >
            {text.save}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
