import { useActiveSlide } from '../../hooks/useActiveSlide'
import { SlideMarker } from '../../components/SlideMarker'
import { useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router'
import { ArchiveBoardItem } from '../../components/ArchiveBoardItem'
import { BoardFormDialog } from '../../components/BoardFormDialog'
import { Button } from '../../components/Button'
import { AddPersonIcon, EditIcon, MoreIcon, RestoreIcon, SearchIcon, StarIcon } from '../../components/icons'
import { PageHeading } from '../../components/PageHeading'
import { PopupMenu, PopupMenuItem } from '../../components/PopupMenu'
import { Select } from '../../components/Select'
import { useBoards, type Board } from '../../hooks/useBoards'
import { usePeople } from '../../hooks/usePeople'
import { useShowMessage } from '../../hooks/useShowMessage'
import { useTenant } from '../../hooks/useTenant'
import { useWorkspaceSession } from '../../hooks/useWorkspaceAuth'
import { paths } from '../../paths'
import { boardPage } from '../../text/boardPage'
import { boards as text } from '../../text/boards'
import { boardMenu } from '../../text/workspaceLayout'
import { tabTitle } from '../../text/common'

const BOARDS_PER_PAGE = 12
const PAGE_BUTTONS = 5

type Sort = keyof typeof text.sortBy

const openCards = (board: Board) => board.cards - board.doneCards

// The list itself is already in "recently used" order.
const sorters: Record<Sort, (a: Board, b: Board) => number> = {
  recent: () => 0,
  name: (a, b) => a.name.localeCompare(b.name),
  cards: (a, b) => openCards(b) - openCards(a),
}

const sortOptions = (Object.keys(sorters) as Sort[]).map((value) => ({ value, label: text.sortBy[value] }))

export function BoardsPage() {
  const { tenantId } = useTenant()
  const { session } = useWorkspaceSession()
  const { boards, archived } = useBoards()
  const [tab, setTab] = useState<keyof typeof text.tabs>('all')
  const { container: tabsBox, marker: tabsMarker } = useActiveSlide<HTMLDivElement>(tab, '[aria-pressed="true"]')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<Sort>('recent')
  const [page, setPage] = useState(1)

  const lists = { all: boards, starred: boards.filter((board) => board.isStarred), archived }
  const query = search.trim().toLowerCase()
  const found = lists[tab].filter((board) => board.name.toLowerCase().includes(query)).sort(sorters[sort])
  const pageCount = Math.max(1, Math.ceil(found.length / BOARDS_PER_PAGE))
  const currentPage = Math.min(page, pageCount)
  const start = (currentPage - 1) * BOARDS_PER_PAGE
  const shown = found.slice(start, start + BOARDS_PER_PAGE)

  return (
    <main className="flex flex-col gap-5 px-4 pt-[18px] pb-7 tablet:gap-[22px] tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.pageTitle)}</title>
      <PageHeading
        title={text.title}
        intro={text.intro(boards.length, session?.workspaceName ?? '')}
        addLabel={text.createBoard}
        addTo={paths.workspaceCreateBoard(tenantId)}
      />

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex h-10 flex-[1_1_100%] items-center gap-2 rounded-control border border-border bg-surface px-3 text-muted focus-within:outline-2 focus-within:outline-focus tablet:max-w-[340px] tablet:flex-[1_1_240px]">
          <SearchIcon size={16} />
          <input
            type="search"
            aria-label={text.search}
            placeholder={text.searchPlaceholder}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
          />
        </label>
        <div ref={tabsBox} role="group" aria-label={text.filter} className="relative flex w-full gap-1 rounded-box bg-tabs p-1 tablet:w-auto">
          <SlideMarker ref={tabsMarker} className="rounded-control border border-input-border bg-surface" />
          {(['all', 'starred', 'archived'] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === tab}
              onClick={() => {
                setTab(name)
                setPage(1)
              }}
              className={`relative inline-flex h-9 flex-auto items-center justify-center gap-2 rounded-control border border-transparent px-2 text-14 font-semibold tablet:px-3.5 ${
                name === tab ? 'text-text' : 'text-body'
              }`}
            >
              {text.tabs[name]}
              <span className="text-12 text-muted">{lists[name].length}</span>
            </button>
          ))}
        </div>
        <div className="flex w-full items-center gap-2 text-13 text-body tablet:ml-auto tablet:w-auto">
          {text.sort}
          <Select
            label={text.sort}
            value={sort}
            options={sortOptions}
            onChange={(value) => {
              setSort(value)
              setPage(1)
            }}
            className="flex-1 tablet:w-44 tablet:flex-none"
          />
        </div>
      </div>

      {shown.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(270px,100%),1fr))] gap-3 tablet:gap-4">
          {shown.map((board) => (
            <BoardCard key={board.id} board={board} />
          ))}
        </ul>
      ) : (
        <p className="rounded-panel border border-dashed border-input-border bg-surface p-10 text-center text-14 text-muted">
          {query ? text.noMatch : text.none}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span aria-live="polite" className="text-13 text-body">
          {text.showing(found.length ? start + 1 : 0, start + shown.length, found.length)}
        </span>
        <Pages current={currentPage} count={pageCount} onChange={setPage} />
      </div>
      <Outlet />
    </main>
  )
}

function BoardCard({ board }: { board: Board }) {
  const { tenantId } = useTenant()
  const { updateBoard } = useBoards()
  const { adminCount } = usePeople()
  const isArchived = board.status === 'archived'

  return (
    <li
      // The board page has the same name, so the browser grows this tile into the page.
      style={{ viewTransitionName: `board-${board.id}` }}
      className={`relative flex min-h-[130px] has-[[aria-expanded=true]]:z-10 flex-col gap-3 rounded-icon border border-card-border p-[18px] hover:border-card-hover hover:shadow-[0_6px_18px_var(--color-card-hover-shadow)] tablet:min-h-[168px] ${
        isArchived ? 'bg-row-hover' : 'bg-surface'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 flex-none place-items-center rounded-box font-bold text-on-primary"
          style={{ background: `var(--color-board-${board.color})` }}
        >
          {board.name.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          {/* The link covers the whole card. */}
          <Link
            to={paths.workspaceBoard(tenantId, board.id)}
            viewTransition
            aria-label={text.open(board.name)}
            title={board.name}
            className="block truncate text-15 font-bold after:absolute after:inset-0 after:rounded-icon"
          >
            {board.name}
          </Link>
          <span className="block text-12 text-muted">{isArchived ? text.archived : text.kind}</span>
        </div>
        {!isArchived && (
          <button
            type="button"
            aria-label={board.isStarred ? text.unstar(board.name) : text.star(board.name)}
            onClick={() => updateBoard(board.id, { isStarred: !board.isStarred })}
            className={`relative z-[1] grid size-[34px] flex-none place-items-center rounded-control border border-transparent hover:border-border hover:bg-surface pointer-coarse:size-11 pointer-coarse:-m-1.5 ${
              board.isStarred ? 'text-star' : 'text-inactive'
            }`}
          >
            <StarIcon size={18} isFilled={board.isStarred} />
          </button>
        )}
        <BoardCardMenu board={board} />
      </div>
      {board.description && <p className="line-clamp-2 text-13 leading-normal wrap-anywhere text-muted">{board.description}</p>}
      <div className="mt-auto flex justify-between gap-3 border-t border-divider pt-2.5 text-13 text-body">
        <span>
          <b className="text-text">{openCards(board)}</b>
          {text.openCards}
        </span>
        <span>{text.members(board.memberIds.length + adminCount)}</span>
      </div>
    </li>
  )
}

function BoardCardMenu({ board }: { board: Board }) {
  const navigate = useNavigate()
  const { tenantId } = useTenant()
  const { updateBoard } = useBoards()
  const showMessage = useShowMessage()
  const [isEditing, setIsEditing] = useState(false)

  return (
    <>
      <PopupMenu
        label={text.actions(board.name)}
        icon={<MoreIcon size={18} />}
        className="relative z-[1] -ml-2"
        buttonClass="size-[34px] rounded-control border border-transparent text-body hover:border-border hover:bg-surface pointer-coarse:size-11 pointer-coarse:-m-1.5"
        popupClass="top-full right-0 mt-1 w-[210px] py-1.5"
      >
        {(close) =>
          board.status === 'archived' ? (
            <PopupMenuItem
              icon={<RestoreIcon size={18} />}
              onClick={() => {
                updateBoard(board.id, { status: 'active' })
                showMessage(boardPage.restored(board.name))
              }}
            >
              {text.restore}
            </PopupMenuItem>
          ) : (
            <>
              <PopupMenuItem
                icon={<EditIcon size={18} />}
                onClick={() => {
                  close()
                  setIsEditing(true)
                }}
              >
                {text.edit}
              </PopupMenuItem>
              <PopupMenuItem
                icon={<AddPersonIcon size={18} />}
                onClick={() => navigate(paths.boardAccess(tenantId, board.id))}
              >
                {text.access}
              </PopupMenuItem>
              <ArchiveBoardItem
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-14 font-medium hover:bg-page-tint pointer-coarse:min-h-11"
                onArchive={() => {
                  close()
                  updateBoard(board.id, { status: 'archived' })
                  showMessage(boardMenu.messages.archived(board.name))
                }}
              />
            </>
          )
        }
      </PopupMenu>
      {isEditing && (
        <BoardFormDialog board={board} onClose={() => setIsEditing(false)} onSaved={() => setIsEditing(false)} />
      )}
    </>
  )
}

interface PagesProps {
  current: number
  count: number
  onChange: (page: number) => void
}

function Pages({ current, count, onChange }: PagesProps) {
  const first = Math.max(1, Math.min(current - 2, count - PAGE_BUTTONS + 1))
  const numbers = Array.from({ length: Math.min(PAGE_BUTTONS, count) }, (_, index) => first + index)

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button variant="secondary" size="xs" disabled={current === 1} onClick={() => onChange(current - 1)}>
        {text.previous}
      </Button>
      {numbers.map((number) => (
        <button
          key={number}
          type="button"
          aria-label={text.page(number)}
          aria-current={number === current ? 'page' : undefined}
          onClick={() => onChange(number)}
          className={`h-9 min-w-9 rounded-control border text-13 font-semibold ${
            number === current
              ? 'border-nav-active bg-nav-active text-nav-heading'
              : 'border-input-border bg-surface text-text'
          }`}
        >
          {number}
        </button>
      ))}
      <Button variant="secondary" size="xs" disabled={current === count} onClick={() => onChange(current + 1)}>
        {text.next}
      </Button>
    </div>
  )
}
