import { useEffect, useId, useState, type SubmitEvent } from 'react'
import { toDay } from '../dates'
import { formatDate } from '../formatDate'
import { useCardTime } from '../hooks/useCardTime'
import { useShowMessage } from '../hooks/useShowMessage'
import { formatClock, formatMinutes, toMinutes } from '../hours'
import { cardPage } from '../text/cardPage'
import { Button } from './Button'
import { CloseIcon } from './icons'

const text = cardPage.hours
const input =
  'h-9 rounded-control border border-input-border bg-surface px-3 text-14 text-text placeholder:text-muted pointer-coarse:h-11 pointer-coarse:text-16'

/** Spent hours of a card: the total, who added what, and a row to add more. */
export function CardHours({ cardId, isReadOnly }: { cardId: string; isReadOnly: boolean }) {
  const { entries, isFailed, total, add, remove, startedAt, start, stop } = useCardTime(cardId)
  const showMessage = useShowMessage()
  const [isTiming, setIsTiming] = useState(false)
  const [hours, setHours] = useState('')
  const [note, setNote] = useState('')
  const [isWrong, setIsWrong] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const titleId = useId()
  const errorId = useId()

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const minutes = toMinutes(hours)
    if (minutes === null) return setIsWrong(true)
    if (isSaving) return
    setIsSaving(true)
    if (await add(minutes, note.trim())) {
      setHours('')
      setNote('')
    }
    setIsSaving(false)
  }

  async function toggleTimer() {
    if (isTiming) return
    setIsTiming(true)
    if (startedAt === null) {
      const stopped = await start()
      if (stopped) showMessage(text.stoppedOther(formatMinutes(stopped.minutes), stopped.cardId))
    } else if (!(await stop())) showMessage(text.tooShort)
    setIsTiming(false)
  }

  if (isReadOnly && !entries?.length) return null
  return (
    <section aria-labelledby={titleId}>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <h3 id={titleId} className="text-12 font-bold tracking-[.06em] text-muted uppercase">
          {text.title}
        </h3>
        {total > 0 && <span className="text-13 font-semibold text-text">{text.total(formatMinutes(total))}</span>}
      </div>
      {isFailed && <p className="text-13 text-danger">{text.loadFailed}</p>}
      {!isReadOnly && entries && (
        <div className="mb-1 flex flex-wrap items-center gap-2.5">
          <Button
            variant={startedAt === null ? 'secondary' : 'primary'}
            size="xs"
            disabled={isTiming}
            onClick={() => void toggleTimer()}
            className="pointer-coarse:h-11"
          >
            {startedAt === null ? text.start : text.stop}
          </Button>
          {startedAt !== null && <Elapsed since={startedAt} />}
        </div>
      )}
      <ul>
        {entries?.map((entry) => (
          <li key={entry.id} className="flex items-center gap-2 py-1 text-13 text-body pointer-coarse:min-h-11">
            <span className="min-w-0 flex-1 wrap-anywhere">
              <b className="text-text">{formatMinutes(entry.minutes)}</b> · {entry.name} · {formatDate(toDay(entry.at))}
              {entry.note && ` · ${entry.note}`}
            </span>
            {!isReadOnly && entry.canRemove && (
              <button
                type="button"
                aria-label={text.remove(formatMinutes(entry.minutes), entry.name)}
                data-tooltip={text.removeTitle}
                onClick={() => void remove(entry)}
                className="grid size-7 flex-none place-items-center rounded-[6px] text-muted hover:bg-page-tint hover:text-danger max-tablet:size-10 pointer-coarse:size-10"
              >
                <CloseIcon size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!isReadOnly && entries && (
        <form noValidate onSubmit={save} className="mt-1 flex flex-wrap items-center gap-2">
          <input
            aria-label={text.hours}
            placeholder={text.hours}
            inputMode="decimal"
            maxLength={5}
            aria-invalid={isWrong}
            aria-describedby={isWrong ? errorId : undefined}
            value={hours}
            onChange={(event) => {
              setHours(event.target.value)
              setIsWrong(false)
            }}
            className={`${input} w-24`}
          />
          <input
            aria-label={text.note}
            placeholder={text.note}
            maxLength={300}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className={`${input} min-w-[140px] flex-1`}
          />
          <Button type="submit" size="xs" disabled={isSaving || !hours.trim()}>
            {text.add}
          </Button>
          {isWrong && (
            <p id={errorId} role="alert" className="w-full text-13 text-danger">
              {text.wrong}
            </p>
          )}
        </form>
      )}
    </section>
  )
}

/** How long the timer has been running, counting up. */
function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <span role="timer" className="text-13 font-semibold text-text tabular-nums">
      {formatClock((now - since) / 1000)}
    </span>
  )
}
