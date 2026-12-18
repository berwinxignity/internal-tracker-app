import { useId, useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { useBoards, type Board } from '../hooks/useBoards'
import { useKanban, type Priority } from '../hooks/useKanban'
import { usePeople } from '../hooks/usePeople'
import { useShowMessage } from '../hooks/useShowMessage'
import { isDueDate, MIN_DUE } from '../dates'
import { isEmptyContent, type RichContent } from '../richContent'
import { addCard as text } from '../text/addCard'
import { common } from '../text/common'
import { MAX_CARD_TITLE } from '../validation'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { DiscardDialog } from './DiscardDialog'
import { CloseIcon } from './icons'
import { RichTextEditor } from './RichTextEditor'
import { Select } from './Select'
import { SimilarCards } from './SimilarCards'

const priorities: readonly Priority[] = ['Low', 'Medium', 'High']

const label = 'mb-2 block text-12 font-bold tracking-[.06em] text-muted uppercase'
const input =
  'h-10 w-full rounded-control border border-input-border bg-surface px-3 text-14 text-text placeholder:text-muted pointer-coarse:text-16'

interface AddCardDialogProps {
  /** The board chosen at first. Without it: the first one. */
  initialBoardId?: string
  onClose: () => void
}

/** One card with all its details, for any board. */
export function AddCardDialog({ initialBoardId, onClose }: AddCardDialogProps) {
  const { boards } = useBoards()
  const [boardId, setBoardId] = useState(initialBoardId ?? boards[0]?.id ?? '')
  const board = boards.find(({ id }) => id === boardId) ?? boards[0]
  const titleId = useId()

  return board ? (
    <CardForm board={board} boards={boards} titleId={titleId} onBoardChange={setBoardId} onClose={onClose} />
  ) : (
    <Dialog size="lg" labelledBy={titleId} onClose={onClose}>
      <div className="px-[18px] py-[18px] tablet:px-[22px] tablet:py-[22px]">
        <Heading id={titleId} onClose={onClose} />
        <p className="mt-2 text-14 text-body">{text.noBoards}</p>
      </div>
    </Dialog>
  )
}

function Heading({ id, onClose }: { id: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2.5">
      <h2 id={id} className="text-22 font-bold">
        {text.title}
      </h2>
      <button
        type="button"
        aria-label={text.close}
        onClick={onClose}
        className="grid size-8 flex-none place-items-center rounded-[7px] text-body hover:bg-border hover:text-text pointer-coarse:size-10"
      >
        <CloseIcon size={18} />
      </button>
    </div>
  )
}

function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div aria-hidden="true" className={label}>
        {name}
      </div>
      {children}
    </div>
  )
}

interface CardFormProps {
  board: Board
  boards: readonly Board[]
  titleId: string
  onBoardChange: (boardId: string) => void
  onClose: () => void
}

function CardForm({ board, boards, titleId, onBoardChange, onClose }: CardFormProps) {
  const { stages, cards, addCard, updateCard } = useKanban(board.id)
  const { me, getBoardPeople } = usePeople()
  const showMessage = useShowMessage()
  const people = getBoardPeople(board.memberIds)
  const [title, setTitle] = useState('')
  const [isTitleMissing, setIsTitleMissing] = useState(false)
  const [hasOptions, setHasOptions] = useState(false)
  const [chosenStageId, setStageId] = useState('')
  const [chosenAssigneeId, setAssigneeId] = useState(me?.id ?? '')
  const [priority, setPriority] = useState<Priority>('Medium')
  const [due, setDue] = useState('')
  const [isDueWrong, setIsDueWrong] = useState(false)
  const [details, setDetails] = useState<RichContent>()
  const [isAsking, setIsAsking] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const isCreating = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  // After the board is changed, a stage or person of the old board no longer counts.
  const stage = stages.find(({ id }) => id === chosenStageId) ?? stages[0]
  const assigneeId = people.some(({ id }) => id === chosenAssigneeId) ? chosenAssigneeId : ''
  const hasTyped = title.trim() !== '' || (details !== undefined && !isEmptyContent(details))
  const close = () => (hasTyped ? setIsAsking(true) : onClose())

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const cardTitle = title.trim()
    if (!cardTitle) return setIsTitleMissing(true)
    if (due && !isDueDate(due)) return setIsDueWrong(true)
    if (!stage || isCreating.current) return // a second click must not add the card twice
    isCreating.current = true
    setIsSaving(true)
    try {
      const card = await addCard(
        { title: cardTitle, stageId: stage.id, assigneeIds: assigneeId ? [assigneeId] : [] },
        details && !isEmptyContent(details) ? details : undefined,
      )
      if (priority !== 'Medium' || due) updateCard(card.id, { priority, due: due || null })
      showMessage(text.added(card.id, board.name))
      onClose()
    } catch {
      // Not saved (a message says so). Everything typed stays.
      isCreating.current = false
      setIsSaving(false)
    }
  }

  return (
    <Dialog size="xl" labelledBy={titleId} onClose={close}>
      <form ref={form} noValidate onSubmit={save} className="flex flex-col gap-4 px-[18px] py-[18px] tablet:px-[22px] tablet:py-[22px]">
        <Heading id={titleId} onClose={close} />
        <Field name={text.board}>
          <Select
            label={text.board}
            value={board.id}
            options={boards.map(({ id, name }) => ({ value: id, label: name }))}
            onChange={onBoardChange}
          />
        </Field>
        <div>
          <label htmlFor={`${titleId}-card`} className={label}>
            {text.cardTitle} {text.required}
          </label>
          <input
            id={`${titleId}-card`}
            autoFocus
            required
            maxLength={MAX_CARD_TITLE}
            placeholder={text.titlePlaceholder}
            aria-invalid={isTitleMissing}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              setIsTitleMissing(false)
            }}
            className={input}
          />
          {isTitleMissing && (
            <p role="alert" className="mt-1.5 text-13 text-danger">
              {text.titleMissing}
            </p>
          )}
          {/* Not while saving: the new card would be found as a copy of itself. */}
          {!isSaving && <SimilarCards title={title} cards={cards} stages={stages} />}
        </div>
        <button
          type="button"
          aria-expanded={hasOptions}
          onClick={() => setHasOptions(!hasOptions)}
          className="self-start text-left text-14 font-semibold text-primary hover:text-primary-hover pointer-coarse:min-h-10"
        >
          {hasOptions ? text.fewerOptions : text.moreOptions}
        </button>
        {hasOptions && (
          <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
            <Field name={text.stage}>
              <Select
                label={text.stage}
                value={stage?.id ?? ''}
                options={stages.map(({ id, name }) => ({ value: id, label: name }))}
                onChange={setStageId}
              />
            </Field>
            <Field name={text.assignee}>
              <Select
                label={text.assignee}
                value={assigneeId}
                options={[{ value: '', label: text.noAssignee }, ...people.map(({ id, name }) => ({ value: id, label: name }))]}
                onChange={setAssigneeId}
              />
            </Field>
            <Field name={text.priority}>
              <Select
                label={text.priority}
                value={priority}
                options={priorities.map((value) => ({ value, label: value }))}
                onChange={setPriority}
              />
            </Field>
            <Field name={text.due}>
              <input
                type="date"
                aria-label={text.due}
                min={MIN_DUE}
                value={due}
                onChange={(event) => {
                  setDue(event.target.value)
                  setIsDueWrong(false)
                }}
                className={input}
              />
              {isDueWrong && (
                <span role="alert" className="mt-1 block text-12 font-medium text-danger">
                  {common.dueInvalid}
                </span>
              )}
            </Field>
          </div>
        )}
        <div>
          <div aria-hidden="true" className="mb-2 text-15 font-bold">
            {text.details}
          </div>
          {/* The key gives the @ list the people of the chosen board; the text typed so far is kept. */}
          <RichTextEditor
            key={board.id}
            label={text.details}
            placeholder={text.detailsPlaceholder}
            initialContent={details}
            people={people}
            heightClass="min-h-[160px]"
            onChange={setDetails}
            onSubmit={() => form.current?.requestSubmit()}
          />
          <p className="mt-1.5 text-right text-12 text-muted">{text.filesHint}</p>
        </div>
        <Button type="submit" size="md" disabled={isSaving} className="w-full rounded-full">
          {isSaving ? text.submitting : text.submit}
        </Button>
      </form>
      {isAsking && <DiscardDialog body={text.unsaved} onKeep={() => setIsAsking(false)} onDiscard={onClose} />}
    </Dialog>
  )
}
