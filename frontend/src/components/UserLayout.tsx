import { searchClips, searchGrows } from './searchStyles'
import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useNavigate } from 'react-router'
import { useApplyTimeZone } from '../hooks/useApplyTimeZone'
import { useLayoutState } from '../hooks/useLayoutState'
import { useMyBoards } from '../hooks/useMyBoards'
import { usePeople } from '../hooks/usePeople'
import { focusSearch, useShortcuts } from '../hooks/useShortcuts'
import { useTenant } from '../hooks/useTenant'
import { useApplyTheme } from '../hooks/useTheme'
import { useShowWelcomeGuide } from '../hooks/useWelcome'
import { useWorkspaceSession } from '../hooks/useWorkspaceAuth'
import { paths } from '../paths'
import { shortcuts } from '../text/shortcuts'
import { userLayout as text } from '../text/userPages'
import { workspaceLayout } from '../text/workspaceLayout'
import { BoardsIcon, MenuIcon, SearchIcon, SlidersIcon } from './icons'
import { navItem, navItemIdle, sectionTitle } from './menuStyles'
import { PersonAvatar } from './PersonAvatar'
import { ShortcutsDialog } from './ShortcutsDialog'
import { ShortMessage } from './ShortMessage'
import { WelcomeGuide } from './WelcomeGuide'
import { SideMenuFrame } from './SideMenuFrame'
import { SkipLink } from './SkipLink'

const MENU_ID = 'user-menu'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `${navItem} ${isActive ? 'font-semibold text-link-strong' : navItemIdle}`

/** Side menu and top bar around every page of a User. Sends signed-out visitors to the sign-in. */
export function UserLayout() {
  const navigate = useNavigate()
  const { tenantId } = useTenant()
  const { session } = useWorkspaceSession()
  const { currentPerson } = usePeople()
  const boards = useMyBoards()
  const { isMenuOpen, setIsMenuOpen, menuButtonRef, message, isFullScreen, areShortcutsOpen, closeShortcuts, context } =
    useLayoutState()
  const closeMenu = () => setIsMenuOpen(false)
  useApplyTheme()
  useApplyTimeZone()
  const showGuide = useShowWelcomeGuide()
  useShortcuts({
    '?': context.openShortcuts,
    '/': focusSearch,
    b: () => navigate(paths.userBoards(tenantId)),
    s: () => navigate(paths.userSettings(tenantId)),
  })

  if (session?.stage !== 'signedIn') return <Navigate to={paths.adminSignIn} replace />
  if (session.role !== 'User') return <Navigate to={paths.workspaceDashboard(tenantId)} replace />

  return (
    <div className={`flex bg-page text-text ${isFullScreen ? 'h-dvh overflow-hidden' : 'min-h-dvh overflow-x-clip'}`}>
      <SkipLink />
      <ScrollRestoration />
      {isMenuOpen && (
        <div aria-hidden="true" onClick={closeMenu} className="fixed inset-0 z-[65] bg-scrim desktop:hidden" />
      )}
      <SideMenuFrame id={MENU_ID} workspaceName={session.workspaceName} isOpen={isMenuOpen} isHidden={isFullScreen}>
        <NavLink to={paths.userBoards(tenantId)} end onClick={closeMenu} className={navClass}>
          <BoardsIcon size={18} />
          {text.myBoards}
        </NavLink>
        {boards.length > 0 && <p className={sectionTitle}>{text.yourBoards}</p>}
        {boards.map((board) => (
          <NavLink key={board.id} to={paths.userBoard(tenantId, board.id)} onClick={closeMenu} className={navClass}>
            <span
              className="size-2.5 flex-none rounded-[3px]"
              style={{ background: `var(--color-board-${board.color})` }}
            />
            <span className="truncate">{board.name}</span>
          </NavLink>
        ))}
        <div className="min-h-6 flex-1" />
        <NavLink to={paths.userSettings(tenantId)} onClick={closeMenu} className={navClass}>
          <SlidersIcon size={18} />
          {text.settings}
        </NavLink>
      </SideMenuFrame>
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={`flex flex-wrap items-center gap-2.5 border-card-border bg-surface px-4 tablet:gap-3 tablet:px-6 desktop:gap-4 desktop:px-8 ${
            isFullScreen ? 'hidden' : 'border-b py-2.5 desktop:py-3'
          }`}
        >
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={workspaceLayout.openMenu}
            aria-expanded={isMenuOpen}
            aria-controls={MENU_ID}
            onClick={() => setIsMenuOpen(true)}
            className="grid size-10 flex-none place-items-center rounded-control border border-border bg-surface text-label hover:bg-inset hover:text-text desktop:hidden"
          >
            <MenuIcon size={20} />
          </button>
          <label
            className={`order-9 flex h-10 flex-[1_1_100%] items-center gap-2 rounded-control border border-border bg-inset px-3 text-muted focus-within:outline-2 focus-within:outline-focus tablet:order-none ${searchGrows} ${searchClips}`}
          >
            <SearchIcon size={18} />
            <input
              type="search"
              aria-label={workspaceLayout.search}
              placeholder={text.searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
            />
          </label>
          <div className="flex-1" />
          <Link
            to={paths.userSettings(tenantId)}
            aria-label={`${session.name}, ${text.settings}`}
            className="flex items-center gap-2.5"
          >
            <PersonAvatar {...currentPerson} className="size-9 text-13 font-semibold" />
            <span className="hidden text-13 leading-[1.3] tablet:block">
              <b className="block">{session.name}</b>
              <span className="text-12 text-muted">{text.role}</span>
            </span>
          </Link>
        </header>
        <Outlet context={context} />
      </div>
      {areShortcutsOpen && (
        <ShortcutsDialog
          groups={shortcuts.user}
          onClose={closeShortcuts}
          onShowGuide={() => {
            closeShortcuts()
            showGuide()
          }}
        />
      )}
      <WelcomeGuide isAdmin={false} />
      <ShortMessage>{message}</ShortMessage>
    </div>
  )
}
