import { useId, useState, type SubmitEvent } from 'react'
import { addDays, daysBetween, todayIso } from '../dates'
import { formatShortDate, formatWeekday } from '../formatDate'
import { useLeave, type LeaveReason } from '../hooks/useLeave'
import { usePeople, type Member } from '../hooks/usePeople'
import { leave } from '../text/leave'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { DiscardDialog } from './DiscardDialog'
import { CloseIcon } from './icons'
import { Select } from './Select'

const text = leave.dialog
const MAX_DAYS = 90
const DEFAULT_DAYS = 5
const field = 'flex flex-col gap-1.5 text-13 font-semibold text-label'
const input =
  'h-10 w-full min-w-0 rounded-control border border-input-border bg-surface px-2.5 text-14 font-normal text-text pointer-coarse:text-16'

interface LeaveDialogProps {
  member: Member
  onClose: () => void
  /** Called with a short message after the leave was saved or ended. */
  onDone: (message: string) => void
}

/** Sets or changes someone's leave and hands over their open cards. */
export function LeaveDialog({ member, onClose, onDone }: LeaveDialogProps) {
  const { me } = usePeople()
  const { getLeave, getOpenCards, getOverlap, saveLeave, endLeave } = useLeave()
  const existing = getLeave(member.id)
  const [initial] = useState(() => ({
    start: existing?.start ?? todayIso(),
    days: String(existing ? daysBetween(existing.start, existing.end) + 1 : DEFAULT_DAYS),
    reason: existing?.reason ?? ('' as LeaveReason),
    plan: existing?.plan ?? {},
    shouldGiveBack: existing?.shouldGiveBack ?? true,
  }))
  const [draft, setDraft] = useState(initial)
  const [isAsking, setIsAsking] = useState(false)
  const titleId = useId()
  const change = (changes: Partial<typeof draft>) => setDraft({ ...draft, ...changes })

  const isOwn = member.id === me?.id
  const first = member.name.split(' ')[0] ?? member.name
  const days = Number(draft.days)
  const hasDates = draft.start !== '' && Number.isInteger(days) && days >= 1 && days <= MAX_DAYS
  const end = hasDates ? addDays(draft.start, days - 1) : ''
  const isPast = hasDates && end < todayIso()
  const isValid = hasDates && !isPast

  const openCards = getOpenCards(member.id).map(({ card, board, candidates }) => {
    const options = candidates.map(({ id, name }) => {
      const awayUntil = hasDates ? getOverlap(id, draft.start, end) : undefined
      return {
        value: id,
        label: awayUntil ? text.away(name, formatShortDate(awayUntil)) : name,
        isDisabled: awayUntil !== undefined,
      }
    })
    const chosen = options.find(({ value, isDisabled }) => value === draft.plan[card.id] && !isDisabled)
    return { card, board, options, toId: chosen?.value ?? '' }
  })
  // People who can take every card.
  const shared = (openCards[0]?.options ?? []).filter(
    ({ value, isDisabled }) =>
      !isDisabled && openCards.every(({ options }) => options.some((option) => option.value === value)),
  )
  const firstTo = openCards[0]?.toId ?? ''
  const allTo = openCards.every(({ toId }) => toId === firstTo) ? firstTo : ''

  function close() {
    if (JSON.stringify(draft) === JSON.stringify(initial)) onClose()
    else setIsAsking(true)
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isValid) return
    const handed = openCards.filter(({ toId }) => toId !== '')
    saveLeave(member, {
      start: draft.start,
      end,
      reason: draft.reason,
      plan: Object.fromEntries(handed.map(({ card, toId }) => [card.id, toId])),
      shouldGiveBack: draft.shouldGiveBack,
    })
    onDone(text.saved(isOwn ? null : member.name, formatShortDate(draft.start), formatShortDate(end), handed.length))
  }

  function renderDates() {
    if (!isValid) return <b>{isPast ? text.past : text.invalid}</b>
    return (
      <>
        <b>{text.range(formatWeekday(draft.start), formatWeekday(end), days)}</b> {text.backOn}{' '}
        <b>{formatWeekday(addDays(end, 1))}</b>
      </>
    )
  }

  return (
    <Dialog labelledBy={titleId} onClose={close}>
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col gap-3.5 px-[18px] py-5 tablet:px-[26px] tablet:py-6"
      >
        <div className="flex items-center gap-2.5">
          <h2 id={titleId} className="min-w-0 flex-1 text-19 font-bold wrap-anywhere">
            {isOwn ? text.ownTitle : text.title(member.name)}
          </h2>
          <button
            type="button"
            aria-label={text.close}
            onClick={close}
            className="grid size-9 flex-none place-items-center rounded-control text-body hover:bg-page-tint hover:text-text pointer-coarse:size-11"
          >
            <CloseIcon size={20} />
          </button>
        </div>
        <p className="text-14 leading-[1.55] text-body">{isOwn ? text.ownIntro : text.intro(first)}</p>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(160px,100%),1fr))] gap-3">
          <label className={field}>
            {text.start}
            <input
              type="date"
              value={draft.start}
              onChange={(event) => change({ start: event.target.value })}
              className={input}
            />
          </label>
          <label className={field}>
            {text.days}
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_DAYS}
              value={draft.days}
              onChange={(event) => change({ days: event.target.value })}
              className={input}
            />
          </label>
          <div className={field}>
            {text.reason}
            <Select
              label={text.reason}
              value={draft.reason}
              options={text.reasons}
              onChange={(reason) => change({ reason })}
            />
            <span className="text-12 font-normal text-muted">{text.reasonHint}</span>
          </div>
        </div>
        <div role="status" className="rounded-box border border-border bg-inset px-3 py-2.5 text-14 text-label">
          {text.notAvailable} {renderDates()}
        </div>
        <h3 className="mt-1.5 flex items-baseline gap-2 text-14 font-bold">
          {text.handOver}
          <span className="text-13 font-medium text-muted">{text.cards(openCards.length)}</span>
        </h3>
        {openCards.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-2.5 text-13 text-body">
              {text.handAll}
              <Select
                label={text.handAllLabel}
                value={shared.some(({ value }) => value === allTo) ? allTo : ''}
                options={[{ value: '', label: text.choose }, ...shared]}
                onChange={(toId) => {
                  if (toId) change({ plan: Object.fromEntries(openCards.map(({ card }) => [card.id, toId])) })
                }}
                className="flex-[1_1_200px]"
              />
            </div>
            <ul className="rounded-box border border-border">
              {openCards.map(({ card, board, options, toId }) => (
                <li
                  key={card.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-divider px-3 py-2.5 last:border-b-0"
                >
                  <div className="min-w-0 flex-[1_1_220px] text-14 wrap-anywhere">
                    <span className="mr-1.5 font-[family-name:ui-monospace,Menlo,monospace] text-12 text-muted">
                      {card.id}
                    </span>
                    <b className="font-semibold">{card.title}</b>
                    <div className="mt-0.5 text-12 text-muted">{board.name}</div>
                  </div>
                  <Select
                    label={text.handTo(card.id)}
                    value={toId}
                    options={[{ value: '', label: text.keepWith(first) }, ...options]}
                    onChange={(id) => change({ plan: { ...draft.plan, [card.id]: id } })}
                    className="flex-[1_1_180px]"
                  />
                </li>
              ))}
            </ul>
            <p className="-mt-1.5 text-12 leading-[1.55] text-body">{text.note}</p>
            <label className="flex cursor-pointer items-start gap-2.5 text-14 text-label">
              <input
                type="checkbox"
                checked={draft.shouldGiveBack}
                onChange={(event) => change({ shouldGiveBack: event.target.checked })}
                className="mt-px size-[18px] flex-none accent-primary"
              />
              {text.giveBack(first)}
            </label>
          </>
        )}
        <div className="rounded-box border border-notice-border bg-notice p-3 text-13 leading-normal wrap-anywhere text-notice-text">
          <b>{text.preview(isOwn ? 'your' : `${first}’s`)}</b> “
          {isValid
            ? leave.notice(member.name, formatShortDate(draft.start), formatShortDate(end))
            : text.noticeUnknown(member.name)}
          ” {isOwn ? text.previewRest('your', 'you') : text.previewRest('their', 'them')}
        </div>
        <div className="flex flex-col-reverse justify-end gap-2.5 pt-1 tablet:flex-row tablet:items-center">
          {existing && (
            <button
              type="button"
              onClick={() => {
                endLeave(member.id)
                onDone(isOwn ? text.ownEnded : text.ended(first))
              }}
              className="rounded-control px-1 py-1.5 text-14 font-semibold text-danger hover:underline tablet:mr-auto pointer-coarse:min-h-11"
            >
              {text.end}
            </button>
          )}
          <Button variant="secondary" size="bar" onClick={close}>
            {text.cancel}
          </Button>
          <Button type="submit" size="bar" disabled={!isValid}>
            {existing ? text.save : leave.set}
          </Button>
        </div>
      </form>
      {isAsking && <DiscardDialog body={text.discard} onKeep={() => setIsAsking(false)} onDiscard={onClose} />}
    </Dialog>
  )
}
