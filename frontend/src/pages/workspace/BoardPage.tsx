import { useBoardPaths } from '../../hooks/useBoardPaths'
import { UserNotFoundPage } from '../user/UserNotFoundPage'
import { useEffect, useRef, useState, type SubmitEvent, type DragEvent } from 'react'
import { Outlet, useParams } from 'react-router'
import { AddCardButton } from '../../components/AddCardButton'
import { DeletedCardsDialog } from '../../components/DeletedCardsDialog'
import { AddCardsDialog } from '../../components/AddCardsDialog'
import { Button } from '../../components/Button'
import { AddSeveralIcon, ExitFullScreenIcon, FullScreenIcon, KeyboardIcon, SearchIcon } from '../../components/icons'
import { KanbanCard } from '../../components/KanbanCard'
import { KanbanStage } from '../../components/KanbanStage'
import { useCardsFromFiles } from '../../hooks/useCardFiles'
import { Key } from '../../components/Key'
import { LeaveNotices } from '../../components/LeaveNotices'
import { todayIso } from '../../dates'
import { useBoards, type Board } from '../../hooks/useBoards'
import { useCollapsedStages } from '../../hooks/useCollapsedStages'
import { useKanban, type Card, type Stage } from '../../hooks/useKanban'
import { usePeople } from '../../hooks/usePeople'
import { useShortcuts } from '../../hooks/useShortcuts'
import { useBoardKeys } from '../../hooks/useBoardKeys'
import { useCardTexts } from '../../hooks/useCard'
import { useIsWorkspaceLoaded } from '../../hooks/useIsWorkspaceLoaded'
import { useTenant } from '../../hooks/useTenant'
import { useWorkspaceLayout } from '../../hooks/useWorkspaceLayout'
import { boardPage as text } from '../../text/boardPage'
import { shortcuts } from '../../text/shortcuts'
import { WorkspaceNotFoundPage } from './WorkspaceNotFoundPage'
import { tabTitle } from '../../text/common'

const MAX_STAGES = 15
const chip = 'inline-flex h-8 flex-none items-center rounded-full border px-3 text-13 font-medium pointer-coarse:h-9'

const toolButton =
  'size-9 flex-none place-items-center rounded-control border border-input-border bg-surface text-label hover:bg-inset hover:text-text aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-link-strong pointer-coarse:size-10'

type Filter = keyof typeof text.filters

export function BoardPage() {
  const { boardId } = useParams()
  const { boards, archived } = useBoards()
  const board = [...boards, ...archived].find((item) => item.id === boardId)
  const isLoaded = useIsWorkspaceLoaded()
  const { isUser } = useBoardPaths()

  // Before the stages arrive, the board would show the three that every new board starts with.
  if (!isLoaded) return null
  if (!board) return isUser ? <UserNotFoundPage /> : <WorkspaceNotFoundPage what="board" />
  return <BoardView key={board.id} board={board} />
}

interface AddSeveralButtonProps {
  boardId: string
  /** The stage chosen at first; the popup lets another one be picked. */
  stage: Stage
  onMessage: (message: string) => void
}

function AddSeveralButton({ boardId, stage, onMessage }: AddSeveralButtonProps) {
  const [isAdding, setIsAdding] = useState(false)

  return (
    <>
      <Button
        variant="secondary"
        size="bar"
        data-tooltip={text.addSeveralTooltip}
        onClick={() => setIsAdding(true)}
        className="flex-none gap-2 rounded-full"
      >
        <AddSeveralIcon size={16} />
        {text.addSeveral}
      </Button>
      {isAdding && <AddCardsDialog boardId={boardId} stage={stage} onMessage={onMessage} onClose={() => setIsAdding(false)} />}
    </>
  )
}

function BoardView({ board }: { board: Board }) {
  const { tenantId } = useTenant()
  const { isUser } = useBoardPaths()
  const { updateBoard } = useBoards()
  const { stages, cards, moveCard } = useKanban(board.id)
  const { me, getBoardPeople } = usePeople()
  const layout = useWorkspaceLayout()
  const { showMessage, isFullScreen, setIsFullScreen } = layout
  const { isCollapsed, toggleCollapsed } = useCollapsedStages(tenantId, board.id)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<readonly Filter[]>([])
  const [draggedId, setDraggedId] = useState<string>()
  const [drop, setDrop] = useState<{ stageId: string; beforeId: string | null }>()
  const [shownStageId, setShownStageId] = useState(stages[0]?.id)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [landedId, setLandedId] = useState<string>()
  const isReadOnly = board.status === 'archived'
  const addFromFiles = useCardsFromFiles(board.id)
  const query = search.trim().toLowerCase()
  const cardTexts = useCardTexts()
  const doneId = stages.find((stage) => stage.isDone)?.id
  const today = todayIso()

  // Leaving the board brings the side menu and top bar back.
  useEffect(() => () => setIsFullScreen(false), [setIsFullScreen])

  function toggleFullScreen() {
    setIsFullScreen(!isFullScreen)
    showMessage(isFullScreen ? text.fullScreen.offMessage : text.fullScreen.onMessage)
  }

  function toggleFilter(filter: Filter) {
    setFilters(filters.includes(filter) ? filters.filter((item) => item !== filter) : [...filters, filter])
  }

  useShortcuts({
    'shift+z': toggleFullScreen,
    escape: () => {
      if (isFullScreen) toggleFullScreen()
    },
    m: () => toggleFilter('mine'),
  })

  function isVisible(card: Card) {
    if (query && !`${card.title}\n${cardTexts(card.id).description}`.toLowerCase().includes(query)) return false
    if (filters.includes('mine') && !(me && card.assigneeIds.includes(me.id))) return false
    // Open cards only, like the number on the Dashboard.
    if (filters.includes('high') && (card.priority !== 'High' || card.stageId === doneId)) return false
    return !filters.includes('overdue') || (card.due !== null && card.due < today && card.stageId !== doneId)
  }

  /** Phones show one stage at a time. */
  function showStage(stage: Stage) {
    if (isCollapsed(stage.id)) toggleCollapsed(stage.id)
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scrollerRef.current
      ?.querySelector(`[data-stage-id="${stage.id}"]`)
      ?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: isCalm ? 'auto' : 'smooth' })
  }

  function updateShownStage(scroller: HTMLElement) {
    const { left } = scroller.getBoundingClientRect()
    const distance = (element: Element) => Math.abs(element.getBoundingClientRect().left - left)
    const [nearest] = [...scroller.querySelectorAll<HTMLElement>('[data-stage-id]')].sort(
      (a, b) => distance(a) - distance(b),
    )
    if (nearest) setShownStageId(nearest.dataset.stageId)
  }

  const hasNoMatch = (query !== '' || filters.length > 0) && !cards.some(isVisible)

  function clearSearch() {
    setSearch('')
    setFilters([])
  }

  function move(card: Card, stage: Stage, beforeId: string | null) {
    moveCard(card.id, stage.id, beforeId)
    setLandedId(card.id)
    setTimeout(() => setLandedId(undefined), 700)
    if (card.stageId !== stage.id) showMessage(text.moved(card.id, stage.name, stage.isDone))
  }

  useBoardKeys((cardId, direction) => {
    const card = cards.find((item) => item.id === cardId)
    const stage = card && stages[stages.findIndex((item) => item.id === card.stageId) + direction]
    if (!isReadOnly && card && stage) move(card, stage, null)
  })

  function endDrag() {
    setDraggedId(undefined)
    setDrop(undefined)
  }

  function dropOn(stage: Stage) {
    const card = cards.find((item) => item.id === draggedId)
    if (card && drop) move(card, stage, drop.beforeId)
    endDrag()
  }

  async function makeCards(files: File[], stage: Stage) {
    const { added, withoutFile, leftOut } = await addFromFiles(files, stage.id)
    const [first] = added
    const words = [
      first && added.length === 1 ? text.files.added(first.cardId, first.name) : added.length > 1 ? text.files.addedMany(added.length) : '',
      ...withoutFile.map(text.files.notSaved),
      leftOut > 0 ? text.files.leftOut(leftOut) : '',
    ].filter(Boolean)
    if (words.length) showMessage(words.join(' · '))
  }

  /** A file that misses a stage must not make the browser leave the app to open it. */
  const keepFileOut = (event: DragEvent) => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault()
  }

  return (
    <main
      onDragOver={keepFileOut}
      onDrop={keepFileOut}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      style={{
        background: board.background ? `var(--color-board-bg-${board.background})` : undefined,
        viewTransitionName: `board-${board.id}`,
      }}
    >
      <title>{tabTitle(board.name)}</title>
      <div className="flex flex-wrap items-center gap-2.5 px-4 pt-2.5 pb-2 tablet:px-6 tablet:pt-3 tablet:pb-2.5 desktop:px-7 desktop:pt-4 desktop:pb-3">
        {isFullScreen && (
          <h1 className="mr-2 truncate text-18 font-bold max-tablet:-order-3 max-tablet:w-full">{board.name}</h1>
        )}
        {!isReadOnly && (
          <div className="flex gap-2 max-tablet:-order-3 max-tablet:w-full">
            <AddCardButton boardId={board.id} />
            {stages[0] && <AddSeveralButton boardId={board.id} stage={stages[0]} onMessage={showMessage} />}
          </div>
        )}
        <label className="flex h-[38px] min-w-0 flex-[1_1_calc(100%-50px)] items-center max-tablet:-order-2 gap-2 rounded-control border border-border bg-inset px-3 text-muted focus-within:outline-2 focus-within:outline-focus tablet:max-w-[360px] tablet:flex-[1_1_220px]">
          <SearchIcon size={16} />
          <input
            type="search"
            aria-label={text.search}
            placeholder={text.search}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
          />
        </label>
        {(Object.keys(text.filters) as Filter[]).map((filter) => {
          const isOn = filters.includes(filter)
          return (
            <button
              key={filter}
              type="button"
              aria-pressed={isOn}
              onClick={() => toggleFilter(filter)}
              className={`${chip} ${
                isOn ? 'border-nav-active bg-nav-active text-nav-heading' : 'border-input-border bg-surface text-label'
              }`}
            >
              {text.filters[filter]}
            </button>
          )
        })}
        {filters.length > 0 && (
          <button type="button" onClick={() => setFilters([])} className={`${chip} border-transparent text-link`}>
            {text.clearFilters}
          </button>
        )}
        <span className="flex-1 max-tablet:hidden" />
        <span className="hidden text-13 text-muted desktop:block">
          {!isReadOnly && `${text.dragHint} · `}
          {text.shortcutHint.before} <Key isSmall>?</Key> {text.shortcutHint.after}
        </span>
        <button
          type="button"
          aria-label={shortcuts.title}
          data-tooltip={shortcuts.title}
          data-shortcut="?"
          onClick={layout.openShortcuts}
          className={`hidden tablet:grid ${toolButton}`}
        >
          <KeyboardIcon size={18} />
        </button>
        <button
          type="button"
          aria-label={isFullScreen ? text.fullScreen.exit : text.fullScreen.enter}
          aria-pressed={isFullScreen}
          data-tooltip={isFullScreen ? text.fullScreen.exit : text.fullScreen.enter}
          data-shortcut={isFullScreen ? 'Esc' : 'Shift+Z'}
          onClick={toggleFullScreen}
          className={`grid max-tablet:-order-1 ${toolButton}`}
        >
          {isFullScreen ? <ExitFullScreenIcon size={18} /> : <FullScreenIcon size={18} />}
        </button>
      </div>

      {!isReadOnly && <LeaveNotices board={board} />}
      {isReadOnly && (
        <div className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-box border border-border bg-surface px-3.5 py-2 text-13 text-body tablet:mx-6 desktop:mx-7">
          {text.archived}
          {!isUser && <Button
            variant="secondary"
            size="xs"
            onClick={() => {
              updateBoard(board.id, { status: 'active' })
              showMessage(text.restored(board.name))
            }}
          >
            {text.restore}
          </Button>}
        </div>
      )}

      {hasNoMatch && (
        <div
          role="status"
          className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-box border border-border bg-surface px-3.5 py-2 text-13 text-body tablet:mx-6 desktop:mx-7"
        >
          {text.noMatch}
          <Button variant="secondary" size="xs" className="max-tablet:h-10 pointer-coarse:h-10" onClick={clearSearch}>
            {text.clearSearch}
          </Button>
        </div>
      )}

      <nav
        aria-label={text.stages}
        className="relative flex flex-none gap-2 overflow-x-auto px-4 pt-0.5 pb-2.5 [scrollbar-width:none] tablet:hidden"
      >
        {stages.map((stage) => {
          const isShown = stage.id === shownStageId
          return (
            <button
              key={stage.id}
              ref={(button) => {
                if (isShown) button?.parentElement?.scrollTo({ left: button.offsetLeft - 16 })
              }}
              type="button"
              aria-current={isShown || undefined}
              onClick={() => showStage(stage)}
              className={`flex h-9 flex-none items-center gap-1.5 rounded-control border px-3 text-13 font-semibold whitespace-nowrap ${
                isShown ? 'border-primary bg-primary-soft text-link-strong' : 'border-input-border bg-surface text-body'
              }`}
            >
              {stage.name}
              <span className="text-12 font-medium opacity-80">
                {cards.filter((card) => card.stageId === stage.id && isVisible(card)).length}
              </span>
            </button>
          )
        })}
      </nav>

      <div
        ref={scrollerRef}
        onScroll={(event) => updateShownStage(event.currentTarget)}
        className={`relative flex flex-1 items-stretch gap-4 overflow-x-auto ${
          isFullScreen ? 'min-h-0 motion-safe:animate-full-screen' : ''
        } max-tablet:[scrollbar-width:none] px-4 pt-1 pb-5 tablet:px-6 tablet:pb-7 desktop:px-7 max-tablet:snap-x max-tablet:snap-mandatory max-tablet:scroll-px-4 max-tablet:gap-3`}
      >
        {stages.map((stage) => (
          <KanbanStage
            key={stage.id}
            boardId={board.id}
            stage={stage}
            cards={cards.filter((card) => card.stageId === stage.id && isVisible(card))}
            isReadOnly={isReadOnly}
            boardPeople={getBoardPeople(board.memberIds)}
            isCollapsed={isCollapsed(stage.id)}
            onToggleCollapse={() => toggleCollapsed(stage.id)}
            isGlass={board.background !== null}
            isFullScreen={isFullScreen}
            dropBeforeId={drop?.stageId === stage.id ? drop.beforeId : undefined}
            draggedId={draggedId}
            onDragOver={(beforeId) => {
              if (drop?.stageId !== stage.id || drop.beforeId !== beforeId) setDrop({ stageId: stage.id, beforeId })
            }}
            onDragLeave={() => setDrop((current) => (current?.stageId === stage.id ? undefined : current))}
            onDrop={() => dropOn(stage)}
            onDropFiles={(files) => void makeCards(files, stage)}
            onMessage={showMessage}
            renderCard={(card) => (
              <KanbanCard
                boardId={board.id}
                card={card}
                stage={stage}
                boardPeople={getBoardPeople(board.memberIds)}
                isReadOnly={isReadOnly}
                isDragged={card.id === draggedId}
                hasLanded={card.id === landedId}
                onDragStart={() => setDraggedId(card.id)}
                onDragEnd={endDrag}
                onMove={(target) => move(card, target, null)}
              />
            )}
          />
        ))}
        {!isReadOnly && !isUser && stages.length < MAX_STAGES && <AddStage boardId={board.id} />}
      </div>
      {!isUser && <DeletedCardsDialog boardId={board.id} />}
      {/* The open card, or About this board. */}
      <Outlet context={layout} />
    </main>
  )
}

function AddStage({ boardId }: { boardId: string }) {
  const { stages, addStage } = useKanban(boardId)
  const [isOpen, setIsOpen] = useState(false)
  const [name, setName] = useState('')
  const [isMissing, setIsMissing] = useState(false)
  const isTaken = stages.some((stage) => stage.name.toLowerCase() === name.trim().toLowerCase())

  function close() {
    setIsOpen(false)
    setName('')
    setIsMissing(false)
  }

  // The button and the form share this place, so opening the form moves no column.
  const place = 'relative h-[52px] w-[240px] flex-none snap-start self-start tablet:min-w-[112px] tablet:flex-[0_1_240px]'

  if (!isOpen) {
    return (
      <div className={place}>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="size-full rounded-icon border-2 border-dashed border-input-border text-14 font-semibold text-body hover:text-text"
        >
          {text.stage.add}
        </button>
      </div>
    )
  }

  return (
    <div className={place}>
      {/* Lies over the last column when the place is narrow. Held on the right, so it never adds sideways scrolling. */}
      <form
        className="absolute top-0 right-0 z-10 flex w-[240px] flex-col gap-2 rounded-icon border-2 border-dashed border-input-border bg-surface p-3"
        onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
          event.preventDefault()
          if (!name.trim()) return setIsMissing(true)
          if (isTaken) return
          addStage(name.trim())
          close()
        }}
      >
        <input
          autoFocus
          aria-label={text.stage.name}
          aria-invalid={isTaken || (isMissing && !name.trim()) || undefined}
          placeholder={text.stage.name}
          maxLength={40}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') close()
          }}
          className="h-10 w-full rounded-control border border-input-border bg-surface px-3 text-14 text-text placeholder:text-muted aria-invalid:border-danger pointer-coarse:text-16"
        />
        {isMissing && !name.trim() && (
          <span role="alert" className="text-12 font-medium text-danger">
            {text.stage.nameRequired}
          </span>
        )}
        {isTaken && (
          <span role="alert" className="text-12 font-medium text-danger">
            {text.stage.nameTaken}
          </span>
        )}
        <div className="flex gap-2">
          <Button type="submit" size="xs" disabled={isTaken}>
            {text.add}
          </Button>
          <Button variant="secondary" size="xs" onClick={close}>
            {text.cancel}
          </Button>
        </div>
      </form>
    </div>
  )
}
