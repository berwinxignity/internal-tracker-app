import { useActiveSlide } from '../../hooks/useActiveSlide'
import { SlideMarker } from '../../components/SlideMarker'
import { NavLink, Outlet, useMatch, useLocation } from 'react-router'
import { AddPersonIcon } from '../../components/icons'
import { PageHeading } from '../../components/PageHeading'
import { useInvitations } from '../../hooks/useInvitations'
import { usePeople } from '../../hooks/usePeople'
import { useTenant } from '../../hooks/useTenant'
import { useWorkspaceSession } from '../../hooks/useWorkspaceAuth'
import { useWorkspaceLayout } from '../../hooks/useWorkspaceLayout'
import { paths } from '../../paths'
import { people as text } from '../../text/people'
import { tabTitle } from '../../text/common'

/** Title and tabs of the People pages. */
export function PeopleLayout() {
  const { tenantId } = useTenant()
  const { session } = useWorkspaceSession()
  const { members } = usePeople()
  const { pendingCount } = useInvitations()
  const layout = useWorkspaceLayout()
  const isActivity = useMatch(paths.workspaceActivity(':tenantId')) !== null
  const isBoardAccess = useMatch(`${paths.boardAccessList(':tenantId')}/*`) !== null
  const { pathname } = useLocation()
  const { container, marker } = useActiveSlide<HTMLElement>(pathname, '[aria-current="page"]', 'underline')
  const tabs = [
    { to: paths.workspacePeople(tenantId), label: text.tabs.members, note: members.length, isExact: true },
    { to: paths.workspaceInvitations(tenantId), label: text.tabs.invitations, note: text.pending(pendingCount) },
    { to: paths.boardAccessList(tenantId), label: text.tabs.boards },
    { to: paths.workspaceActivity(tenantId), label: text.tabs.activity },
  ]

  return (
    <main className="flex flex-col gap-[18px] px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pb-10">
      <title>{tabTitle(text.title)}</title>
      <PageHeading
        title={text.title}
        intro={text.intro(session?.workspaceName ?? '')}
        // The design has no button on Board Access. The Activity Log has its own.
        {...(!isBoardAccess && !isActivity && {
          addLabel: text.invite,
          addTo: paths.invitePeople(tenantId),
          addState: { from: pathname },
          addIcon: <AddPersonIcon size={18} />,
        })}
      />
      <nav ref={container} aria-label={text.sections} className="relative flex flex-wrap gap-x-[18px] border-b border-border tablet:gap-x-[22px]">
        <SlideMarker ref={marker} className="rounded-full bg-primary" />
        {tabs.map(({ to, label, note, isExact }) => (
          <NavLink
            key={to}
            to={to}
            end={isExact}
            className={({ isActive }) =>
              `inline-flex h-[42px] items-center gap-2 border-b-2 text-14 font-semibold hover:text-text ${
                isActive ? 'border-transparent text-text' : 'border-transparent text-muted'
              }`
            }
          >
            {label}
            {note !== undefined && <span className="text-12 text-muted">{note}</span>}
          </NavLink>
        ))}
      </nav>
      <Outlet context={layout} />
    </main>
  )
}
