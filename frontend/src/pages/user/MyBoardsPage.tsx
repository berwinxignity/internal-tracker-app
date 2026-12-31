import { HelpRequests } from '../../components/HelpRequests'
import { useState } from 'react'
import { Link } from 'react-router'
import { EmptyPage } from '../../components/EmptyPage'
import { BoardsIcon, SearchIcon } from '../../components/icons'
import { PersonAvatar } from '../../components/PersonAvatar'
import { useMyBoards } from '../../hooks/useMyBoards'
import { useTenant } from '../../hooks/useTenant'
import { paths } from '../../paths'
import { myBoards as text } from '../../text/userPages'
import { tabTitle } from '../../text/common'

const MAX_AVATARS = 4

/** The first page of a User. */
export function MyBoardsPage() {
  const { workspace } = useTenant()
  const boards = useMyBoards()
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const shown = boards.filter((board) => board.name.toLowerCase().includes(search))

  if (boards.length === 0) {
    return (
      <EmptyPage
        icon={<BoardsIcon size={34} />}
        iconClass="bg-primary-soft text-link"
        title={text.empty.title}
        intro={text.empty.intro}
      />
    )
  }

  return (
    <main className="flex flex-col gap-4 px-4 pt-[18px] pb-7 tablet:gap-5 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.title)}</title>
      <div>
        <h1 className="text-18 font-bold tracking-[-.01em] tablet:text-26">{text.title}</h1>
        <p className="mt-1.5 text-14 text-muted max-tablet:hidden">{text.intro(workspace?.workspaceName ?? '')}</p>
      </div>
      <HelpRequests />
      <label className="flex h-10 w-full items-center gap-2 rounded-control border border-border bg-surface px-3 text-muted focus-within:outline-2 focus-within:outline-focus tablet:max-w-[320px]">
        <SearchIcon size={16} />
        <input
          type="search"
          aria-label={text.filter}
          placeholder={text.filter}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
        />
      </label>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-3 tablet:gap-[18px]">
        {shown.map((board) => (
          <BoardCard key={board.id} board={board} />
        ))}
      </ul>
      {shown.length === 0 && (
        <p role="status" className="text-14 wrap-anywhere text-muted">
          {text.noMatch(query.trim())}
        </p>
      )}
    </main>
  )
}

function BoardCard({ board }: { board: ReturnType<typeof useMyBoards>[number] }) {
  const { tenantId } = useTenant()
  const color = `var(--color-board-${board.color})`
  const percent = board.cards > 0 ? (board.doneCards / board.cards) * 100 : 0

  return (
    <li className="relative flex flex-col gap-3.5 rounded-icon border border-card-border bg-surface p-[18px] hover:border-card-hover hover:shadow-[0_6px_18px_var(--color-card-hover-shadow)] tablet:min-h-[220px] tablet:p-[22px]">
      <div className="flex items-start gap-3">
        <span
          className="grid size-[42px] flex-none place-items-center rounded-box"
          style={{ background: `color-mix(in srgb, ${color} 16%, var(--color-surface))`, color }}
        >
          <BoardsIcon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          {/* The link covers the whole card. */}
          <Link
            to={paths.userBoard(tenantId, board.id)}
            className="block text-17 font-bold wrap-anywhere after:absolute after:inset-0 after:rounded-icon"
          >
            {board.name}
          </Link>
          <span className="text-13 text-muted">{text.assigned(board.myCards)}</span>
        </div>
      </div>
      <p className="flex-1 text-14 leading-normal wrap-anywhere text-body">{board.description}</p>
      <div className="flex flex-col gap-2">
        <div className="flex justify-between text-12 text-body">
          <span>{text.done(board.doneCards, board.cards)}</span>
          <span>{text.open(board.cards - board.doneCards)}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-[3px] bg-border">
          <div className="h-full rounded-[3px] bg-primary" style={{ width: `${percent}%` }} />
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-divider pt-3">
        {/* Above the link, so the names can be seen on hover. */}
        <div className="relative z-[1] flex">
          {board.people.slice(0, MAX_AVATARS).map((person) => (
            <PersonAvatar
              key={person.id}
              name={person.name}
              color={person.color}
              photo={person.photo}
              className="size-7 border-2 border-surface text-[10px] font-bold not-first:-ml-[5px]"
            />
          ))}
        </div>
        <span className="text-12 text-muted">{text.members(board.people.length)}</span>
      </div>
    </li>
  )
}
