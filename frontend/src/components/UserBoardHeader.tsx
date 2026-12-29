import { useId, useState } from 'react'
import { useAway } from '../hooks/useAway'
import type { Board } from '../hooks/useBoards'
import { usePeople } from '../hooks/usePeople'
import { useTenant } from '../hooks/useTenant'
import { useShowWelcomeGuide } from '../hooks/useWelcome'
import { paths } from '../paths'
import { boardPage } from '../text/boardPage'
import { boardMembers as text, userLayout } from '../text/userPages'
import { AwayTag } from './AwayTag'
import { CloseIcon, InfoIcon } from './icons'
import { PersonAvatar } from './PersonAvatar'
import { SidePanel } from './SidePanel'
import { TextLink } from './TextLink'

const MAX_AVATARS = 3
const button =
  'inline-flex h-10 flex-none items-center justify-center gap-2 rounded-control border border-input-border bg-surface px-3 text-13 font-semibold hover:bg-inset desktop:h-9 desktop:px-3.5'

/** Left part of a User's top bar on a board: the name, the guide and the read-only member list. */
export function UserBoardHeader({ board }: { board: Board }) {
  const { tenantId } = useTenant()
  const { getBoardPeople, me } = usePeople()
  const { getAway } = useAway()
  const showGuide = useShowWelcomeGuide()
  const [isListed, setIsListed] = useState(false)
  const titleId = useId()
  const people = getBoardPeople(board.memberIds)

  return (
    <>
      <div className="min-w-0 flex-1">
        <nav aria-label={boardPage.breadcrumb} className="-my-[3px] truncate py-[3px] text-12 text-muted max-tablet:hidden">
          <TextLink to={paths.userBoards(tenantId)} className="-my-[3px] inline-block py-[3px]">{userLayout.myBoards}</TextLink> / {board.name}
        </nav>
        <h1 className="truncate text-18 font-bold tablet:mt-0.5 tablet:text-20">{board.name}</h1>
      </div>
      <button type="button" aria-label={boardPage.guideTitle} data-tooltip={boardPage.guideTitle} onClick={showGuide} className={`${button} max-tablet:hidden`}>
        <InfoIcon size={16} />
        <span className="hidden desktop:inline">{boardPage.guide}</span>
      </button>
      <button type="button" aria-haspopup="dialog" onClick={() => setIsListed(true)} className={button}>
        <span className="hidden items-center desktop:flex">
          {people.slice(0, MAX_AVATARS).map((person, index) => (
            <PersonAvatar
              key={person.id}
              name={person.name}
              color={person.color}
              photo={person.photo}
              away={getAway(person)?.tooltip}
              className={`size-6 border-2 border-surface text-[9px] font-bold ${index > 0 ? '-ml-1' : ''}`}
            />
          ))}
        </span>
        {text.open(people.length)}
      </button>
      {isListed && (
        <SidePanel labelledBy={titleId} onClose={() => setIsListed(false)}>
          <div className="flex items-center justify-between gap-3 px-[18px] pt-[18px] pb-2">
            <h2 id={titleId} className="text-16 font-semibold">
              {text.title} <span className="font-medium text-muted">{people.length}</span>
            </h2>
            <button
              type="button"
              aria-label={text.close}
              onClick={() => setIsListed(false)}
              className="grid size-9 flex-none place-items-center rounded-control text-body hover:bg-page-tint hover:text-text pointer-coarse:size-11"
            >
              <CloseIcon size={18} />
            </button>
          </div>
          <p className="mx-[18px] mb-2 text-13 leading-[1.5] text-muted">{text.intro}</p>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {people.map((person) => {
              const away = getAway(person)
              return (
                <li key={person.id} className="flex items-center gap-3 px-[18px] py-2.5 text-14">
                  <PersonAvatar name={person.name} color={person.color} photo={person.photo} className="size-[34px] flex-none text-12 font-bold" />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <b className="font-semibold">{person.name}</b>
                    {person.id === me?.id && <span className="text-muted"> {text.you}</span>}
                    {away && (
                      <span className="mt-[3px] block w-max">
                        <AwayTag tooltip={away.tooltip}>{text.away(away.until)}</AwayTag>
                      </span>
                    )}
                  </span>
                  <span
                    className={`flex-none rounded-[6px] px-[9px] py-[3px] text-12 font-semibold ${person.role === 'User' ? 'bg-page-tint text-label' : 'bg-primary-soft text-link-strong'}`}
                  >
                    {person.role}
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="border-t border-divider bg-inset px-[18px] py-3.5 text-12 leading-[1.5] text-muted">{text.note}</p>
        </SidePanel>
      )}
    </>
  )
}
