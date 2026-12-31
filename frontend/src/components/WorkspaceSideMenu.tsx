import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react'
import { Link, NavLink } from 'react-router'
import { useBoards, type Board } from '../hooks/useBoards'
import { useTenant } from '../hooks/useTenant'
import { useWorkspaceUnreadCount } from '../hooks/useWorkspaceNotifications'
import { paths } from '../paths'
import { fileLibrary } from '../text/fileLibrary'
import { reports } from '../text/reports'
import { boardMenu, workspaceLayout as text } from '../text/workspaceLayout'
import { BoardMenu } from './BoardMenu'
import { BoardTile } from './BoardTile'
import {
  BellIcon,
  BoardsIcon,
  ChevronRightIcon,
  CloseIcon,
  DashboardIcon,
  ListIcon,
  ClockIcon,
  AttachIcon,
  MoreIcon,
  PlugIcon,
  SearchIcon,
  SlidersIcon,
  UsersIcon,
} from './icons'
import { navItem, navItemIdle, sectionTitle } from './menuStyles'
import { SideMenuFrame } from './SideMenuFrame'

const MAX_RESULTS = 8
// Beside the side menu on computers (--top is where the clicked row is), inside it on smaller screens.
const popup =
  'mt-1 mb-1.5 rounded-panel border border-border bg-surface desktop:fixed desktop:left-[258px] desktop:m-0 desktop:shadow-[0_16px_40px_var(--color-menu-shadow)]'

interface WorkspaceSideMenuProps {
  id: string
  workspaceName: string
  isOpen: boolean
  /** The board is in full screen. */
  isHidden: boolean
  onClose: () => void
  onAskDelete: (boardId: string) => void
  onEditRule: (boardId: string) => void
  onMessage: (message: string) => void
}

export function WorkspaceSideMenu({
  id,
  workspaceName,
  isOpen,
  isHidden,
  onClose,
  onAskDelete,
  onEditRule,
  onMessage,
}: WorkspaceSideMenuProps) {
  const { tenantId } = useTenant()
  const { starred, recent } = useBoards()
  const unread = useWorkspaceUnreadCount()
  /** The open popup: a board's ID, or "more" for More boards. */
  const [openPopup, setOpenPopup] = useState<{ key: string; top: number }>()
  const closePopup = () => setOpenPopup(undefined)

  useEffect(() => {
    if (!openPopup) return
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Element && !event.target.closest('[data-popup-area]')) setOpenPopup(undefined)
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenPopup(undefined)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openPopup])

  function togglePopup(key: string, event: MouseEvent<HTMLElement>) {
    const { top } = event.currentTarget.getBoundingClientRect()
    setOpenPopup(openPopup?.key === key ? undefined : { key, top })
  }

  function handleNavigate() {
    closePopup()
    onClose()
  }

  const pages = [
    { to: paths.workspaceDashboard(tenantId), label: text.menu.dashboard, Icon: DashboardIcon },
    { to: paths.workspaceBoards(tenantId), label: text.menu.boards, Icon: BoardsIcon },
    { to: paths.workspaceNotifications(tenantId), label: text.menu.notifications, Icon: BellIcon, count: unread },
    { to: paths.workspaceReports(tenantId), label: reports.title, Icon: ClockIcon },
    { to: paths.workspaceFiles(tenantId), label: fileLibrary.title, Icon: AttachIcon },
    { to: paths.workspacePeople(tenantId), label: text.menu.people, Icon: UsersIcon },
    { to: paths.workspaceIntegrations(tenantId), label: text.menu.integrations, Icon: PlugIcon },
    { to: paths.workspaceSettings(tenantId), label: text.menu.settings, Icon: SlidersIcon },
  ]

  const renderBoard = (board: Board) => {
    const isPopupOpen = openPopup?.key === board.id
    return (
      <div key={board.id} data-popup-area={isPopupOpen || undefined}>
        <div className={`group flex items-center rounded-control hover:bg-page-tint ${isPopupOpen ? 'bg-page-tint' : ''}`}>
          <Link
            to={paths.workspaceBoard(tenantId, board.id)}
            onClick={handleNavigate}
            className={`${navItem} min-w-0 flex-1 font-medium text-label hover:text-text`}
          >
            <BoardTile board={board} />
            <span className="truncate">{board.name}</span>
          </Link>
          <button
            type="button"
            aria-label={boardMenu.actions(board.name)}
            aria-expanded={isPopupOpen}
            onClick={(event) => togglePopup(board.id, event)}
            className={`mr-1 grid size-[30px] flex-none place-items-center rounded-[6px] border pointer-coarse:size-10 ${
              isPopupOpen
                ? 'border-primary bg-surface text-link'
                : 'border-transparent text-body desktop:pointer-fine:not-group-hover:not-focus-visible:opacity-0'
            }`}
          >
            <MoreIcon size={16} />
          </button>
        </div>
        {isPopupOpen && (
          <div
            className={`${popup} p-1.5 desktop:top-[max(8px,min(var(--top),calc(100dvh-446px)))] desktop:w-[300px]`}
            style={{ '--top': `${openPopup.top}px` } as CSSProperties}
          >
            <BoardMenu
              board={board}
              onNavigate={handleNavigate}
              onClose={closePopup}
              onMessage={onMessage}
              onAskDelete={() => {
                closePopup()
                onAskDelete(board.id)
              }}
              onEditRule={() => {
                closePopup()
                onEditRule(board.id)
              }}
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <SideMenuFrame id={id} workspaceName={workspaceName} isOpen={isOpen} isHidden={isHidden}>
      {pages.map(({ to, label, Icon, count = 0 }) => (
        <NavLink
          key={to}
          to={to}
          end
          onClick={handleNavigate}
          className={({ isActive }) =>
            `${navItem} ${isActive ? 'font-semibold text-link-strong' : navItemIdle}`
          }
        >
          <Icon size={18} />
          {label}
          {count > 0 && (
            <span className="ml-auto rounded-full bg-primary px-[7px] py-px text-12 font-semibold text-on-primary">
              {count}
            </span>
          )}
        </NavLink>
      ))}
      <p className={sectionTitle}>{text.starred}</p>
      {starred.map(renderBoard)}
      {starred.length === 0 && <p className="px-3 py-1.5 text-13 text-muted">{text.noStarred}</p>}
      <p className={sectionTitle}>{text.recent}</p>
      {recent.map(renderBoard)}
      <div data-popup-area={openPopup?.key === 'more' || undefined}>
        <button
          type="button"
          aria-expanded={openPopup?.key === 'more'}
          onClick={(event) => togglePopup('more', event)}
          className={`${navItem} ${navItemIdle} w-full ${openPopup?.key === 'more' ? 'bg-page-tint' : ''}`}
        >
          <ListIcon size={18} />
          {text.more.open}
          <span className="ml-auto">
            <ChevronRightIcon size={16} />
          </span>
        </button>
        {openPopup?.key === 'more' && <MoreBoards top={openPopup.top} onNavigate={handleNavigate} onClose={closePopup} />}
      </div>
    </SideMenuFrame>
  )
}

interface MoreBoardsProps {
  top: number
  onNavigate: () => void
  onClose: () => void
}

function MoreBoards({ top, onNavigate, onClose }: MoreBoardsProps) {
  const { tenantId } = useTenant()
  const { boards } = useBoards()
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const matches = search ? boards.filter((board) => board.name.toLowerCase().includes(search)) : []
  const row = 'flex items-center gap-3 rounded-control px-3 py-2.5 text-14 font-medium hover:bg-page-tint'
  const words = text.more

  return (
    <div
      role="group"
      aria-label={words.title}
      className={`${popup} desktop:bottom-[max(8px,min(calc(100dvh-var(--top)-38px),calc(100dvh-500px)))] desktop:w-[340px]`}
      style={{ '--top': `${top}px` } as CSSProperties}
    >
      <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2.5">
        <b className="text-16">{words.title}</b>
        <button
          type="button"
          aria-label={words.close}
          onClick={onClose}
          className="grid size-[30px] place-items-center rounded-[6px] text-body hover:bg-page-tint"
        >
          <CloseIcon size={18} />
        </button>
      </div>
      <label className="mx-3.5 mb-2.5 flex h-[42px] items-center gap-2 rounded-control border-2 border-primary px-3 text-muted">
        <SearchIcon size={18} />
        <input
          type="search"
          // Ready to type; otherwise the letters would work as shortcuts.
          autoFocus
          aria-label={words.searchLabel}
          placeholder={words.placeholder(boards.length)}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
        />
      </label>
      {search && (
        <div className="max-h-[min(300px,40dvh)] overflow-y-auto px-1.5">
          {matches.slice(0, MAX_RESULTS).map((board) => (
            <Link key={board.id} to={paths.workspaceBoard(tenantId, board.id)} onClick={onNavigate} className={row}>
              <BoardTile board={board} />
              <span className="truncate">{board.name}</span>
            </Link>
          ))}
          {matches.length === 0 && (
            <p className="px-3 py-2.5 text-13 wrap-anywhere text-muted">{words.none(query.trim())}</p>
          )}
          {matches.length > MAX_RESULTS && (
            <p className="px-3 py-2 text-12 text-muted">{words.extra(matches.length - MAX_RESULTS)}</p>
          )}
        </div>
      )}
      <div className="border-t border-border p-1.5">
        <Link to={paths.workspaceBoards(tenantId)} onClick={onNavigate} className={row}>
          <ListIcon size={18} />
          {words.viewAll(boards.length)}
        </Link>
      </div>
    </div>
  )
}
