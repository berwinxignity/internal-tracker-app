import { Link } from 'react-router'
import type { Board } from '../hooks/useBoards'
import { useTenant } from '../hooks/useTenant'
import { paths } from '../paths'
import { boardAnalytics as text } from '../text/boardAnalytics'
import { boardPage } from '../text/boardPage'
import { BoardsIcon } from './icons'
import { TextLink } from './TextLink'

/** Left part of the top bar on the analytics page of a board. */
export function AnalyticsHeader({ board }: { board: Board }) {
  const { tenantId } = useTenant()
  const boardPath = paths.workspaceBoard(tenantId, board.id)

  return (
    <>
      <div className="min-w-0 flex-1">
        <nav aria-label={boardPage.breadcrumb} className="-my-[3px] truncate py-[3px] text-12 text-muted max-tablet:hidden">
          <TextLink className="-my-[3px] inline-block py-[3px]" to={paths.workspaceBoards(tenantId)}>{boardPage.boards}</TextLink> /{' '}
          <TextLink className="-my-[3px] inline-block py-[3px]" to={boardPath}>{board.name}</TextLink> / {text.crumb}
        </nav>
        <h1 className="truncate text-18 font-bold tablet:mt-0.5 tablet:text-20">{text.pageTitle(board.name)}</h1>
      </div>
      <Link
        to={boardPath}
        aria-label={text.backTitle}
        data-tooltip={text.backTitle}
        className="inline-flex h-10 w-10 flex-none items-center justify-center gap-2 rounded-control border border-input-border bg-surface text-13 font-semibold whitespace-nowrap hover:bg-inset tablet:h-9 tablet:w-auto tablet:px-3.5"
      >
        <BoardsIcon size={16} />
        <span className="max-tablet:hidden">{text.back}</span>
      </Link>
    </>
  )
}
