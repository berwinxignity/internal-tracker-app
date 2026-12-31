import { Link } from 'react-router'
import { useBoardPaths } from '../hooks/useBoardPaths'
import { useBoards } from '../hooks/useBoards'
import { getKanban, useAllKanbans } from '../hooks/useKanban'
import { usePeople } from '../hooks/usePeople'
import { useTenant } from '../hooks/useTenant'
import { help as text } from '../text/help'

/** Cards where someone asked the signed-in person for help. Not shown when there are none. */
export function HelpRequests() {
  const { tenantId } = useTenant()
  const { boards } = useBoards()
  const all = useAllKanbans()
  const { me } = usePeople()
  const boardPaths = useBoardPaths()
  const requests = boards.flatMap((board) =>
    getKanban(all, tenantId, board.id)
      .cards.filter((card) => card.helpNote && card.helpFrom === me?.id)
      .map((card) => ({ board, card })),
  )
  if (requests.length === 0) return null

  return (
    <section className="rounded-card border border-card-border bg-surface p-4">
      <h2 className="text-16 font-bold">{text.listTitle}</h2>
      <ul className="mt-2 divide-y divide-divider">
        {requests.map(({ board, card }) => (
          <li key={card.id} className="py-2">
            <Link to={boardPaths.card(board.id, card.id)} className="block text-14 font-semibold wrap-anywhere text-link hover:text-link-hover">
              {card.id} · {card.title}
            </Link>
            <p className="text-13 wrap-anywhere text-body">{card.helpNote}</p>
            <p className="text-12 text-muted">
              {card.helpBy} · {board.name}
              {card.helpTaken && ` · ${text.taken}`}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
