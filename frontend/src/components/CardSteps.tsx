import { useId, useState } from 'react'
import { useCard, type Step } from '../hooks/useCard'
import { cardPage } from '../text/cardPage'
import { CloseIcon } from './icons'

const text = cardPage.steps
const MAX_LENGTH = 200
const checkbox = 'size-[18px] flex-none accent-primary'
/** Around a tick box, so a finger has more than the box to hit. */
const tickArea = 'grid flex-none place-items-center max-tablet:size-8 pointer-coarse:size-8'
const field =
  'field-sizing-content w-full min-w-0 resize-none rounded-[6px] bg-transparent px-1.5 py-1 text-14 leading-[1.5] wrap-anywhere placeholder:text-muted pointer-coarse:text-16'

interface CardStepsProps {
  boardId: string
  cardId: string
  isReadOnly: boolean
}

/** Checklist of a card. */
export function CardSteps({ boardId, cardId, isReadOnly }: CardStepsProps) {
  const { details, addStep } = useCard(boardId, cardId)
  const [draft, setDraft] = useState('')
  const titleId = useId()
  const { steps } = details
  const doneCount = steps.filter((step) => step.isDone).length

  function add() {
    if (draft.trim()) addStep(draft.trim())
    setDraft('')
  }

  if (isReadOnly && steps.length === 0) return null
  return (
    <section aria-labelledby={titleId}>
      <div className="mb-1.5 flex items-center gap-3">
        <h3 id={titleId} className="mr-auto text-12 font-bold tracking-[.06em] text-muted uppercase">
          {text.title}
        </h3>
        {steps.length > 0 && (
          <>
            <progress
              aria-label={text.progress}
              value={doneCount}
              max={steps.length}
              className="h-1.5 w-[120px] appearance-none overflow-hidden rounded-full bg-page-tint [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-page-tint [&::-webkit-progress-value]:bg-primary"
            />
            <span className="text-12 font-semibold text-muted">
              {doneCount}/{steps.length}
            </span>
          </>
        )}
      </div>
      <ul>
        {steps.map((step) => (
          <StepRow key={step.id} boardId={boardId} cardId={cardId} step={step} isReadOnly={isReadOnly} />
        ))}
      </ul>
      {!isReadOnly && (
        <div className="flex items-center gap-2 py-0.5 pointer-coarse:min-h-11">
          <span className={tickArea}>
            <input type="checkbox" disabled aria-hidden="true" className={checkbox} />
          </span>
          <input
            aria-label={text.add}
            placeholder={text.add}
            maxLength={MAX_LENGTH}
            enterKeyHint="done"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={add}
            onKeyDown={(event) => {
              // Enter also finishes a word in some languages, such as Japanese.
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) add()
            }}
            className={field}
          />
        </div>
      )}
    </section>
  )
}

function StepRow({ boardId, cardId, step, isReadOnly }: CardStepsProps & { step: Step }) {
  const { toggleStep, renameStep, deleteStep } = useCard(boardId, cardId)
  const [draft, setDraft] = useState(step.text)
  const isDoneStyle = step.isDone ? 'text-muted line-through' : 'text-text'

  function save() {
    const next = draft.trim()
    if (next && next !== step.text) renameStep(step.id, next)
    setDraft(next || step.text)
  }

  return (
    <li className="group flex items-center gap-2 py-0.5 pointer-coarse:min-h-11">
      <label className={tickArea}>
        <input
          type="checkbox"
          aria-label={step.text}
          checked={step.isDone}
          disabled={isReadOnly}
          onChange={() => toggleStep(step.id)}
          className={checkbox}
        />
      </label>
      {isReadOnly ? (
        <span className={`${field} ${isDoneStyle}`}>{step.text}</span>
      ) : (
        <>
          <textarea
            rows={1}
            aria-label={text.edit(step.text)}
            maxLength={MAX_LENGTH}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={save}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              event.currentTarget.blur()
            }}
            className={`${field} hover:bg-inset ${isDoneStyle}`}
          />
          <button
            type="button"
            aria-label={text.delete(step.text)}
            data-tooltip={text.deleteTitle}
            onClick={() => deleteStep(step.id)}
            className="grid size-7 flex-none place-items-center rounded-[6px] text-muted group-hover:opacity-100 hover:bg-page-tint hover:text-danger focus-visible:opacity-100 max-tablet:size-10 pointer-coarse:size-10 pointer-fine:opacity-0"
          >
            <CloseIcon size={14} />
          </button>
        </>
      )}
    </li>
  )
}
