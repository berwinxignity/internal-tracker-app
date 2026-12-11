import type { Board } from '../hooks/useBoards'

/** Small coloured square with the first letter of the board. */
export function BoardTile({ board }: { board: Pick<Board, 'name' | 'color'> }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-[22px] flex-none place-items-center rounded-[6px] text-11 font-bold text-on-primary"
      style={{ background: `var(--color-board-${board.color})` }}
    >
      {board.name.charAt(0)}
    </span>
  )
}
