import { Link } from 'react-router'
import { useAway } from '../hooks/useAway'
import type { Board } from '../hooks/useBoards'
import { usePeople } from '../hooks/usePeople'
import { useTenant } from '../hooks/useTenant'
import { useShowWelcomeGuide } from '../hooks/useWelcome'
import { paths } from '../paths'
import { boardPage as text } from '../text/boardPage'
import { BoardMenu } from './BoardMenu'
import { AddPersonIcon, ChartIcon, InfoIcon, MoreIcon } from './icons'
import { PersonAvatar } from './PersonAvatar'
import { PopupMenu } from './PopupMenu'
import { TextLink } from './TextLink'

const MAX_AVATARS = 3

interface BoardHeaderProps {
  board: Board
  onAskDelete: () => void
  onEditRule: () => void
  onMessage: (message: string) => void
}

/** Left part of the top bar on a board page. */
export function BoardHeader({ board, onAskDelete, onEditRule, onMessage }: BoardHeaderProps) {
  const { tenantId } = useTenant()
  const { admins, members } = usePeople()
  const { getAway } = useAway()
  const showGuide = useShowWelcomeGuide()
  const people = [...admins, ...members.filter((member) => board.memberIds.includes(member.id))]
  const hidden = people.length - MAX_AVATARS
  const avatar = 'size-[30px] border-2 border-surface text-[10px] font-bold'
  const links = [
    { to: paths.boardAnalytics(tenantId, board.id), label: text.analytics, title: text.analyticsTitle, Icon: ChartIcon },
    { to: paths.boardAccess(tenantId, board.id), label: text.access, title: text.access, Icon: AddPersonIcon },
  ]

  return (
    <>
      <div className="min-w-0 flex-1">
        <nav aria-label={text.breadcrumb} className="-my-[3px] truncate py-[3px] text-12 text-muted max-tablet:hidden">
          <TextLink to={paths.workspaceBoards(tenantId)} className="-my-[3px] inline-block py-[3px]">{text.boards}</TextLink> / {board.name}
        </nav>
        <h1 className="truncate text-18 font-bold tablet:mt-0.5 tablet:text-20">{board.name}</h1>
      </div>
      <div className="hidden items-center desktop:flex">
        {people.slice(0, MAX_AVATARS).map((person, index) => (
          <PersonAvatar
            key={person.id}
            name={person.name}
            color={person.color}
            photo={person.photo}
            away={getAway(person)?.tooltip}
            className={`${avatar} ${index > 0 ? '-ml-1.5' : ''}`}
          />
        ))}
        {hidden > 0 && (
          <span className={`grid flex-none place-items-center rounded-full bg-page-tint text-label -ml-1.5 ${avatar}`}>+{hidden}</span>
        )}
      </div>
      <button
        type="button"
        aria-label={text.guideTitle}
        data-tooltip={text.guideTitle}
        onClick={showGuide}
        className="hidden h-10 w-10 flex-none items-center justify-center gap-2 rounded-control border border-input-border bg-surface text-13 font-semibold hover:bg-inset tablet:inline-flex desktop:h-9 desktop:w-auto desktop:px-3.5"
      >
        <InfoIcon size={16} />
        <span className="hidden desktop:inline">{text.guide}</span>
      </button>
      {links.map(({ to, label, title, Icon }) => (
        <Link
          key={to}
          to={to}
          aria-label={title}
          data-tooltip={title}
          className="hidden h-10 w-10 flex-none items-center justify-center gap-2 rounded-control border border-input-border bg-surface text-13 font-semibold hover:bg-inset tablet:inline-flex desktop:h-9 desktop:w-auto desktop:px-3.5"
        >
          <Icon size={16} />
          <span className="hidden desktop:inline">{label}</span>
        </Link>
      ))}
      <PopupMenu
        label={text.actions}
        icon={<MoreIcon size={16} />}
        className="relative"
        buttonClass="size-10 rounded-control border border-input-border bg-surface hover:bg-inset desktop:h-9 desktop:w-11"
        popupClass="top-[calc(100%+8px)] right-0 max-tablet:-right-24 max-h-[calc(100dvh-90px)] w-[min(300px,calc(100vw-32px))] p-1.5 max-desktop:overflow-y-auto"
      >
        {(close) => (
          <BoardMenu
            board={board}
            isAtRightEdge
            onNavigate={close}
            onClose={close}
            onMessage={onMessage}
            onAskDelete={() => {
              close()
              onAskDelete()
            }}
            onEditRule={() => {
              close()
              onEditRule()
            }}
          />
        )}
      </PopupMenu>
    </>
  )
}
