import { useState } from 'react'
import { Link, Navigate, useBlocker, useParams } from 'react-router'
import { AwayTag } from '../../components/AwayTag'
import { Button } from '../../components/Button'
import { DiscardDialog } from '../../components/DiscardDialog'
import { ChevronRightIcon, SearchIcon } from '../../components/icons'
import { PersonAvatar } from '../../components/PersonAvatar'
import { TextLink } from '../../components/TextLink'
import { useBoardAccess } from '../../hooks/useBoardAccess'
import { useAway } from '../../hooks/useAway'
import { useBoards, type Board } from '../../hooks/useBoards'
import { usePeople } from '../../hooks/usePeople'
import { useShowMessage } from '../../hooks/useShowMessage'
import { useIsWorkspaceLoaded } from '../../hooks/useIsWorkspaceLoaded'
import { useTenant } from '../../hooks/useTenant'
import { paths } from '../../paths'
import { leave } from '../../text/leave'
import { people } from '../../text/people'

const text = people.boardAccess

/** Boards on the left, people of the chosen board on the right. Phones show one of the two. */
export function BoardAccessPage() {
  const { tenantId } = useTenant()
  const { boardId } = useParams()
  const { allBoards } = useBoardAccess()
  const { adminCount } = usePeople()
  const [search, setSearch] = useState('')
  const foundBoards = allBoards.filter(({ name }) => name.toLowerCase().includes(search.trim().toLowerCase()))
  const isLoaded = useIsWorkspaceLoaded()
  const board = boardId ? allBoards.find((item) => item.id === boardId) : allBoards[0]

  if (!isLoaded && boardId && !board) return null
  if (boardId && !board) return <Navigate to={paths.boardAccessList(tenantId)} replace />
  return (
    <div className="flex items-start gap-[18px]">
      <section
        aria-label={text.boards}
        className={`w-full overflow-hidden rounded-panel border border-card-border bg-surface tablet:w-[270px] tablet:flex-none desktop:w-[320px] min-[1280px]:w-[400px] ${
          boardId ? 'max-tablet:hidden' : ''
        }`}
      >
        <div className="border-b border-card-border bg-inset px-4 py-3.5 text-13 font-semibold text-body">
          {text.count(allBoards.length)}
        </div>
        {allBoards.length === 0 && <p className="p-4 text-14 text-muted">{text.none}</p>}
        {allBoards.length > 0 && <SearchBox label={text.searchBoards} value={search} onChange={setSearch} />}
        {allBoards.length > 0 && foundBoards.length === 0 && <NoMatch search={search} />}
        {foundBoards.map((item) => (
          <Link
            key={item.id}
            to={paths.boardAccess(tenantId, item.id)}
            preventScrollReset
            aria-current={item.id === board?.id || undefined}
            className={`flex items-center gap-3 border-b border-divider px-4 py-3.5 last:border-b-0 hover:bg-inset ${
              item.id === board?.id ? 'tablet:bg-primary-soft tablet:shadow-[inset_3px_0_0_var(--color-primary)]' : ''
            }`}
          >
            <span
              className="size-2.5 flex-none rounded-[3px]"
              style={{ background: `var(--color-board-${item.color})` }}
            />
            <span className="min-w-0 flex-1">
              <b className="block text-14 font-semibold wrap-anywhere">{item.name}</b>
              <span className="text-12 text-muted">{text.withAccess(item.memberIds.length + adminCount)}</span>
            </span>
            {item.status === 'archived' && (
              <span className="rounded-[6px] bg-pill-inactive px-[7px] py-0.5 text-11 font-semibold text-pill-inactive-text">
                {people.archived}
              </span>
            )}
            <span className="text-inactive">
              <ChevronRightIcon size={16} />
            </span>
          </Link>
        ))}
      </section>
      {board && (
        <div className={`min-w-0 flex-1 ${boardId ? '' : 'max-tablet:hidden'}`}>
          <TextLink
            to={paths.boardAccessList(tenantId)}
            className="mb-2 inline-flex items-center text-14 font-semibold tablet:hidden pointer-coarse:min-h-10"
          >
            {text.back}
          </TextLink>
          <BoardMembers key={board.id} board={board} />
        </div>
      )}
    </div>
  )
}

interface SearchBoxProps {
  label: string
  value: string
  onChange: (value: string) => void
}

function SearchBox({ label, value, onChange }: SearchBoxProps) {
  return (
    <div className="border-b border-divider p-3">
      <label className="flex h-10 items-center gap-2 rounded-control border border-border bg-inset px-3 text-muted focus-within:outline-2 focus-within:outline-focus">
        <SearchIcon size={16} />
        <input
          type="search"
          aria-label={label}
          placeholder={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
        />
      </label>
    </div>
  )
}

function NoMatch({ search }: { search: string }) {
  return (
    <p role="status" className="border-b border-divider p-4 text-14 wrap-anywhere text-muted">
      {text.noMatch(search.trim())}
    </p>
  )
}

function MemberAway(person: { id: string; name: string }) {
  const away = useAway().getAway(person)
  return away && <AwayTag tooltip={away.notice}>{leave.awayUntil(away.until)}</AwayTag>
}

function BoardMembers({ board }: { board: Board }) {
  const { members } = usePeople()
  const { updateBoard } = useBoards()
  const showMessage = useShowMessage()
  const [checked, setChecked] = useState(board.memberIds)
  const [search, setSearch] = useState('')
  const isAdmin = (role: string) => role === 'Workspace Admin'
  const sorted = [...members.filter(({ role }) => isAdmin(role)), ...members.filter(({ role }) => !isAdmin(role))]
  const query = search.trim().toLowerCase()
  const found = sorted.filter(({ name, email }) => `${name} ${email}`.toLowerCase().includes(query))
  const isChanged =
    checked.length !== board.memberIds.length || checked.some((memberId) => !board.memberIds.includes(memberId))
  const blocker = useBlocker(isChanged)
  const count = sorted.filter(({ id, role }) => isAdmin(role) || checked.includes(id)).length

  return (
    <section aria-label={text.members} className="overflow-hidden rounded-panel border border-card-border bg-surface">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-card-border p-4 tablet:p-[18px]">
        <span
          className="size-3.5 flex-none rounded-[3px]"
          style={{ background: `var(--color-board-${board.color})` }}
        />
        <div className="min-w-0 flex-[1_1_140px]">
          <h2 className="text-17 font-semibold wrap-anywhere">{board.name}</h2>
          <span className="text-13 text-muted">{text.ofTotal(count, members.length)}</span>
        </div>
        {isChanged && <span className="text-13 text-pill-pending-text">{people.unsaved}</span>}
        <Button
          size="bar"
          disabled={!isChanged}
          onClick={() => {
            updateBoard(board.id, { memberIds: checked })
            showMessage(text.saved(board.name))
          }}
        >
          {people.save}
        </Button>
      </div>
      <SearchBox label={text.searchMembers} value={search} onChange={setSearch} />
      {found.length === 0 && <NoMatch search={search} />}
      {found.map(({ id, name, role, status, color }) => (
        <label
          key={id}
          className={`flex items-center gap-3 border-b border-divider px-4 py-[11px] text-14 ${
            isAdmin(role) ? '' : 'cursor-pointer hover:bg-row-hover'
          }`}
        >
          <input
            type="checkbox"
            checked={isAdmin(role) || checked.includes(id)}
            disabled={isAdmin(role)}
            onChange={(event) =>
              setChecked(event.target.checked ? [...checked, id] : checked.filter((memberId) => memberId !== id))
            }
            className="size-[18px] flex-none accent-primary"
          />
          <PersonAvatar name={name} color={color} className="size-8 text-11 font-bold" />
          <span className="min-w-0 flex-1 wrap-anywhere">
            <b className="font-semibold">{name}</b>{' '}
            <span className="text-13 text-muted">
              · {role}
              {status === 'Inactive' && ` · ${text.inactive}`}
            </span>
          </span>
          <MemberAway id={id} name={name} />
          {isAdmin(role) && <span className="text-12 text-muted">{text.always}</span>}
        </label>
      ))}
      <div className="bg-inset px-[18px] py-3 text-13 text-muted">{text.note}</div>
      {blocker.state === 'blocked' && <DiscardDialog onKeep={blocker.reset} onDiscard={blocker.proceed} />}
    </section>
  )
}
