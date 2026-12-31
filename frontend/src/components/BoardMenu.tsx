import { useState } from 'react'
import { Link } from 'react-router'
import { useBoards, type Board, type BoardBackground } from '../hooks/useBoards'
import { useTenant } from '../hooks/useTenant'
import { useShowWelcomeGuide } from '../hooks/useWelcome'
import { paths } from '../paths'
import { deletedCards } from '../text/deletedCards'
import { reminderRule } from '../text/reminderRule'
import { boardMenu as text } from '../text/workspaceLayout'
import { ArchiveBoardItem } from './ArchiveBoardItem'
import { BoardTile } from './BoardTile'
import {
  BellIcon,
  ChartIcon,
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  InfoIcon,
  PaintIcon,
  PersonIcon,
  StarIcon,
  TrashIcon,
} from './icons'

const item =
  'flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left text-14 font-medium pointer-coarse:min-h-11'
const line = 'my-1.5 h-px bg-border'

interface BoardMenuProps {
  board: Board
  /** Opens the background colours on the left instead of the right. */
  isAtRightEdge?: boolean
  /** Called when a link in the menu is opened. */
  onNavigate: () => void
  onClose: () => void
  onAskDelete: () => void
  onEditRule: () => void
  /** Shows a short message. */
  onMessage: (message: string) => void
}

/** Actions of one board. The caller gives it its box and position. */
export function BoardMenu({
  board,
  isAtRightEdge = false,
  onNavigate,
  onClose,
  onAskDelete,
  onEditRule,
  onMessage,
}: BoardMenuProps) {
  const showGuide = useShowWelcomeGuide()
  const { tenantId } = useTenant()
  const { updateBoard } = useBoards()
  const [isPickingBackground, setIsPickingBackground] = useState(false)

  function toggleStar() {
    updateBoard(board.id, { isStarred: !board.isStarred })
    onMessage(board.isStarred ? text.messages.unstarred(board.name) : text.messages.starred(board.name))
    onClose()
  }

  function archive() {
    updateBoard(board.id, { status: 'archived' })
    onMessage(text.messages.archived(board.name))
    onClose()
  }

  return (
    <>
      <button type="button" className={`${item} hover:bg-page-tint`} onClick={toggleStar}>
        <span className="text-star">
          <StarIcon size={18} isFilled={board.isStarred} />
        </span>
        {board.isStarred ? text.unstar : text.star}
      </button>
      <div className={line} />
      <Link to={paths.boardAccess(tenantId, board.id)} className={`${item} hover:bg-page-tint`} onClick={onNavigate}>
        <PersonIcon size={18} />
        {text.addPeople}
      </Link>
      <button
        type="button"
        className={`${item} hover:bg-page-tint`}
        onClick={() => {
          onNavigate()
          showGuide()
        }}
      >
        <InfoIcon size={18} />
        {text.guide}
      </button>
      <Link to={paths.boardAnalytics(tenantId, board.id)} className={`${item} hover:bg-page-tint`} onClick={onNavigate}>
        <ChartIcon size={18} />
        {text.analytics}
      </Link>
      <Link to={`${paths.workspaceBoard(tenantId, board.id)}?deletedCards`} className={`${item} hover:bg-page-tint`} onClick={onNavigate}>
        <TrashIcon size={18} />
        {deletedCards.menu}
      </Link>
      {board.status === 'active' && (
        <button type="button" className={`${item} hover:bg-page-tint`} onClick={onEditRule}>
          <BellIcon size={18} />
          {reminderRule.title}
          <span className="ml-auto text-12 text-muted">{reminderRule.option(board.reminderDays)}</span>
        </button>
      )}
      <button
        type="button"
        aria-expanded={isPickingBackground}
        onClick={() => setIsPickingBackground(!isPickingBackground)}
        className={`${item} ${
          isPickingBackground
            ? 'bg-primary-soft text-link-strong shadow-[inset_3px_0_0_var(--color-primary)]'
            : 'hover:bg-page-tint'
        }`}
      >
        <PaintIcon size={18} />
        {text.setBackground}
        <span className="ml-auto">
          <ChevronRightIcon size={16} />
        </span>
      </button>
      {isPickingBackground && (
        <BackgroundPicker
          board={board}
          isAtRightEdge={isAtRightEdge}
          onMessage={onMessage}
          onClose={() => setIsPickingBackground(false)}
        />
      )}
      <div className={line} />
      {board.status === 'active' && (
        <ArchiveBoardItem className={`${item} hover:bg-page-tint`} onArchive={archive} />
      )}
      <button type="button" className={`${item} text-danger hover:bg-danger-soft`} onClick={onAskDelete}>
        <TrashIcon size={18} />
        {text.delete}
      </button>
      <div className="-mx-1.5 mt-1.5 -mb-1.5 flex items-center gap-2.5 rounded-b-panel border-t border-border bg-inset px-3.5 py-3 text-13">
        <BoardTile board={board} />
        <span>
          <b className="block">{text.kind}</b>
          <span className="text-muted">{text.counts(board.stages, board.cards)}</span>
        </span>
      </div>
    </>
  )
}

interface BackgroundPickerProps {
  board: Board
  isAtRightEdge: boolean
  onMessage: (message: string) => void
  onClose: () => void
}

/** Beside the menu on computers, inside it on smaller screens. */
function BackgroundPicker({ board, isAtRightEdge, onMessage, onClose }: BackgroundPickerProps) {
  const { backgrounds, updateBoard } = useBoards()
  const words = text.background

  function pick(background: BoardBackground | null) {
    updateBoard(board.id, { background })
    onMessage(background ? text.messages.backgroundSet(board.name) : text.messages.backgroundRemoved(board.name))
  }

  return (
    <div
      role="group"
      aria-label={words.title}
      className={`my-1.5 rounded-panel border border-border bg-surface px-3 pt-3 desktop:absolute desktop:top-[46px] desktop:my-0 desktop:w-[372px] desktop:px-[18px] desktop:pt-4 desktop:shadow-[0_16px_40px_var(--color-menu-shadow)] ${
        isAtRightEdge ? 'desktop:right-[calc(100%+10px)]' : 'desktop:left-[calc(100%+10px)]'
      }`}
    >
      <div className="mb-3 flex items-center justify-between text-16 font-bold">
        {words.title}
        <button
          type="button"
          aria-label={words.close}
          onClick={onClose}
          className="grid size-[30px] place-items-center rounded-[6px] text-body hover:bg-page-tint hover:text-text"
        >
          <CloseIcon size={18} />
        </button>
      </div>
      {(['solid', 'gradient'] as const).map((kind) => (
        <div key={kind}>
          <div className="mt-1 mb-2 text-13 font-semibold text-label">{words[kind]}</div>
          <div className="mb-3.5 grid grid-cols-6 gap-2 desktop:gap-2.5">
            {backgrounds[kind].map((id) => (
              <button
                key={id}
                type="button"
                aria-label={words.names[id]}
                data-tooltip={words.names[id]}
                aria-pressed={board.background === id}
                onClick={() => pick(id)}
                className={`grid h-[42px] place-items-center rounded-control border border-swatch-border ${
                  board.background === id ? 'ring-2 ring-primary' : 'hover:ring-2 hover:ring-card-hover'
                }`}
                style={{ background: `var(--color-board-bg-${id})` }}
              >
                {board.background === id && <CheckIcon size={16} />}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="-mx-3 border-t border-border p-1.5 desktop:-mx-[18px]">
        <button
          type="button"
          disabled={!board.background}
          onClick={() => pick(null)}
          className="h-10 w-full rounded-control text-14 font-medium enabled:hover:bg-page-tint disabled:text-inactive"
        >
          {words.remove}
        </button>
      </div>
    </div>
  )
}
