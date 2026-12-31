import { useState, type ReactNode } from 'react'
import { formatTime } from '../dates'
import { useCardHelp } from '../hooks/useCardHelp'
import type { Member } from '../hooks/usePeople'
import { help as text } from '../text/help'
import { Button } from './Button'
import { Select } from './Select'

const link = 'min-h-6 text-13 font-semibold text-link hover:text-link-hover max-tablet:min-h-10 pointer-coarse:min-h-10'
const box = 'rounded-box border border-card-hover bg-primary-soft px-3 py-2.5'
const field = 'w-full rounded-control border border-input-border bg-surface px-3 py-2 text-14'

interface CardHelpProps {
  boardId: string
  cardId: string
  people: readonly Member[]
  isReadOnly: boolean
}

/** Where work on the card stopped, and who is asked to help with it. */
export function CardHelp({ boardId, cardId, people, isReadOnly }: CardHelpProps) {
  const { card, myId, nameOf, stop, ask, take, closeRequest } = useCardHelp(boardId, cardId)
  const [open, setOpen] = useState<'stop' | 'help'>()
  const [note, setNote] = useState('')
  const [from, setFrom] = useState('')
  if (!card) return null
  const others = people.filter((person) => person.id !== myId)
  const hasStopped = Boolean(card.stoppedNote)
  const hasRequest = Boolean(card.helpNote)
  if (isReadOnly && !hasStopped && !hasRequest) return null

  function show(form: 'stop' | 'help') {
    setNote('')
    setFrom('')
    setOpen(form)
  }

  function save() {
    const words = note.trim()
    if (!words || (open === 'help' && !from)) return
    if (open === 'stop') stop(words)
    else ask(from, words)
    setOpen(undefined)
  }

  const buttons = (label: string, isReady: boolean): ReactNode => (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" size="xs" onClick={() => setOpen(undefined)}>
        {text.cancel}
      </Button>
      <Button size="xs" disabled={!isReady} onClick={save}>
        {label}
      </Button>
    </div>
  )

  return (
    <div className="flex flex-col gap-2.5">
      {hasStopped && (
        <div className={box}>
          <b className="block text-12 text-link-strong">
            {text.stopped(card.stoppedBy ?? '', card.stoppedAt ? formatTime(card.stoppedAt) : '')}
          </b>
          <p className="text-14 leading-[1.55] wrap-anywhere whitespace-pre-line">{card.stoppedNote}</p>
          {!isReadOnly && (
            <button type="button" onClick={() => stop('')} className={link}>
              {text.resume}
            </button>
          )}
        </div>
      )}
      {hasRequest && (
        <div className={box}>
          <b className="block text-12 text-link-strong">{text.asked(card.helpBy ?? '', nameOf(card.helpFrom))}</b>
          <p className="text-14 leading-[1.55] wrap-anywhere whitespace-pre-line">{card.helpNote}</p>
          <div className="flex flex-wrap items-center gap-x-4">
            {card.helpTaken ? (
              <span className="text-13 font-semibold text-muted">{text.taken}</span>
            ) : (
              !isReadOnly && card.helpFrom === myId && (
                <button type="button" onClick={take} className={link}>
                  {text.take}
                </button>
              )
            )}
            {!isReadOnly && (
              <button type="button" onClick={closeRequest} className={link}>
                {text.close}
              </button>
            )}
          </div>
        </div>
      )}
      {open === 'stop' && (
        <>
          <textarea
            autoFocus
            rows={2}
            maxLength={300}
            aria-label={text.stop}
            placeholder={text.stopPlaceholder}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={field}
          />
          {buttons(text.stopSave, note.trim() !== '')}
        </>
      )}
      {open === 'help' && (
        <>
          {others.length === 0 ? (
            <p className="text-13 text-muted">{text.noOne}</p>
          ) : (
            <Select
              label={text.from}
              value={from}
              options={[{ value: '', label: text.choose }, ...others.map(({ id, name }) => ({ value: id, label: name }))]}
              onChange={setFrom}
            />
          )}
          <textarea
            rows={2}
            maxLength={300}
            aria-label={text.what}
            placeholder={text.what}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={field}
          />
          {buttons(text.ask, note.trim() !== '' && from !== '')}
        </>
      )}
      {!isReadOnly && !open && (
        <div className="flex flex-wrap gap-x-4">
          {!hasStopped && (
            <button type="button" onClick={() => show('stop')} className={link}>
              {text.stopOpen}
            </button>
          )}
          {!hasRequest && (
            <button type="button" onClick={() => show('help')} className={link}>
              {text.askOpen}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
