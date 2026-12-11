import { Fragment, useId, useState, type DragEvent, type ReactNode, type SubmitEvent } from 'react'
import { useKanban, type Card, type Stage } from '../hooks/useKanban'
import { usePeople } from '../hooks/usePeople'
import { boardPage } from '../text/boardPage'
import { AddCardsDialog } from './AddCardsDialog'
import { Button } from './Button'
import { Dialog } from './Dialog'
import {
  AddSeveralIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CollapseIcon,
  ExpandIcon,
  MoreIcon,
  PlusIcon,
  TrashIcon,
} from './icons'
import { PopupMenu, PopupMenuItem } from './PopupMenu'

const text = boardPage.stage
const headerButton =
  'size-7 rounded-[7px] border border-transparent text-body hover:bg-border hover:text-text pointer-coarse:size-9'

const addButton =
  'flex items-center gap-2 rounded-control p-2.5 text-left text-13 font-medium hover:bg-border hover:text-text'

interface KanbanStageProps {
  boardId: string
  stage: Stage
  /** Cards that match the filters. */
  cards: readonly Card[]
  isReadOnly: boolean
  isCollapsed: boolean
  onToggleCollapse: () => void
  /** Semi-transparent, so the board's background shows through. */
  isGlass: boolean
  /** The stage is as high as the screen and its cards scroll inside it. */
  isFullScreen: boolean
  /** The card above which a dragged card would be dropped, null for the end. undefined: nothing is over this stage. */
  dropBeforeId: string | null | undefined
  draggedId: string | undefined
  onDragOver: (beforeId: string | null) => void
  onDragLeave: () => void
  onDrop: () => void
  onMessage: (message: string) => void
  renderCard: (card: Card) => ReactNode
}

export function KanbanStage({
  boardId,
  stage,
  cards,
  isReadOnly,
  isCollapsed,
  onToggleCollapse,
  isGlass,
  isFullScreen,
  dropBeforeId,
  draggedId,
  onDragOver,
  onDragLeave,
  onDrop,
  onMessage,
  renderCard,
}: KanbanStageProps) {
  const isHot = dropBeforeId !== undefined

  function handleDragOver(event: DragEvent<HTMLElement>) {
    if (!draggedId) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const below = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-card-id]')].find((element) => {
      const { top, height } = element.getBoundingClientRect()
      return element.dataset.cardId !== draggedId && event.clientY < top + height / 2
    })
    onDragOver(below?.dataset.cardId ?? null)
  }

  const dropHandlers = {
    onDragOver: handleDragOver,
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      const isInside = event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)
      if (!isInside) onDragLeave()
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault()
      onDrop()
    },
  }

  function columnColor() {
    if (isHot) return isGlass ? 'border-primary bg-stage-glass-hot' : 'border-primary bg-stage-hot'
    return isGlass ? 'border-stage-glass-border bg-stage-glass tablet:backdrop-blur-md' : 'border-transparent bg-stage'
  }
  const column = `relative flex flex-none snap-start flex-col rounded-icon border-2 ${
    isFullScreen ? 'min-h-0' : 'min-h-[420px] tablet:min-h-[560px]'
  } ${columnColor()}`
  const count = <span className="rounded-full bg-surface px-2 py-px text-12 font-semibold text-body">{cards.length}</span>

  if (isCollapsed) {
    return (
      <section
        data-stage-id={stage.id}
        aria-label={text.collapsed(stage.name, cards.length)}
        className={`${column} w-[54px] items-center gap-3 py-2.5`}
        {...dropHandlers}
      >
        <button
          type="button"
          aria-label={text.expand(stage.name)}
          data-tooltip={text.expand(stage.name)}
          onClick={onToggleCollapse}
          className={`grid flex-none place-items-center ${headerButton}`}
        >
          <ExpandIcon size={16} />
        </button>
        <span className="text-14 font-bold whitespace-nowrap [writing-mode:vertical-rl]">{stage.name}</span>
        {count}
      </section>
    )
  }

  const slot = (
    <div className="grid h-[104px] flex-none place-items-center rounded-box border-2 border-dashed border-primary bg-drop-slot text-12 font-semibold text-link-strong motion-safe:animate-slot-in">
      {boardPage.dropHere}
    </div>
  )

  return (
    <section
      data-stage-id={stage.id}
      aria-label={text.label(stage.name)}
      className={`${column} w-[86vw] gap-2.5 p-3 tablet:w-[290px]`}
      {...dropHandlers}
    >
      <div className="flex items-center gap-2 px-1 pt-0.5 pb-1 text-14 font-bold">
        {stage.isDone && (
          <span role="img" aria-label={text.doneStage} className="text-active">
            <CheckIcon size={16} />
          </span>
        )}
        <h2 className="min-w-0 truncate">{stage.name}</h2>
        {count}
        <span className="flex-1" />
        <button
          type="button"
          aria-label={text.collapse(stage.name)}
          data-tooltip={text.collapse(stage.name)}
          onClick={onToggleCollapse}
          className={`grid flex-none place-items-center ${headerButton}`}
        >
          <CollapseIcon size={16} />
        </button>
        {!isReadOnly && <StageMenu boardId={boardId} stage={stage} onMessage={onMessage} />}
      </div>
      <div
        className={`flex flex-col gap-2.5 ${
          isFullScreen ? 'relative -mx-1.5 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 py-0.5 *:flex-none' : ''
        }`}
      >
        {cards.map((card) => (
          <Fragment key={card.id}>
            {dropBeforeId === card.id && slot}
            {renderCard(card)}
          </Fragment>
        ))}
        {dropBeforeId === null && slot}
        {!isReadOnly && <AddCard boardId={boardId} stage={stage} onMessage={onMessage} />}
      </div>
    </section>
  )
}

interface StagePartProps {
  boardId: string
  stage: Stage
  onMessage: (message: string) => void
}

function StageMenu({ boardId, stage, onMessage }: StagePartProps) {
  const { stages, moveStage } = useKanban(boardId)
  const [isDeleting, setIsDeleting] = useState(false)
  const index = stages.findIndex((item) => item.id === stage.id)
  const cannotDelete = stage.isDone ? text.isDone : stages.length === 1 ? text.isOnly : undefined

  function move(direction: -1 | 1) {
    moveStage(stage.id, direction)
    onMessage(direction < 0 ? text.movedLeft(stage.name) : text.movedRight(stage.name))
  }

  return (
    <>
      <PopupMenu
        label={text.actions(stage.name)}
        icon={<MoreIcon size={16} />}
        buttonClass={`${headerButton} aria-expanded:bg-surface`}
        popupClass="top-[46px] right-2.5 min-w-[230px] py-1.5 max-tablet:left-2.5"
      >
        {(close) => {
          const run = (action: () => void) => () => {
            close()
            action()
          }
          return (
            <>
              {index > 0 && (
                <PopupMenuItem icon={<ArrowLeftIcon size={18} />} onClick={run(() => move(-1))}>
                  {text.moveLeft}
                </PopupMenuItem>
              )}
              {index < stages.length - 1 && (
                <PopupMenuItem icon={<ArrowRightIcon size={18} />} onClick={run(() => move(1))}>
                  {text.moveRight}
                </PopupMenuItem>
              )}
              {stages.length > 1 && <hr className="my-1.5 border-card-border" />}
              <PopupMenuItem
                icon={<TrashIcon size={18} />}
                isDanger
                disabled={cannotDelete !== undefined}
                onClick={run(() => setIsDeleting(true))}
              >
                {text.delete}
              </PopupMenuItem>
              {cannotDelete && <p className="-mt-1.5 pr-4 pb-2 pl-11 text-12 text-muted">{cannotDelete}</p>}
            </>
          )
        }}
      </PopupMenu>
      {isDeleting && (
        <DeleteStageDialog
          boardId={boardId}
          stage={stage}
          onMessage={onMessage}
          onClose={() => setIsDeleting(false)}
        />
      )}
    </>
  )
}

function DeleteStageDialog({ boardId, stage, onMessage, onClose }: StagePartProps & { onClose: () => void }) {
  const { stages, cards, deleteStage } = useKanban(boardId)
  const titleId = useId()
  const index = stages.findIndex((item) => item.id === stage.id)
  // The stage on the left is chosen first.
  const [targetId, setTargetId] = useState(stages[index === 0 ? 1 : index - 1]?.id ?? '')
  const count = cards.filter((card) => card.stageId === stage.id).length
  const words = text.confirm

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <div className="p-[22px] font-normal">
        <h2 id={titleId} className="mb-2 text-18 font-bold wrap-anywhere">
          {words.title(stage.name)}
        </h2>
        <p className="text-14 leading-[1.55] text-body">{count > 0 ? words.hasCards(count) : words.empty}</p>
        {count > 0 && (
          <div role="group" aria-label={words.moveTo} className="mt-3.5">
            <div className="mb-2 text-13 font-semibold text-label">{words.moveTo}</div>
            <div className="flex flex-wrap gap-2">
              {stages
                .filter((item) => item.id !== stage.id)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={item.id === targetId}
                    onClick={() => setTargetId(item.id)}
                    className={`h-8 rounded-full border px-3 text-13 font-medium pointer-coarse:h-10 ${
                      item.id === targetId
                        ? 'border-nav-active bg-nav-active text-nav-heading'
                        : 'border-input-border bg-surface text-label'
                    }`}
                  >
                    {item.name}
                  </button>
                ))}
            </div>
          </div>
        )}
        <div className="mt-[18px] flex flex-col-reverse justify-end gap-2.5 tablet:flex-row">
          <Button variant="secondary" size="bar" onClick={onClose}>
            {boardPage.cancel}
          </Button>
          <Button
            variant="danger"
            size="bar"
            onClick={() => {
              onClose()
              deleteStage(stage.id, targetId)
              onMessage(text.deleted(stage.name))
            }}
          >
            {count > 0 ? words.submitMove : words.submit}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

function AddCard({ boardId, stage, onMessage }: StagePartProps) {
  const { addCard } = useKanban(boardId)
  const { me } = usePeople()
  const [isOpen, setIsOpen] = useState(false)
  const [isAddingSeveral, setIsAddingSeveral] = useState(false)
  const [title, setTitle] = useState('')

  function close() {
    setIsOpen(false)
    setTitle('')
  }

  function save() {
    if (!title.trim()) return
    const card = addCard({ title: title.trim(), stageId: stage.id, assigneeIds: me ? [me.id] : [] })
    onMessage(boardPage.added(card.id, stage.name))
    // Stays open for the next card.
    setTitle('')
  }

  if (!isOpen) {
    return (
      <div className="flex gap-0.5">
        <button type="button" data-add-card onClick={() => setIsOpen(true)} className={`flex-1 text-body ${addButton}`}>
          <PlusIcon size={16} />
          {boardPage.addCard}
        </button>
        <button
          type="button"
          data-tooltip={boardPage.addSeveralTooltip}
          onClick={() => setIsAddingSeveral(true)}
          className={`flex-none text-muted ${addButton}`}
        >
          <AddSeveralIcon size={16} />
          {boardPage.addSeveral}
        </button>
        {isAddingSeveral && (
          <AddCardsDialog
            boardId={boardId}
            stage={stage}
            onMessage={onMessage}
            onClose={() => setIsAddingSeveral(false)}
          />
        )}
      </div>
    )
  }

  return (
    <form
      className="flex flex-col gap-2 rounded-box border border-border bg-surface p-2.5"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        save()
      }}
    >
      <textarea
        autoFocus
        rows={2}
        maxLength={200}
        aria-label={boardPage.cardTitle}
        placeholder={boardPage.cardPlaceholder}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') close()
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
          event.preventDefault()
          save()
        }}
        className="w-full resize-none rounded-control border border-input-border bg-surface px-2.5 py-2 text-14 text-text placeholder:text-muted pointer-coarse:text-16"
      />
      <div className="flex gap-2">
        <Button type="submit" size="xs" disabled={!title.trim()}>
          {boardPage.add}
        </Button>
        <Button variant="secondary" size="xs" onClick={close}>
          {boardPage.cancel}
        </Button>
      </div>
    </form>
  )
}
