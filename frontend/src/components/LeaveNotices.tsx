import { useAway } from '../hooks/useAway'
import type { Board } from '../hooks/useBoards'
import { useDismissedNotices } from '../hooks/useDismissedNotices'
import { usePeople } from '../hooks/usePeople'
import { useTenant } from '../hooks/useTenant'
import { leave as text } from '../text/leave'
import { ClockIcon } from './icons'

/** Who is on leave, at the top of a board. */
export function LeaveNotices({ board }: { board: Board }) {
  const { tenantId } = useTenant()
  const { members, getBoardPeople } = usePeople()
  const { getAway } = useAway()
  const { isDismissed, dismiss } = useDismissedNotices()

  return getBoardPeople(board.memberIds).map((person) => {
    const away = getAway(person)
    // A new leave of the same person shows again.
    const key = `${tenantId}/${board.id}/${person.id}/${away?.start}`
    if (!away || isDismissed(key)) return null
    const standInIds = away.handovers.filter(({ boardId }) => boardId === board.id).map(({ toId }) => toId)
    const standIns = members.filter(({ id }) => standInIds.includes(id)).map(({ name }) => name)

    return (
      <div
        key={person.id}
        role="status"
        className="mx-4 mb-2.5 flex flex-none items-start gap-2.5 rounded-box border border-notice-border bg-notice px-3.5 py-[9px] text-13 leading-[1.45] text-notice-text tablet:mx-6 tablet:mb-3 tablet:items-center desktop:mx-7"
      >
        <span className="flex-none text-notice-icon">
          <ClockIcon size={18} />
        </span>
        <span className="min-w-0 flex-1 wrap-anywhere">
          <b className="text-notice-strong">{away.notice}</b>
          {standIns.length > 0 && ` ${text.handedOverTo(new Intl.ListFormat('en-GB').format(standIns))}`}
        </span>
        <button
          type="button"
          onClick={() => dismiss(key)}
          className="flex-none rounded-[6px] px-1.5 py-1 font-semibold text-pill-pending-text hover:bg-pill-pending pointer-coarse:-my-2 pointer-coarse:min-h-10"
        >
          {text.dismiss}
        </button>
      </div>
    )
  })
}
