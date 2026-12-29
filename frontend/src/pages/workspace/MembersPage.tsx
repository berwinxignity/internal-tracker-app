import { useId, useState, type ReactNode } from 'react'
import { AwayTag } from '../../components/AwayTag'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { DiscardDialog } from '../../components/DiscardDialog'
import { CloseIcon } from '../../components/icons'
import { LeaveDialog } from '../../components/LeaveDialog'
import { PersonAvatar } from '../../components/PersonAvatar'
import { Select } from '../../components/Select'
import { SidePanel } from '../../components/SidePanel'
import { formatDate } from '../../formatDate'
import { useAway } from '../../hooks/useAway'
import { useBoardAccess } from '../../hooks/useBoardAccess'
import { useLeave } from '../../hooks/useLeave'
import { usePeople, type Member } from '../../hooks/usePeople'
import { useShowMessage } from '../../hooks/useShowMessage'
import { leave } from '../../text/leave'
import { people } from '../../text/people'

const text = people.members
const heading =
  'border-b border-card-border bg-inset px-4 py-3 text-left text-12 font-semibold tracking-[.04em] whitespace-nowrap text-body uppercase'
const cell = 'border-b border-divider px-4 py-3 whitespace-nowrap'

export function MembersPage() {
  const showMessage = useShowMessage()
  const { members } = usePeople()
  const { getBoardIds } = useBoardAccess()
  const [managed, setManaged] = useState<Member>()
  const [onLeave, setOnLeave] = useState<Member>()
  const [removed, setRemoved] = useState<Member>()

  const rows = members.map((member) => {
    const isAdmin = member.role === 'Workspace Admin'
    const count = getBoardIds(member.id).length
    return {
      member,
      access: isAdmin ? text.allBoards : count === 0 ? text.noBoards : text.boards(count),
      actions: isAdmin ? (
        <span className="text-12 text-muted">{text.allBoards}</span>
      ) : (
        <>
          <Button
            variant="secondary"
            size="xs"
            aria-label={text.manageFor(member.name)}
            onClick={() => setManaged(member)}
            className="pointer-coarse:h-10"
          >
            {text.manage}
          </Button>
          <button
            type="button"
            aria-label={text.removeFor(member.name)}
            onClick={() => setRemoved(member)}
            className="h-8 rounded-control px-2 text-13 font-semibold text-danger hover:bg-danger-soft pointer-coarse:h-10"
          >
            {text.remove}
          </button>
        </>
      ),
    }
  })

  return (
    <div className="overflow-hidden rounded-panel border border-card-border bg-surface">
      {/* Smaller screens show a list, because the table does not fit. */}
      <ul className="min-[1280px]:hidden">
        {rows.map(({ member, access, actions }) => (
          <li key={member.id} className="flex flex-col gap-3 border-b border-divider p-4">
            <div className="flex items-start justify-between gap-3">
              <Person member={member} />
              <Status member={member} isAtRight onSetLeave={() => setOnLeave(member)} />
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-13 tablet:grid-cols-3">
              <Fact label={text.columns.role}>
                <RoleTag role={member.role} />
              </Fact>
              <Fact label={text.columns.access}>{access}</Fact>
              <Fact label={text.columns.joined}>{formatDate(member.joined)}</Fact>
            </dl>
            {member.role !== 'Workspace Admin' && <div className="flex items-center gap-2">{actions}</div>}
          </li>
        ))}
      </ul>
      <table className="hidden w-full border-collapse text-14 min-[1280px]:table">
        <thead>
          <tr>
            <th className={heading}>{text.columns.member}</th>
            <th className={heading}>{text.columns.role}</th>
            <th className={heading}>{text.columns.status}</th>
            <th className={heading}>{text.columns.access}</th>
            <th className={heading}>{text.columns.joined}</th>
            <th className={`${heading} text-right`}>{text.columns.actions}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ member, access, actions }) => (
            <tr key={member.id} className={member.id === managed?.id ? 'bg-primary-soft' : ''}>
              <td className={cell}>
                <Person member={member} />
              </td>
              <td className={cell}>
                <RoleTag role={member.role} />
              </td>
              <td className={cell}>
                <Status member={member} onSetLeave={() => setOnLeave(member)} />
              </td>
              <td className={cell}>{access}</td>
              <td className={`${cell} text-body`}>{formatDate(member.joined)}</td>
              <td className={cell}>
                <div className="flex items-center justify-end gap-1">{actions}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="px-4 py-3 text-13 text-muted">{text.shown(rows.length, members.length)}</div>

      {managed && (
        <AccessPanel
          member={managed}
          onClose={() => setManaged(undefined)}
          onSaved={() => {
            showMessage(people.panel.saved(managed.name))
            setManaged(undefined)
          }}
        />
      )}
      {onLeave && (
        <LeaveDialog
          member={onLeave}
          onClose={() => setOnLeave(undefined)}
          onDone={(message) => {
            showMessage(message)
            setOnLeave(undefined)
          }}
        />
      )}
      {removed && (
        <RemoveDialog
          member={removed}
          onClose={() => setRemoved(undefined)}
          onRemoved={() => {
            showMessage(people.removal.done(removed.name))
            setRemoved(undefined)
          }}
        />
      )}
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="mb-0.5 text-12 text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function Person({ member }: { member: Member }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <PersonAvatar name={member.name} color={member.color} photo={member.photo} className="size-[34px] text-12 font-bold" />
      <span className="min-w-0 wrap-anywhere">
        <b className="block font-semibold">{member.name}</b>
        <span className="text-13 text-muted">{member.email}</span>
      </span>
    </div>
  )
}

interface StatusProps {
  member: Member
  isAtRight?: boolean
  onSetLeave: () => void
}

function Status({ member, isAtRight = false, onSetLeave }: StatusProps) {
  const { getLeave } = useLeave()
  const away = useAway().getAway(member)
  const action = getLeave(member.id) ? leave.edit : leave.set

  return (
    <div className={`flex flex-none flex-col ${isAtRight ? 'items-end' : 'items-start'}`}>
      <StatusPill status={member.status} />
      {away && (
        <span className="mt-[5px]">
          <AwayTag tooltip={leave.onLeaveTooltip(away.until, away.reason)}>{leave.onLeave(away.until)}</AwayTag>
        </span>
      )}
      <button
        type="button"
        onClick={onSetLeave}
        className="mt-1 py-0.5 text-12 font-semibold whitespace-nowrap text-link hover:text-link-hover hover:underline pointer-coarse:min-h-10"
      >
        {action}
      </button>
    </div>
  )
}

function StatusPill({ status }: { status: Member['status'] }) {
  const color = status === 'Active' ? 'bg-success-soft text-success' : 'bg-pill-inactive text-pill-inactive-text'
  return <span className={`inline-flex flex-none rounded-full px-2.5 py-[3px] text-12 font-semibold ${color}`}>{status}</span>
}

function RoleTag({ role }: { role: Member['role'] }) {
  const color = role === 'Workspace Admin' ? 'bg-primary-soft text-link-strong' : 'bg-page-tint text-label'
  return <span className={`inline-flex rounded-[6px] px-[9px] py-[3px] text-12 font-semibold ${color}`}>{role}</span>
}

interface AccessPanelProps {
  member: Member
  onClose: () => void
  onSaved: () => void
}

function AccessPanel({ member, onClose, onSaved }: AccessPanelProps) {
  const { allBoards, getBoardIds, setBoardIds } = useBoardAccess()
  const saved = getBoardIds(member.id)
  const [checked, setChecked] = useState<readonly string[]>(saved)
  const [isAsking, setIsAsking] = useState(false)
  const titleId = useId()
  const words = people.panel
  const isChanged = checked.length !== saved.length || checked.some((id) => !saved.includes(id))
  const close = () => (isChanged ? setIsAsking(true) : onClose())

  return (
    <SidePanel labelledBy={titleId} onClose={close}>
      <div className="flex items-center gap-3 border-b border-divider px-[22px] py-5">
        <PersonAvatar name={member.name} color={member.color} photo={member.photo} className="size-[42px] text-13 font-bold" />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="truncate text-16 font-bold">
            {member.name}
          </h2>
          <span className="text-13 text-muted">{words.access(checked.length, allBoards.length)}</span>
        </div>
        <button
          type="button"
          aria-label={people.close}
          onClick={close}
          className="grid size-9 flex-none place-items-center rounded-control text-body hover:bg-page-tint hover:text-text pointer-coarse:size-11"
        >
          <CloseIcon size={20} />
        </button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-y-auto px-2.5 py-3">
        <p className="mx-3.5 mt-1 mb-2.5 text-13 text-body">{words.intro}</p>
        {allBoards.map((board) => (
          <label
            key={board.id}
            className="flex cursor-pointer items-center gap-3 rounded-box px-3.5 py-3 text-14 hover:bg-inset"
          >
            <input
              type="checkbox"
              checked={checked.includes(board.id)}
              onChange={(event) =>
                setChecked(event.target.checked ? [...checked, board.id] : checked.filter((id) => id !== board.id))
              }
              className="size-[18px] flex-none accent-primary"
            />
            <span
              className="size-2.5 flex-none rounded-[3px]"
              style={{ background: `var(--color-board-${board.color})` }}
            />
            <span className="min-w-0 flex-1 wrap-anywhere">{board.name}</span>
            {board.status === 'archived' && (
              <span className="rounded-[6px] bg-pill-inactive px-[7px] py-0.5 text-11 font-semibold text-pill-inactive-text">
                {people.archived}
              </span>
            )}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border px-[22px] py-4">
        {isChanged && <span className="mr-auto text-13 text-pill-pending-text">{people.unsaved}</span>}
        <Button variant="secondary" size="bar" onClick={close}>
          {people.cancel}
        </Button>
        <Button
          size="bar"
          onClick={() => {
            setBoardIds(member.id, checked)
            onSaved()
          }}
        >
          {people.save}
        </Button>
      </div>
      {isAsking && <DiscardDialog onKeep={() => setIsAsking(false)} onDiscard={onClose} />}
    </SidePanel>
  )
}

interface RemoveDialogProps {
  member: Member
  onClose: () => void
  onRemoved: () => void
}

function RemoveDialog({ member, onClose, onRemoved }: RemoveDialogProps) {
  const { countOpenCards, getReplacements, removeMember } = useBoardAccess()
  // '' leaves the cards unassigned.
  const [replacementId, setReplacementId] = useState('')
  const titleId = useId()
  const words = people.removal
  const count = countOpenCards(member.id)

  return (
    <Dialog size="md" labelledBy={titleId} onClose={onClose}>
      <div className="flex flex-col gap-4 px-[18px] py-6 tablet:px-7 tablet:py-[26px]">
        <h2 id={titleId} className="text-19 font-bold wrap-anywhere">
          {words.title(member.name)}
        </h2>
        <p className="text-14 leading-[1.6] text-body">{words.body}</p>
        {count > 0 && (
          <div className="flex flex-col gap-2.5 rounded-box bg-pill-pending p-3.5 text-14 text-pill-pending-text">
            <b>{words.cards(member.name, count)}</b>
            <div className="flex flex-col gap-1.5 text-13 font-semibold">
              {words.reassign(count)}
              <Select
                label={words.reassign(count)}
                value={replacementId}
                options={[
                  { value: '', label: words.unassigned },
                  ...getReplacements(member.id).map(({ id, name }) => ({ value: id, label: name })),
                ]}
                onChange={setReplacementId}
              />
            </div>
          </div>
        )}
        <div className="flex flex-col-reverse justify-end gap-2.5 tablet:flex-row">
          <Button variant="secondary" size="bar" onClick={onClose}>
            {people.cancel}
          </Button>
          <Button
            variant="danger"
            size="bar"
            onClick={() => {
              void removeMember(member.id, replacementId || null).then(onRemoved, () => undefined)
            }}
          >
            {words.submit}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
