import { useBoardPaths } from '../hooks/useBoardPaths'
import { Fragment, useId, useRef, useState, type DragEvent, type CSSProperties, type ReactNode } from 'react'
import { useKanban, type Card, type Stage } from '../hooks/useKanban'
import { formatMinutes } from '../hours'
import { boardPage } from '../text/boardPage'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { InlineAddCard } from './InlineAddCard'
import type { Member } from '../hooks/usePeople'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  AttachIcon,
  CheckIcon,
  CollapseIcon,
  ExpandIcon,
  MoreIcon,
  TrashIcon,
} from './icons'
import { PopupMenu, PopupMenuItem } from './PopupMenu'

const text = boardPage.stage
const headerButton =
  'size-7 rounded-[7px] border border-transparent text-body hover:bg-border hover:text-text pointer-coarse:size-9'

interface KanbanStageProps {
  boardId: string
  stage: Stage
  /** Cards that match the filters. */
  cards: readonly Card[]
  isReadOnly: boolean
  /** Everyone with access to the board. */
  boardPeople: readonly Member[]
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
  /** Files dropped on the stage, or chosen from its menu: each becomes a card. */
  onDropFiles: (files: File[]) => void
  onMessage: (message: string) => void
  renderCard: (card: Card) => ReactNode
}

export function KanbanStage({
  boardId,
  stage,
  cards,
  isReadOnly,
  boardPeople,
  isCollapsed,
  onToggleCollapse,
  isGlass,
  isFullScreen,
  dropBeforeId,
  draggedId,
  onDragOver,
  onDragLeave,
  onDrop,
  onDropFiles,
  onMessage,
  renderCard,
}: KanbanStageProps) {
  const { isUser } = useBoardPaths()
  const [isFileOver, setIsFileOver] = useState(false)
  const minutes = cards.reduce((sum, card) => sum + card.minutes, 0)
  const fileInput = useRef<HTMLInputElement>(null)
  const isHot = dropBeforeId !== undefined || isFileOver
  /** Files from outside the page, not a card being moved. */
  const isFileDrag = (event: DragEvent) => !isReadOnly && !draggedId && event.dataTransfer.types.includes('Files')
  const { stages } = useKanban(boardId)
  // A stage keeps its own colour (1 to 6); the Done stage is always green.
  const openStages = stages.filter((item) => !item.isDone)
  const tone = stage.isDone ? 'done' : (stage.tone ?? (openStages.findIndex((item) => item.id === stage.id) % 6) + 1)
  // The cards inside read these too.
  const toneColors = {
    '--column': `var(--color-column-${tone})`,
    '--column-card': `var(--color-column-${tone}-card)`,
    '--column-line': `var(--color-column-${tone}-line)`,
    '--column-accent': `var(--color-column-${tone}-accent)`,
  } as CSSProperties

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
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (!isFileDrag(event)) return handleDragOver(event)
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
      setIsFileOver(true)
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      const isInside = event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)
      if (isInside) return
      setIsFileOver(false)
      onDragLeave()
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault()
      if (!isFileDrag(event)) return onDrop()
      setIsFileOver(false)
      onDropFiles([...event.dataTransfer.files])
    },
  }

  function columnColor() {
    const fill = isGlass ? 'bg-(--column)/80 tablet:backdrop-blur-md' : 'bg-(--column)'
    if (isHot) return `border-primary ${fill}`
    return `${isGlass ? 'border-stage-glass-border' : 'border-transparent'} ${fill}`
  }
  const column = `relative flex flex-none snap-start flex-col rounded-icon border-2 border-t-[5px] border-t-(--column-accent) ${
    isFullScreen ? 'min-h-0' : 'min-h-[420px] tablet:min-h-[320px]'
  } ${columnColor()}`
  const count = <span className="rounded-full bg-surface px-2 py-px text-12 font-semibold text-body">{cards.length}</span>

  if (isCollapsed) {
    return (
      <section
        data-stage-id={stage.id}
        aria-label={text.collapsed(stage.name, cards.length)}
        className={`${column} w-[54px]`}
        style={toneColors}
        {...dropHandlers}
      >
        {/* The whole column opens it again, not only the icon. */}
        <button
          type="button"
          aria-label={text.expand(stage.name)}
          data-tooltip={text.expand(stage.name)}
          onClick={onToggleCollapse}
          className="group flex w-full flex-1 cursor-pointer flex-col items-center gap-3 rounded-[inherit] py-2.5"
        >
          <span className="grid size-7 flex-none place-items-center rounded-[7px] text-body group-hover:bg-border group-hover:text-text pointer-coarse:size-9">
            <ExpandIcon size={16} />
          </span>
          <span className="text-14 font-bold whitespace-nowrap [writing-mode:vertical-rl]">
            {stage.name} <span className="font-medium text-muted">· {text.collapsedCue}</span>
          </span>
          {count}
        </button>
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
      className={`${column} w-[86vw] gap-2.5 p-3 tablet:w-auto tablet:max-w-[290px] tablet:min-w-[220px] tablet:flex-[1_1_0]`}
      style={toneColors}
      {...dropHandlers}
    >
      <div className="flex items-center gap-1 px-0.5 pt-0.5 pb-1 text-14 font-bold">
        {/* In a narrow column the count and hours go to a second line, so the name is not broken mid-word. */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
          {stage.isDone && (
            <span role="img" aria-label={text.doneStage} className="text-active">
              <CheckIcon size={16} />
            </span>
          )}
          <h2 className="min-w-0 leading-tight wrap-break-word">{stage.name}</h2>
          {count}
          {minutes > 0 && (
            <span data-tooltip={boardPage.spent(formatMinutes(minutes))} className="text-12 font-medium whitespace-nowrap text-muted">
              {formatMinutes(minutes)}
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label={text.collapse(stage.name)}
          data-tooltip={text.collapse(stage.name)}
          onClick={onToggleCollapse}
          className={`grid flex-none place-items-center ${headerButton}`}
        >
          <CollapseIcon size={16} />
        </button>
        {!isReadOnly && !isUser && (
          <>
            <StageMenu boardId={boardId} stage={stage} onMessage={onMessage} onPickFile={() => fileInput.current?.click()} />
            <input
              ref={fileInput}
              type="file"
              multiple
              hidden
              onChange={(event) => {
                onDropFiles([...(event.target.files ?? [])])
                event.target.value = '' // the same file can be chosen again
              }}
            />
          </>
        )}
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
        {isFileOver && (
          <div className="grid h-[104px] flex-none place-items-center rounded-box border-2 border-dashed border-primary bg-drop-slot px-2 text-center text-12 font-semibold text-link-strong">
            {text.dropFile}
          </div>
        )}
      </div>
      {!isReadOnly && <InlineAddCard boardId={boardId} stageId={stage.id} people={boardPeople} />}
    </section>
  )
}

interface StagePartProps {
  boardId: string
  stage: Stage
  onMessage: (message: string) => void
}

function StageMenu({ boardId, stage, onMessage, onPickFile }: StagePartProps & { onPickFile: () => void }) {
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
              <PopupMenuItem icon={<AttachIcon size={18} />} onClick={run(onPickFile)}>
                {text.fromFile}
              </PopupMenuItem>
              <hr className="my-1.5 border-card-border" />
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
  // The nearest stage on the left is chosen first, but not Done: cards moved there count as finished.
  const others = [...stages.slice(0, index).reverse(), ...stages.slice(index + 1)]
  const [targetId, setTargetId] = useState((others.find((item) => !item.isDone) ?? others[0])?.id ?? '')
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
