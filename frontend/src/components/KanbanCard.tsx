import { useBoardPaths } from '../hooks/useBoardPaths'
import { useId, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { todayIso } from '../dates'
import { formatDate } from '../formatDate'
import { useAway } from '../hooks/useAway'
import { useCard, useCommentCount, useDescriptionText } from '../hooks/useCard'
import { useKanban, type Card, type Priority, type Stage } from '../hooks/useKanban'
import { usePeople, type Member } from '../hooks/usePeople'
import { formatMinutes } from '../hours'
import { boardPage as text } from '../text/boardPage'
import { cardPage } from '../text/cardPage'
import { family as familyText } from '../text/family'
import { help as helpText } from '../text/help'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { AssigneePicker } from './AssigneePicker'
import { ArrowRightIcon, CalendarIcon, ClockIcon, CommentIcon, PersonIcon } from './icons'
import { PersonAvatar } from './PersonAvatar'

const priorityColors: Record<Priority, string> = {
  High: 'bg-pill-failed text-pill-failed-text',
  Medium: 'bg-pill-pending text-pill-pending-text',
  Low: 'bg-pill-inactive text-pill-inactive-text',
}

/** When a card was last moved with its arrow. The cards then shift under the pointer. */
let movedAt = 0

interface KanbanCardProps {
  boardId: string
  card: Card
  stage: Stage
  /** Everyone with access to the board. */
  boardPeople: readonly Member[]
  isReadOnly: boolean
  isDragged: boolean
  /** Plays the landing animation. */
  hasLanded: boolean
  onDragStart: () => void
  onDragEnd: () => void
  onMove: (stage: Stage) => void
}

export function KanbanCard({
  boardId,
  card,
  stage,
  boardPeople,
  isReadOnly,
  isDragged,
  hasLanded,
  onDragStart,
  onDragEnd,
  onMove,
}: KanbanCardProps) {
  const boardPaths = useBoardPaths()
  const navigate = useNavigate()
  const { toggleAssignee, update } = useCard(boardId, card.id)
  const { labelColors, cards, stages } = useKanban(boardId)
  const children = cards.filter((item) => item.parentId === card.id)
  const childrenDone = children.filter((child) => stages.some((item) => item.id === child.stageId && item.isDone)).length
  const { members } = usePeople()
  const { getAway } = useAway()
  const commentCount = useCommentCount(card.id)
  const description = useDescriptionText(card.id)
  const isLate = card.due !== null && card.due < todayIso() && !stage.isDone
  const people = members.filter((member) => card.assigneeIds.includes(member.id))

  function dueColor() {
    if (isLate) return 'font-semibold text-danger'
    return stage.isDone ? 'text-success' : 'text-body'
  }

  const avatars = people.map((person) => (
    <PersonAvatar
      key={person.id}
      name={person.name}
      color={person.color}
      photo={person.photo}
      away={getAway(person)?.tooltip}
      className="-ml-1.5 size-6 border-2 border-surface text-[9px] font-bold"
    />
  ))

  return (
    <article
      data-card-id={card.id}
      draggable={!isReadOnly}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move'
        // Firefox does not start dragging without data.
        event.dataTransfer.setData('text/plain', card.id)
        onDragStart()
      }}
      onDragEnd={onDragEnd}
      // The whole card opens it. The title stays the link, for the keyboard and "open in new tab".
      onClick={(event) => {
        // The title and the move button (with its popup) do their own thing.
        if ((event.target as Element).closest('a, button, dialog, [role="dialog"]')) return
        // The second click of a double click on the arrow must not open the card that moved up.
        if (Date.now() - movedAt < 500) return
        navigate(boardPaths.card(boardId, card.id))
      }}
      className={`flex flex-col gap-2.5 rounded-box border p-3 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-focus transition-[translate,scale,box-shadow,border-color,opacity] duration-[180ms] motion-reduce:transition-none ${
        isDragged
          ? 'scale-[.97] border-dashed border-card-hover bg-inset opacity-50'
          : 'border-(--column-line,var(--color-border)) border-l-4 border-l-(--column-accent,var(--color-border)) bg-(--column-card,var(--color-surface)) shadow-[0_1px_2px_var(--color-tab-shadow)] hover:border-card-hover hover:shadow-[0_8px_18px_var(--color-menu-shadow)] motion-safe:hover:-translate-y-0.5'
      } ${isReadOnly ? '' : 'cursor-grab active:cursor-grabbing'} ${hasLanded ? 'motion-safe:animate-card-land' : ''}`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <span className="font-[family-name:ui-monospace,Menlo,monospace] text-11 text-muted">{card.id}</span>
        <span className={`rounded-[6px] px-[7px] py-0.5 text-11 font-bold ${priorityColors[card.priority]}`}>
          {card.priority}
        </span>
      </div>
      <Link
        to={boardPaths.card(boardId, card.id)}
        aria-label={`${card.id} ${card.title}`}
        // Dragging the title must drag the card, not the link.
        draggable={false}
        // At least 24 px to press, without moving what is around it.
        className={`-my-0.5 line-clamp-3 min-h-6 text-14 leading-[1.4] font-semibold wrap-anywhere hover:text-link-hover ${
          stage.isDone ? 'text-muted line-through' : ''
        }`}
      >
        {card.title}
      </Link>
      {description && <p className="line-clamp-2 text-12 leading-normal wrap-anywhere text-muted">{description}</p>}
      {card.helpNote && <span className="self-start rounded-[6px] bg-danger-soft px-[7px] py-0.5 text-11 font-bold text-danger">{helpText.chip}</span>}
      {children.length > 0 && <span className="self-start text-11 font-bold text-muted">{familyText.chip(childrenDone, children.length)}</span>}
      {card.parentId && <span className="self-start text-11 text-muted">{familyText.partOf} {card.parentId}</span>}
      {card.labels.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {card.labels.map((label) => {
            const color = labelColors[label] ?? 4
            return (
              <span
                key={label}
                className="rounded-full px-2 py-0.5 text-11 font-semibold"
                style={{ background: `var(--color-client-${color})`, color: `var(--color-client-${color}-text)` }}
              >
                {label}
              </span>
            )
          })}
        </div>
      )}
      {/* Wraps only in a narrow column, so the people and the arrow never stick out of the card. */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-12">
        <span className={`inline-flex items-center gap-1 whitespace-nowrap ${dueColor()}`}>
          <CalendarIcon size={13} />
          {card.due ? formatDate(card.due).replace(/ \d{4}$/, '') : text.noDate}
        </span>
        <span data-tooltip={text.comments(commentCount)} className="inline-flex items-center gap-1 text-muted">
          <CommentIcon size={13} />
          {commentCount}
        </span>
        {card.minutes > 0 && (
          <span data-tooltip={text.spent(formatMinutes(card.minutes))} className="inline-flex items-center gap-1 whitespace-nowrap text-muted">
            <ClockIcon size={13} />
            {formatMinutes(card.minutes)}
          </span>
        )}
        <span className="ml-auto flex items-center gap-2.5">
          {isReadOnly ? (
            <span className="flex pl-1.5">{avatars}</span>
          ) : (
            <AssigneePicker
              label={cardPage.picker.open(card.id)}
              assigneeIds={card.assigneeIds}
              onToggle={toggleAssignee}
              onClear={() => update({ assigneeIds: [] }, cardPage.actions.unassigned)}
              people={boardPeople}
            >
              {people.length > 0 ? (
                <span className="flex pl-1.5">{avatars}</span>
              ) : (
                <span className="grid size-6 place-items-center rounded-full border border-dashed border-input-border text-muted">
                  <PersonIcon size={13} />
                </span>
              )}
            </AssigneePicker>
          )}
          {!isReadOnly && <MoveButton boardId={boardId} card={card} stage={stage} onMove={onMove} />}
        </span>
      </div>
    </article>
  )
}

interface MoveButtonProps {
  boardId: string
  card: Card
  stage: Stage
  onMove: (stage: Stage) => void
}

/** A mouse click moves the card to the next stage. With touch or the keyboard, any stage can be chosen. */
function MoveButton({ boardId, card, stage, onMove }: MoveButtonProps) {
  const { stages } = useKanban(boardId)
  const [isChoosing, setIsChoosing] = useState(false)
  const titleId = useId()
  const next = stages[stages.findIndex((item) => item.id === stage.id) + 1]

  return (
    <>
      <button
        type="button"
        aria-label={next ? text.moveLabel(card.id, next.name) : text.move(card.id)}
        // A click goes to the next stage; say which.
        data-tooltip={next ? text.moveNext(card.id, next.name) : text.move(card.id)}
        onClick={(event) => {
          const isMouse = event.detail > 0 && window.matchMedia('(pointer: fine)').matches
          if (isMouse && next) {
            movedAt = Date.now()
            onMove(next)
          }
          else setIsChoosing(true)
        }}
        className="grid size-[26px] flex-none place-items-center rounded-[6px] border border-transparent text-muted hover:border-border hover:text-text pointer-coarse:-my-2 pointer-coarse:-mr-2 pointer-coarse:size-10"
      >
        <ArrowRightIcon size={15} />
      </button>
      {isChoosing && (
        <Dialog size="sm" labelledBy={titleId} onClose={() => setIsChoosing(false)}>
          <div className="flex flex-col gap-2.5 px-[18px] py-5">
            <h2 id={titleId} className="mb-1 text-18 font-bold">
              {text.moveTitle(card.id)}
            </h2>
            {stages
              .filter((item) => item.id !== stage.id)
              .map((item) => (
                <Button
                  key={item.id}
                  variant="secondary"
                  size="form"
                  onClick={() => {
                    setIsChoosing(false)
                    onMove(item)
                  }}
                >
                  {item.name}
                </Button>
              ))}
            <button
              type="button"
              onClick={() => setIsChoosing(false)}
              className="h-11 text-14 font-semibold text-body hover:text-text"
            >
              {text.cancel}
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
