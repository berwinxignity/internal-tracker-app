import { useState } from 'react'
import { Link, Navigate, Outlet, ScrollRestoration, useMatch, useNavigate } from 'react-router'
import { useBoards } from '../hooks/useBoards'
import { useLayoutState } from '../hooks/useLayoutState'
import { usePeople } from '../hooks/usePeople'
import { focusSearch, useShortcuts } from '../hooks/useShortcuts'
import { useTenant } from '../hooks/useTenant'
import { useApplyTheme } from '../hooks/useTheme'
import { useWorkspaceSession } from '../hooks/useWorkspaceAuth'
import { useWorkspaceUnreadCount } from '../hooks/useWorkspaceNotifications'
import { UserNotFoundPage } from '../pages/user/UserNotFoundPage'
import { paths } from '../paths'
import { shortcuts } from '../text/shortcuts'
import { boardMenu, workspaceLayout as text } from '../text/workspaceLayout'
import { AnalyticsHeader } from './AnalyticsHeader'
import { BoardHeader } from './BoardHeader'
import { DeleteBoardDialog } from './DeleteBoardDialog'
import { BellIcon, MenuIcon, SearchIcon } from './icons'
import { PersonAvatar } from './PersonAvatar'
import { ReminderRuleDialog } from './ReminderRuleDialog'
import { ShortMessage } from './ShortMessage'
import { ShortcutsDialog } from './ShortcutsDialog'
import { WorkspaceSideMenu } from './WorkspaceSideMenu'

const MENU_ID = 'workspace-menu'

/** Side menu and top bar around every workspace page. Sends signed-out visitors to the workspace's sign-in. */
export function WorkspaceLayout() {
  const navigate = useNavigate()
  const { tenantId } = useTenant()
  const { session } = useWorkspaceSession()
  const { boards, archived, updateBoard } = useBoards()
  const { currentPerson } = usePeople()
  const unread = useWorkspaceUnreadCount()
  const { isMenuOpen, setIsMenuOpen, menuButtonRef, message, isFullScreen, areShortcutsOpen, closeShortcuts, context } =
    useLayoutState()
  const [ruleBoardId, setRuleBoardId] = useState<string>()
  const [deletingId, setDeletingId] = useState<string>()
  const setMessage = context.showMessage
  const closeMenu = () => setIsMenuOpen(false)
  const deleting = [...boards, ...archived].find((board) => board.id === deletingId)
  const ruleBoard = boards.find((board) => board.id === ruleBoardId)
  const boardMatch = useMatch(paths.workspaceBoard(':tenantId', ':boardId'))
  const cardMatch = useMatch(paths.workspaceCard(':tenantId', ':boardId', ':cardId'))
  const aboutMatch = useMatch(paths.boardAbout(':tenantId', ':boardId'))
  const analyticsMatch = useMatch(paths.boardAnalytics(':tenantId', ':boardId'))
  const openBoardId = (boardMatch ?? cardMatch ?? aboutMatch ?? analyticsMatch)?.params.boardId
  /** The board shown on the page. */
  const openBoard = [...boards, ...archived].find((board) => board.id === openBoardId)
  useApplyTheme()
  useShortcuts({
    '?': context.openShortcuts,
    '/': focusSearch,
    'g d': () => navigate(paths.workspaceDashboard(tenantId)),
    'g b': () => navigate(paths.workspaceBoards(tenantId)),
    'g n': () => navigate(paths.workspaceNotifications(tenantId)),
    'g p': () => navigate(paths.workspacePeople(tenantId)),
    'g s': () => navigate(paths.workspaceSettings(tenantId)),
  })

  if (session?.stage !== 'signedIn') return <Navigate to={paths.workspaceSignIn(tenantId)} replace />

  // Users must not find out which admin pages exist.
  if (session.role === 'User') return <UserNotFoundPage />

  return (
    <div
      className={`flex bg-page text-text ${isFullScreen ? 'h-dvh overflow-hidden' : 'min-h-dvh overflow-x-clip'}`}
    >
      <ScrollRestoration />
      {isMenuOpen && (
        <div aria-hidden="true" onClick={closeMenu} className="fixed inset-0 z-[65] bg-scrim desktop:hidden" />
      )}
      <WorkspaceSideMenu
        id={MENU_ID}
        workspaceName={session.workspaceName}
        isOpen={isMenuOpen}
        isHidden={isFullScreen}
        onClose={closeMenu}
        onAskDelete={setDeletingId}
        onEditRule={setRuleBoardId}
        onMessage={setMessage}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={`flex items-center gap-2.5 border-card-border bg-surface px-4 transition-[max-height,padding,opacity,visibility] duration-300 motion-reduce:transition-none tablet:gap-3 tablet:px-6 ${
            isFullScreen ? 'invisible max-h-0 overflow-hidden opacity-0' : 'max-h-60 border-b py-2.5 desktop:py-3'
          } ${
            openBoard ? 'desktop:px-7' : 'flex-wrap desktop:gap-4 desktop:px-8'
          }`}
        >
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={text.openMenu}
            aria-expanded={isMenuOpen}
            aria-controls={MENU_ID}
            onClick={() => setIsMenuOpen(true)}
            className="grid size-10 flex-none place-items-center rounded-control border border-border bg-surface text-label hover:bg-inset hover:text-text desktop:hidden"
          >
            <MenuIcon size={20} />
          </button>
          {openBoard && analyticsMatch && <AnalyticsHeader board={openBoard} />}
          {openBoard && !analyticsMatch && (
            <BoardHeader
              key={openBoard.id}
              board={openBoard}
              onAskDelete={() => setDeletingId(openBoard.id)}
              onEditRule={() => setRuleBoardId(openBoard.id)}
              onMessage={setMessage}
            />
          )}
          {!openBoard && (
            <>
              <label className="order-9 flex h-10 flex-[1_1_100%] items-center gap-2 rounded-control border border-border bg-inset px-3 text-muted focus-within:outline-2 focus-within:outline-focus tablet:order-none tablet:max-w-[420px] tablet:flex-[1_1_240px]">
                <SearchIcon size={18} />
                <input
                  type="search"
                  aria-label={text.search}
                  placeholder={text.searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
                />
              </label>
              <div className="flex-1" />
            </>
          )}
          <Link
            to={paths.workspaceNotifications(tenantId)}
            aria-label={text.unread(unread)}
            className="relative grid size-10 flex-none place-items-center rounded-control border border-border bg-surface text-label"
          >
            <BellIcon size={20} />
            {unread > 0 && (
              <span className="absolute -top-1.5 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-badge px-[5px] text-11 font-semibold text-on-badge">
                {unread}
              </span>
            )}
          </Link>
          <Link
            to={paths.workspaceSettings(tenantId)}
            aria-label={`${session.name}, ${text.menu.settings}`}
            className="flex items-center gap-2.5"
          >
            <PersonAvatar {...currentPerson} className="size-9 text-13 font-semibold" />
            {!openBoard && (
              <span className="hidden text-13 leading-[1.3] tablet:block">
                <b className="block">{session.name}</b>
                <span className="text-12 text-muted">{text.role}</span>
              </span>
            )}
          </Link>
        </header>
        <Outlet context={context} />
      </div>
      {deleting && (
        <DeleteBoardDialog
          name={deleting.name}
          onClose={() => setDeletingId(undefined)}
          onDelete={() => {
            updateBoard(deleting.id, { status: 'deleted' })
            setMessage(boardMenu.messages.deleted(deleting.name))
            setDeletingId(undefined)
          }}
        />
      )}
      {ruleBoard && (
        <ReminderRuleDialog
          board={ruleBoard}
          onClose={() => setRuleBoardId(undefined)}
          onSaved={(saved) => {
            setMessage(saved)
            setRuleBoardId(undefined)
          }}
        />
      )}
      {areShortcutsOpen && (
        <ShortcutsDialog groups={shortcuts.workspace} onClose={closeShortcuts} />
      )}
      <ShortMessage>{message}</ShortMessage>
    </div>
  )
}
