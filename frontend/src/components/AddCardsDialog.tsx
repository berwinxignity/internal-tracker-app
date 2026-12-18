import { useId, useRef, useState } from 'react'
import { useKanban, type Stage } from '../hooks/useKanban'
import { usePeople } from '../hooks/usePeople'
import { addCards as text } from '../text/addCards'
import { MAX_CARD_TITLE } from '../validation'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { DiscardDialog } from './DiscardDialog'
import { CloseIcon, PlusIcon } from './icons'
import { SimilarCards } from './SimilarCards'

const MAX_ROWS = 50
const START_ROWS = 3

const input =
  'w-full rounded-control border border-input-border bg-surface px-3 text-14 font-normal text-text placeholder:text-muted pointer-coarse:text-16'
const iconButton =
  'grid size-8 flex-none place-items-center rounded-[7px] text-body enabled:hover:bg-border enabled:hover:text-text disabled:opacity-40 pointer-coarse:size-10'

interface Row {
  id: number
  title: string
  description: string
}

/** common: every card gets the same title. uncommon: every card has its own. */
type Mode = keyof typeof text.modes
const modes: Mode[] = ['common', 'uncommon']

const chip = (isOn: boolean) =>
  `h-8 rounded-full border px-3 text-13 font-medium pointer-coarse:h-10 ${
    isOn ? 'border-nav-active bg-nav-active text-nav-heading' : 'border-input-border bg-surface text-label'
  }`

const newRow = (id: number): Row => ({ id, title: '', description: '' })

interface AddCardsDialogProps {
  boardId: string
  /** The stage chosen at first. */
  stage: Stage
  onMessage: (message: string) => void
  onClose: () => void
}

/** Creates several cards at once. */
export function AddCardsDialog({ boardId, stage, onMessage, onClose }: AddCardsDialogProps) {
  const { stages, cards, addCard } = useKanban(boardId)
  const { me } = usePeople()
  const [target, setTarget] = useState(stage)
  const [mode, setMode] = useState<Mode>('common')
  const [heading, setHeading] = useState('')
  const [rows, setRows] = useState<readonly Row[]>(() => Array.from({ length: START_ROWS }, (_, id) => newRow(id)))
  const [nextId, setNextId] = useState(START_ROWS)
  /** The row that was added last. */
  const addedId = nextId > START_ROWS ? nextId - 1 : undefined
  const [isAsking, setIsAsking] = useState(false)
  const isCreating = useRef(false)
  /** No warnings while saving: each new card would be found as a copy of the row it came from. */
  const [isSaving, setIsSaving] = useState(false)
  const titleId = useId()
  const isCommon = mode === 'common'
  const filled = rows.filter((row) => (isCommon ? heading.trim() && row.description.trim() : row.title.trim()))
  const hasTyped = heading.trim() !== '' || rows.some((row) => row.title.trim() || row.description.trim())
  const close = () => (hasTyped ? setIsAsking(true) : onClose())

  const changeRow = (id: number, changes: Partial<Row>) =>
    setRows(rows.map((row) => (row.id === id ? { ...row, ...changes } : row)))

  function addRow() {
    setRows([...rows, newRow(nextId)])
    setNextId(nextId + 1)
  }

  async function create() {
    if (isCreating.current) return // a second click must not add the cards twice
    isCreating.current = true
    setIsSaving(true)
    // One after another, so the cards keep the order they were typed in.
    for (const [index, row] of filled.entries()) {
      const title = (isCommon ? heading : row.title).trim()
      try {
        await addCard({ title, stageId: target.id, assigneeIds: me ? [me.id] : [] }, row.description.trim())
      } catch {
        setRows(filled.slice(index)) // keeps only the ones not saved, ready to try again
        isCreating.current = false
        setIsSaving(false)
        return
      }
    }
    onMessage(text.added(filled.length, target.name))
    onClose()
  }

  function summary() {
    if (filled.length > 0) return text.summary(filled.length, target.name)
    if (!isCommon) return text.needsTitle
    return heading.trim() ? text.needsDescription : text.needsHeading
  }

  return (
    <Dialog size="xl" labelledBy={titleId} onClose={close}>
      <div className="px-[18px] pt-[18px] tablet:px-[22px] tablet:pt-[22px]">
        <div className="flex items-center justify-between gap-2.5">
          <h2 id={titleId} className="text-18 font-bold">
            {text.title}
          </h2>
          <button type="button" aria-label={text.close} onClick={close} className={iconButton}>
            <CloseIcon size={18} />
          </button>
        </div>
        <p className="mt-1 mb-4 text-14 leading-[1.55] text-body">{text.intro[mode]}</p>
        <div className="mb-2 text-13 font-semibold text-label">{text.stage}</div>
        <div role="group" aria-label={text.stage} className="flex flex-wrap gap-2">
          {stages.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === target.id}
              onClick={() => setTarget(item)}
              className={chip(item.id === target.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
        <div className="mt-3.5 mb-2 text-13 font-semibold text-label">{text.mode}</div>
        <div role="group" aria-label={text.mode} className="flex flex-wrap gap-2">
          {modes.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === mode}
              onClick={() => setMode(item)}
              className={chip(item === mode)}
            >
              {text.modes[item]}
            </button>
          ))}
        </div>
        {isCommon && (
          <input
            aria-label={text.modes.common}
            placeholder={text.headingPlaceholder}
            maxLength={MAX_CARD_TITLE}
            value={heading}
            onChange={(event) => setHeading(event.target.value)}
            className={`${input} mt-2.5 h-10`}
          />
        )}
        {isCommon && !isSaving && <SimilarCards title={heading} cards={cards} stages={stages} />}
        <div className="mt-3.5 mb-2 text-13 font-semibold text-label">{text.cards}</div>
        <ol className="flex flex-col gap-2.5">
          {rows.map((row, index) => (
            <li
              key={row.id}
              className="flex items-start gap-2 rounded-box border border-border bg-inset p-2.5 tablet:gap-2.5 tablet:p-3"
            >
              <span className="mt-[7px] grid size-[26px] flex-none place-items-center rounded-full bg-pill-inactive text-12 font-bold text-pill-inactive-text">
                {index + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {!isCommon && (
                  <input
                    // A row that was just added is ready to type in.
                    autoFocus={row.id === addedId}
                    aria-label={text.rowTitle(index + 1)}
                    placeholder={text.rowTitlePlaceholder}
                    maxLength={MAX_CARD_TITLE}
                    value={row.title}
                    onChange={(event) => changeRow(row.id, { title: event.target.value })}
                    className={`${input} h-10`}
                  />
                )}
                {!isCommon && !isSaving && <SimilarCards title={row.title} cards={cards} stages={stages} />}
                <textarea
                  autoFocus={isCommon && row.id === addedId}
                  rows={2}
                  aria-label={text.rowDescription(index + 1)}
                  placeholder={isCommon ? text.description : text.optionalDescription}
                  maxLength={5000}
                  value={row.description}
                  onChange={(event) => changeRow(row.id, { description: event.target.value })}
                  className={`${input} min-h-11 resize-y py-[9px] leading-[1.45]`}
                />
              </div>
              <button
                type="button"
                aria-label={text.removeRow(index + 1)}
                data-tooltip={text.removeTooltip}
                disabled={rows.length === 1}
                onClick={() => setRows(rows.filter(({ id }) => id !== row.id))}
                className={`mt-1 ${iconButton}`}
              >
                <CloseIcon size={16} />
              </button>
            </li>
          ))}
        </ol>
        {rows.length < MAX_ROWS && (
          <button
            type="button"
            onClick={addRow}
            className="mt-2 flex items-center gap-2 rounded-control p-2.5 text-13 font-medium text-body hover:bg-border hover:text-text"
          >
            <PlusIcon size={16} />
            {text.addRow}
          </button>
        )}
      </div>
      <div className="sticky bottom-0 mt-3 flex flex-col gap-2.5 border-t border-border bg-surface px-[18px] py-3.5 tablet:flex-row tablet:items-center tablet:px-[22px] tablet:py-4">
        <span aria-live="polite" className="text-13 wrap-anywhere text-body tablet:mr-auto">
          {summary()}
        </span>
        <div className="flex flex-none gap-2.5 max-tablet:*:flex-1">
          <Button variant="secondary" size="bar" onClick={close}>
            {text.cancel}
          </Button>
          <Button size="bar" disabled={filled.length === 0} onClick={create}>
            {text.submit(filled.length)}
          </Button>
        </div>
      </div>
      {isAsking && <DiscardDialog body={text.unsaved} onKeep={() => setIsAsking(false)} onDiscard={onClose} />}
    </Dialog>
  )
}
