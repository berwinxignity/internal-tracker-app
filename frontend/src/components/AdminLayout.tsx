import { searchClips, searchGrows } from './searchStyles'
import { useActiveSlide } from '../hooks/useActiveSlide'
import { SlideMarker } from './SlideMarker'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { useAdminNotifications } from '../hooks/useAdminNotifications'
import { useAdminProfile } from '../hooks/useAdminProfile'
import { useAdminSession } from '../hooks/useAdminSession'
import { useApplyAdminTimeZone } from '../hooks/useApplyTimeZone'
import { usePlatformSettings } from '../hooks/usePlatformSettings'
import { focusSearch, useShortcuts } from '../hooks/useShortcuts'
import { useApplyTheme } from '../hooks/useTheme'
import { paths } from '../paths'
import { adminLayout as text } from '../text/adminLayout'
import { shortcuts } from '../text/shortcuts'
import { Avatar } from './Avatar'
import { BrandTile } from './BrandTile'
import { Loading } from './Loading'
import {
  BellIcon,
  BuildingIcon,
  DashboardIcon,
  MenuIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersIcon,
  UsersIcon,
} from './icons'
import { ShortcutsDialog } from './ShortcutsDialog'
import { SkipLink } from './SkipLink'

const menuItems = [
  { to: paths.adminDashboard, label: text.menu.dashboard, Icon: DashboardIcon },
  { to: paths.adminWorkspaces, label: text.menu.workspaces, Icon: BuildingIcon },
  { to: paths.adminAuditLog, label: text.menu.auditLog, Icon: ShieldCheckIcon },
  { to: paths.adminUsers, label: text.menu.adminUsers, Icon: UsersIcon },
  { to: paths.adminSettings, label: text.menu.settings, Icon: SlidersIcon },
]

/** Side menu and top bar around every Platform Admin page. Sends signed-out visitors to sign-in. */
export function AdminLayout() {
  const navigate = useNavigate()
  const { session, isReady } = useAdminSession()
  const [areShortcutsOpen, setAreShortcutsOpen] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  useApplyTheme()
  useApplyAdminTimeZone()
  useShortcuts({
    '?': () => setAreShortcutsOpen(true),
    '/': focusSearch,
    d: () => navigate(paths.adminDashboard),
    w: () => navigate(paths.adminWorkspaces),
    a: () => navigate(paths.adminAuditLog),
    s: () => navigate(paths.adminSettings),
  })
  const closeMenu = () => setIsMenuOpen(false)

  useEffect(() => {
    if (!isMenuOpen) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setIsMenuOpen(false)
      menuButtonRef.current?.focus()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isMenuOpen])

  // After a refresh, wait for the backend to say who is signed in before deciding.
  if (!isReady) return <Loading />
  if (session?.stage !== 'signedIn') return <Navigate to={paths.adminSignIn} replace />

  return (
    <div className="flex min-h-dvh overflow-x-clip bg-app-page text-text">
      <SkipLink />
      <ScrollRestoration />
      {isMenuOpen && (
        <div aria-hidden="true" onClick={closeMenu} className="fixed inset-0 z-[65] bg-scrim desktop:hidden" />
      )}
      <SideMenu isOpen={isMenuOpen} onClose={closeMenu} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-2.5 border-b border-card-border bg-surface px-4 py-2.5 tablet:gap-3 tablet:px-6 desktop:gap-4 desktop:px-8 desktop:py-3">
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={text.openMenu}
            aria-expanded={isMenuOpen}
            aria-controls="admin-menu"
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
              aria-label={text.search}
              placeholder={text.searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
            />
          </label>
          <div className="flex-1" />
          <NotificationsLink />
          <ProfileLink name={session.name} />
        </header>
        <Outlet />
      </div>
      {areShortcutsOpen && (
        <ShortcutsDialog groups={shortcuts.admin} onClose={() => setAreShortcutsOpen(false)} />
      )}
    </div>
  )
}

function SideMenu({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { settings } = usePlatformSettings()
  const { container, marker } = useActiveSlide<HTMLElement>(useLocation().pathname, '[aria-current="page"]')

  return (
    <nav
      ref={container}
      id="admin-menu"
      aria-label={text.mainMenu}
      className={`fixed inset-y-0 left-0 z-[70] flex w-[min(288px,86vw)] flex-none flex-col gap-1 overflow-y-auto bg-nav px-3.5 py-5 text-nav-text motion-reduce:[transition:none] desktop:visible desktop:sticky desktop:top-0 desktop:h-dvh desktop:w-60 desktop:translate-x-0 desktop:shadow-none ${
        isOpen
          ? 'shadow-[0_0_40px_var(--color-drawer-shadow)] [transition:translate_.25s_ease]'
          : 'invisible -translate-x-[105%] [transition:translate_.25s_ease,visibility_0s_linear_.25s]'
      }`}
    >
      <SlideMarker ref={marker} className="rounded-control bg-nav-active" />
      <div className="flex items-center gap-2.5 px-2 pt-1.5 pb-[22px] text-15 leading-tight font-bold text-nav-heading">
        <BrandTile iconSize={18} className="size-8 rounded-control" />
        <span>
          {settings.name}
          <span className="block text-11 font-semibold tracking-[.06em] text-nav-sub uppercase">{text.area}</span>
        </span>
      </div>
      {menuItems.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onClose}
          className={({ isActive }) =>
            `relative flex items-center gap-3 rounded-control px-3 py-2.5 text-14 font-medium focus-visible:outline-nav-heading pointer-coarse:min-h-11 ${
              isActive ? 'text-nav-heading' : 'hover:bg-nav-hover hover:text-nav-heading'
            }`
          }
        >
          <Icon size={18} />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

function NotificationsLink() {
  const { unreadCount: unread } = useAdminNotifications()

  return (
    <Link
      to={paths.adminNotifications}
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
  )
}

function ProfileLink({ name }: { name: string }) {
  const { profile } = useAdminProfile()

  return (
    <Link to={paths.adminProfile} aria-label={`${name}, ${text.profile}`} className="flex items-center gap-2.5">
      <Avatar name={name} photo={profile.photo} className="size-9 text-13" />
      <span className="hidden text-13 leading-[1.3] tablet:block">
        <b className="block">{name}</b>
        <span className="text-12 text-muted">{text.area}</span>
      </span>
    </Link>
  )
}
