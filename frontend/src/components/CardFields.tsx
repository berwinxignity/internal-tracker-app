import { useBoardPaths } from '../hooks/useBoardPaths'
import { useId, useRef, useState, type ReactNode } from 'react'
import { daysBetween, formatTime, isDueDate, MIN_DUE, toDay, todayIso } from '../dates'
import { formatDate } from '../formatDate'
import { useAway } from '../hooks/useAway'
import { useCard } from '../hooks/useCard'
import { useKanban, type Card, type Priority } from '../hooks/useKanban'
import { usePeople, type Member } from '../hooks/usePeople'
import { useShowMessage } from '../hooks/useShowMessage'
import { cardPage as text } from '../text/cardPage'
import { common } from '../text/common'
import { leave } from '../text/leave'
import { AwayTag } from './AwayTag'
import { Button } from './Button'
import { CardReminder } from './CardReminder'
import { DeleteCardButton } from './DeleteCardButton'
import { CloseIcon } from './icons'
import { MoveCardDialog } from './MoveCardDialog'
import { PersonAvatar } from './PersonAvatar'
import { Select } from './Select'

const priorities: { value: Priority; color: string }[] = [
  { value: 'High', color: 'bg-pill-failed text-pill-failed-text' },
  { value: 'Medium', color: 'bg-pill-pending text-pill-pending-text' },
  { value: 'Low', color: 'bg-pill-inactive text-pill-inactive-text' },
]

const pill = 'inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-12 font-semibold'
const addButton = 'self-start py-1 text-13 font-semibold text-link hover:text-link-hover max-tablet:min-h-10 pointer-coarse:min-h-10'
const pickList = 'mt-1.5 rounded-box border border-border bg-surface p-1 shadow-[0_8px_20px_var(--color-menu-shadow)]'
const removeButton = 'ml-auto grid size-7 flex-none place-items-center rounded-[6px] text-muted hover:bg-page-tint hover:text-text max-tablet:size-10 pointer-coarse:size-10'

interface CardFieldsProps {
  boardId: string
  boardName: string
  /** Reminder rule of the board. 0 is off. */
  reminderDays: number
  card: Card
  people: readonly Member[]
  isReadOnly: boolean
}

/** Right column of an open card. */
export function CardFields({ boardId, boardName, reminderDays, card, people, isReadOnly }: CardFieldsProps) {
  const { stages, moveCard } = useKanban(boardId)
  const { stage, details } = useCard(boardId, card.id)
  const created = details.activity.at(-1)
  const updated = details.activity[0]
  const [isMoving, setIsMoving] = useState(false)
  const { isUser } = useBoardPaths()

  return (
    <aside
      aria-label={text.fields}
      className="flex flex-col gap-[18px] px-4 py-[18px] max-tablet:border-t max-tablet:border-divider max-tablet:bg-row-hover tablet:relative tablet:w-[260px] tablet:flex-none tablet:overflow-y-auto tablet:pt-3 tablet:pr-8 tablet:pb-6 tablet:pl-1 desktop:w-[400px]"
    >
      <Section title={text.details}>
        <div className="divide-y divide-divider px-3">
      <Field label={text.board}>
        <div className="text-14 wrap-anywhere">{boardName}</div>
        {!isReadOnly && !isUser && (
          <button type="button" onClick={() => setIsMoving(true)} className={addButton}>
            {text.move.open}
          </button>
        )}
        {isMoving && <MoveCardDialog boardId={boardId} card={card} onClose={() => setIsMoving(false)} />}
      </Field>
      <Field label={text.stage}>
        {isReadOnly ? (
          <span className="text-14">{stage?.name}</span>
        ) : (
          <Select
            label={text.stage}
            value={card.stageId}
            options={stages.map(({ id, name }) => ({ value: id, label: name }))}
            onChange={(stageId) => {
              if (stageId !== card.stageId) moveCard(card.id, stageId, null)
            }}
          />
        )}
      </Field>
      <Assignees boardId={boardId} card={card} people={people} isReadOnly={isReadOnly} />
      <PriorityField boardId={boardId} card={card} isReadOnly={isReadOnly} />
      <DueDate boardId={boardId} card={card} isReadOnly={isReadOnly} />
      <Labels boardId={boardId} card={card} isReadOnly={isReadOnly} />
        </div>
      </Section>
      {!isReadOnly && (
        <Section title={text.reminders.title}>
          <div className="p-3">
            <CardReminder card={card} reminderDays={reminderDays} />
          </div>
        </Section>
      )}
      {!isReadOnly && !isUser && <DeleteCardButton boardId={boardId} cardId={card.id} />}
      <div className="mt-auto border-t border-border pt-3.5 text-12 leading-[1.6] text-muted">
        {created && text.created(created.who, formatDate(toDay(created.time)))}
        <br />
        {updated && text.updated(formatTime(updated.time))}
      </div>
    </aside>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-box border border-border bg-surface">
      <h3 className="border-b border-border px-3 py-2.5 text-12 font-bold tracking-[.06em] text-muted uppercase">{title}</h3>
      {children}
    </section>
  )
}

/** A row of the Details box. The tablet's column is too narrow for two sides, so the label sits on top there. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-2 py-2 tablet:flex-col tablet:gap-1 desktop:flex-row desktop:gap-2">
      <div className="flex min-h-10 w-[76px] flex-none items-center self-start text-13 font-semibold text-muted tablet:min-h-0 desktop:min-h-10">
        {label}
      </div>
      <div className="flex min-h-10 min-w-0 flex-1 flex-col items-stretch justify-center">{children}</div>
    </div>
  )
}

interface FieldProps {
  boardId: string
  card: Card
  isReadOnly: boolean
}

function Assignees({ boardId, card, people, isReadOnly }: FieldProps & { people: readonly Member[] }) {
  const { toggleAssignee } = useCard(boardId, card.id)
  const { members } = usePeople()
  const { getAway } = useAway()
  const [isPicking, setIsPicking] = useState(false)
  /** Someone on leave who was picked. */
  const [asked, setAsked] = useState<Member>()
  const askedAway = asked && getAway(asked)
  const assigned = members.filter((member) => card.assigneeIds.includes(member.id))
  const others = people.filter((person) => !card.assigneeIds.includes(person.id))

  return (
    <Field label={text.assignees}>
      {assigned.map((person) => (
        <div key={person.id} className="flex items-center gap-2 py-1 text-14">
          <PersonAvatar name={person.name} color={person.color} photo={person.photo} className="size-7 text-[10px] font-bold" />
          <span className="min-w-0 wrap-anywhere">{person.name}</span>
          <Away person={person} />
          {!isReadOnly && (
            <button
              type="button"
              aria-label={text.removeAssignee(person.name)}
              onClick={() => toggleAssignee(person.id)}
              className={removeButton}
            >
              <CloseIcon size={14} />
            </button>
          )}
        </div>
      ))}
      {assigned.length === 0 && <p className="text-14 text-muted">{text.noAssignees}</p>}
      {!isReadOnly && (
        <button
          type="button"
          aria-expanded={isPicking}
          onClick={() => {
            setIsPicking(!isPicking)
            setAsked(undefined)
          }}
          className={addButton}
        >
          {text.addAssignee}
        </button>
      )}
      {isPicking && (
        <div className={`${pickList} max-h-60 overflow-y-auto`}>
          {others.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => {
                if (getAway(person)) setAsked(person)
                else toggleAssignee(person.id)
                setIsPicking(false)
              }}
              className="flex w-full items-center gap-2 rounded-[6px] px-2 py-[7px] text-left text-14 font-medium hover:bg-page-tint pointer-coarse:min-h-11"
            >
              <PersonAvatar name={person.name} color={person.color} photo={person.photo} className="size-[26px] text-[10px] font-bold" />
              <span className="min-w-0 wrap-anywhere">{person.name}</span>
              <Away person={person} />
            </button>
          ))}
          {others.length === 0 && <p className="px-2 py-1.5 text-13 text-muted">{text.noPeople}</p>}
        </div>
      )}
      {asked && askedAway && (
        <div
          role="alert"
          className="mt-1.5 rounded-box border border-notice-border bg-notice px-3 py-2.5 text-13 leading-normal text-notice-text"
        >
          <b>{askedAway.notice}</b>
          <br />
          {text.onLeave.ask}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="xs"
              className="pointer-coarse:h-10"
              onClick={() => {
                setAsked(undefined)
                setIsPicking(true)
              }}
            >
              {text.onLeave.other}
            </Button>
            <Button
              size="xs"
              className="pointer-coarse:h-10"
              onClick={() => {
                toggleAssignee(asked.id)
                setAsked(undefined)
              }}
            >
              {text.onLeave.assign}
            </Button>
          </div>
        </div>
      )}
    </Field>
  )
}

function Away({ person }: { person: Member }) {
  const away = useAway().getAway(person)
  return (
    away && (
      <span className="ml-auto flex-none [&+button]:ml-0">
        <AwayTag tooltip={away.notice}>{leave.awayUntil(away.until)}</AwayTag>
      </span>
    )
  )
}

function PriorityField({ boardId, card, isReadOnly }: FieldProps) {
  const { update } = useCard(boardId, card.id)
  const name = useId()

  if (isReadOnly) {
    const current = priorities.find(({ value }) => value === card.priority)
    return (
      <Field label={text.priority}>
        <span className={`${pill} ${current?.color}`}>{card.priority}</span>
      </Field>
    )
  }

  return (
    <Field label={text.priority}>
      <div
        role="radiogroup"
        aria-label={text.priority}
        className="grid max-w-[300px] grid-cols-3 gap-1 rounded-full bg-page-tint p-1"
      >
        {priorities.map(({ value, color }) => (
          <label
            key={value}
            className={`relative flex h-8 cursor-pointer items-center justify-center rounded-full text-13 font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-primary max-tablet:h-10 pointer-coarse:h-10 ${
              value === card.priority
                ? `${color} shadow-[0_1px_3px_var(--color-tab-shadow)]`
                : 'text-body hover:text-text'
            }`}
          >
            <input
              type="radio"
              name={name}
              checked={value === card.priority}
              onChange={() => update({ priority: value }, text.actions.priority(card.priority), value)}
              className="sr-only"
            />
            {value}
          </label>
        ))}
      </div>
    </Field>
  )
}

function DueDate({ boardId, card, isReadOnly }: FieldProps) {
  const { update, stage } = useCard(boardId, card.id)
  const showMessage = useShowMessage()
  /** What is in the date box. undefined: it is closed. */
  const [draft, setDraft] = useState<string>()
  const draftRef = useRef<string>(undefined)
  const { due } = card
  const days = due ? daysBetween(todayIso(), due) : 0
  const label = due
    ? `${new Date(due).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}, ${formatDate(due)}`
    : text.noDue

  function status() {
    if (days < 0) return text.overdue(-days)
    return days === 0 ? text.dueToday : text.dueIn(days)
  }

  function save(next: string | null) {
    if (next) update({ due: next }, text.actions.due, formatDate(next))
    else update({ due: null }, text.actions.dueRemoved)
  }

  function edit(value: string | undefined) {
    draftRef.current = value
    setDraft(value)
  }

  // Saved once, when the box is left or Enter is pressed: a change arrives with every key typed.
  function finish() {
    const next = draftRef.current
    edit(undefined)
    // Empty: the date is not complete. Removing it has its own button.
    if (!next || next === due) return
    if (isDueDate(next)) save(next)
    else showMessage(common.dueInvalid)
  }

  return (
    <Field label={text.due}>
      {draft !== undefined && !isReadOnly ? (
        <div className="flex flex-col items-start">
          <input
            type="date"
            autoFocus
            aria-label={text.due}
            min={MIN_DUE}
            max="9999-12-31"
            value={draft}
            onChange={(event) => edit(event.target.value)}
            onBlur={finish}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== 'Escape') return
              // Escape leaves the date as it was, without closing the card.
              event.preventDefault()
              if (event.key === 'Enter') finish()
              else edit(undefined)
            }}
            className="h-10 w-full rounded-control border border-input-border bg-surface px-2.5 text-14 text-text pointer-coarse:text-16"
          />
          {due && (
            <button
              type="button"
              // Before the input loses the focus and closes.
              onPointerDown={() => {
                edit(undefined)
                save(null)
              }}
              className={addButton}
            >
              {text.removeDue}
            </button>
          )}
        </div>
      ) : (
        <>
          {isReadOnly ? (
            <span className="text-14">{label}</span>
          ) : (
            <button
              type="button"
              onClick={() => edit(due ?? '')}
              className="-mx-1.5 rounded-[6px] px-1.5 text-left text-14 hover:bg-page-tint max-tablet:min-h-10 pointer-coarse:min-h-10"
            >
              {label}
            </button>
          )}
          {due && !stage?.isDone && (
            <div className={`mt-1 text-12 ${days < 0 ? 'font-semibold text-danger' : 'text-pill-pending-text'}`}>
              {status()}
            </div>
          )}
        </>
      )}
    </Field>
  )
}

function Labels({ boardId, card, isReadOnly }: FieldProps) {
  const { labelColors } = useKanban(boardId)
  const { update } = useCard(boardId, card.id)
  const [isPicking, setIsPicking] = useState(false)
  const others = Object.keys(labelColors).filter((label) => !card.labels.includes(label))

  const colors = (label: string) => {
    const color = labelColors[label] ?? 4
    return { background: `var(--color-client-${color})`, color: `var(--color-client-${color}-text)` }
  }

  return (
    <Field label={text.labels}>
      <div className="flex flex-wrap gap-1.5">
        {card.labels.map((label) => (
          <span key={label} className={pill} style={colors(label)}>
            {label}
            {!isReadOnly && (
              <button
                type="button"
                aria-label={text.removeLabel(label)}
                onClick={() =>
                  update({ labels: card.labels.filter((item) => item !== label) }, text.actions.labelRemoved, label)
                }
                className="-mr-1 grid size-4 place-items-center max-tablet:size-8 pointer-coarse:size-8"
              >
                <CloseIcon size={11} />
              </button>
            )}
          </span>
        ))}
      </div>
      {!isReadOnly && others.length > 0 && (
        <button
          type="button"
          aria-expanded={isPicking}
          onClick={() => setIsPicking(!isPicking)}
          className={addButton}
        >
          {text.addLabel}
        </button>
      )}
      {isPicking && others.length > 0 && (
        <div className={`${pickList} flex flex-wrap gap-1.5 p-2`}>
          {others.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                update({ labels: [...card.labels, label] }, text.actions.labelAdded, label)
                setIsPicking(false)
              }}
              className={`${pill} pointer-coarse:min-h-9`}
              style={colors(label)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </Field>
  )
}
