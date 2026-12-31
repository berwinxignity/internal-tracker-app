import { useState } from 'react'
import { Link } from 'react-router'
import { Select } from '../../components/Select'
import { SearchIcon } from '../../components/icons'
import { toDay } from '../../dates'
import { formatFileSize } from '../../files'
import { formatDate } from '../../formatDate'
import { useBoardPaths } from '../../hooks/useBoardPaths'
import { useBoards } from '../../hooks/useBoards'
import { fileAddress, useFileLibrary } from '../../hooks/useCardFiles'
import { tabTitle } from '../../text/common'
import { fileLibrary as text } from '../../text/fileLibrary'

/** Every card file of the boards the person can open. Workspace Admins and Users share this page. */
export function FilesPage() {
  const { files, isFailed } = useFileLibrary()
  const { boards, archived } = useBoards()
  const boardPaths = useBoardPaths()
  const [query, setQuery] = useState('')
  const [boardId, setBoardId] = useState('')
  const known = [...boards, ...archived]
  // Files of deleted boards are left out.
  const listed = (files ?? []).filter((file) => known.some((board) => board.id === file.boardId))
  const typed = query.trim().toLowerCase()
  const shown = listed.filter((file) => (!boardId || file.boardId === boardId) && file.name.toLowerCase().includes(typed))

  return (
    <main className="flex flex-col gap-4 px-4 pt-[18px] pb-7 tablet:gap-5 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.title)}</title>
      <div>
        <h1 className="text-18 font-bold tracking-[-.01em] tablet:text-26">{text.title}</h1>
        <p className="mt-1.5 text-14 text-muted max-tablet:hidden">{text.intro}</p>
      </div>
      <div className="flex flex-col gap-2.5 tablet:flex-row">
        <label className="flex h-10 w-full items-center gap-2 rounded-control border border-border bg-surface px-3 text-muted focus-within:outline-2 focus-within:outline-focus tablet:max-w-[320px]">
          <SearchIcon size={16} />
          <input
            type="search"
            aria-label={text.search}
            placeholder={text.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
          />
        </label>
        <div className="tablet:w-[240px]">
          <Select
            label={text.board}
            value={boardId}
            options={[{ value: '', label: text.allBoards }, ...known.map(({ id, name }) => ({ value: id, label: name }))]}
            onChange={setBoardId}
          />
        </div>
      </div>
      {isFailed || !files || shown.length === 0 ? (
        <p className="text-14 text-muted">{isFailed ? text.failed : !files ? text.loading : listed.length === 0 ? text.none : text.noMatch}</p>
      ) : (
        <ul className="divide-y divide-divider rounded-card border border-card-border bg-surface px-4">
          {shown.map((file) => (
            <li key={file.id} className="py-3">
              <a href={fileAddress(file.id)} download={file.name} className="text-14 font-semibold wrap-anywhere text-link hover:text-link-hover">
                {file.name}
              </a>
              <p className="text-12 wrap-anywhere text-muted">
                <Link to={boardPaths.card(file.boardId, file.cardId)} className="hover:text-link-hover">
                  {file.cardId} · {file.cardTitle}
                </Link>{' '}
                · {known.find((board) => board.id === file.boardId)?.name} · {formatFileSize(file.size)} · {file.by} · {formatDate(toDay(file.at))}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
