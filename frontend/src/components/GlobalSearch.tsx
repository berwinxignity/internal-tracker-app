import { useBoardPaths } from '../hooks/useBoardPaths'
import { searchClips, searchGrows } from './searchStyles'
import { useId, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { useBoards } from '../hooks/useBoards'
import { useCardTexts } from '../hooks/useCard'
import { getKanban, useAllKanbans } from '../hooks/useKanban'
import { usePeople } from '../hooks/usePeople'
import { useTenant } from '../hooks/useTenant'
import { paths } from '../paths'
import { search as text } from '../text/search'
import { SearchIcon } from './icons'

const MAX_BOARDS = 5
const MAX_CARDS = 8
const MAX_PEOPLE = 5

/** A little of the text around the words found. */
function around(value: string, typed: string) {
  const start = Math.max(0, value.toLowerCase().indexOf(typed) - 24)
  return (start > 0 ? '…' : '') + value.slice(start, start + 80)
}

interface Result {
  key: string
  group: 'boards' | 'cards' | 'people'
  title: string
  detail: string
  /** Where the words were found, when it is not the title. */
  found?: string

  to: string
}

/** The search of the top bar: boards, cards with everything written on them, and people, shown while typing. */
export function GlobalSearch() {
  const boardPaths = useBoardPaths()
  const id = useId()
  const navigate = useNavigate()
  const { tenantId } = useTenant()
  const { boards } = useBoards()
  const kanbans = useAllKanbans()
  const cardTexts = useCardTexts()
  const { members } = usePeople()
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const typed = query.trim().toLowerCase()
  const matches = (value: string) => value.toLowerCase().includes(typed)

  const foundBoards: Result[] = boards
    .filter((board) => matches(board.name))
    .slice(0, MAX_BOARDS)
    .map((board) => ({
      key: board.id,
      group: 'boards',
      title: board.name,
      detail: text.cardCount(board.cards),
      to: boardPaths.board(board.id),
    }))
  /** Where a card has the words: '' for its title or number, null when it does not have them. */
  function whereFound(card: { id: string; title: string; labels: readonly string[] }) {
    if (matches(card.title) || matches(card.id)) return ''
    const label = card.labels.find(matches)
    if (label) return text.inLabel(label)
    const { description, steps, comments } = cardTexts(card.id)
    if (matches(description)) return text.inDescription(around(description, typed))
    const step = steps.find(matches)
    if (step) return text.inStep(around(step, typed))
    const comment = comments.find(matches)
    return comment ? text.inComment(around(comment, typed)) : null
  }

  // The People page is the Workspace Admin's.
  const foundPeople: Result[] = boardPaths.isUser
    ? []
    : members
        .filter((member) => matches(member.name) || matches(member.email))
        .slice(0, MAX_PEOPLE)
        .map((member) => ({
          key: member.id,
          group: 'people',
          title: member.name,
          detail: member.email,
          to: paths.workspacePeople(tenantId),
        }))
  const foundCards: Result[] = (typed ? boards : [])
    .flatMap((board) =>
      getKanban(kanbans, tenantId, board.id)
        .cards.flatMap((card) => {
          const found = whereFound(card)
          return found === null ? [] : [{ card, found }]
        })
        .map(({ card, found }): Result => ({
          found,
          key: card.id,
          group: 'cards',
          title: card.title,
          detail: `${card.id} · ${board.name}`,
          to: boardPaths.card(board.id, card.id),
        })),
    )
    // Cards named after the words come first.
    .sort((a, b) => Number(Boolean(a.found)) - Number(Boolean(b.found)))
    .slice(0, MAX_CARDS)
  const results = typed ? [...foundBoards, ...foundCards, ...foundPeople] : []
  const active = Math.min(highlighted, results.length - 1)
  const isShown = isOpen && typed !== ''

  function open(result: Result, input?: HTMLInputElement) {
    setQuery('')
    setIsOpen(false)
    input?.blur()
    navigate(result.to)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setIsOpen(false)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      if (results.length > 0) setHighlighted((active + step + results.length) % results.length)
    } else if (event.key === 'Enter' && isShown) {
      const result = results[active]
      if (result) open(result, event.currentTarget)
    }
  }

  return (
    <div className={`relative order-9 flex-[1_1_100%] tablet:order-none ${searchGrows}`}>
      <label className={`flex h-10 items-center gap-2 rounded-control border border-border bg-inset px-3 text-muted focus-within:outline-2 focus-within:outline-focus ${searchClips}`}>
        <SearchIcon size={18} />
        <input
          type="search"
          role="combobox"
          aria-label={text.label}
          aria-expanded={isShown}
          aria-controls={isShown ? `${id}-list` : undefined}
          aria-activedescendant={isShown && results.length > 0 ? `${id}-${active}` : undefined}
          autoComplete="off"
          placeholder={text.placeholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setHighlighted(0)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setIsOpen(false)}
          onKeyDown={handleKeyDown}
          className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
        />
      </label>
      {isShown && (
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label={text.results}
          // Keeps the focus in the input, so pressing a result does not close the list first.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-40 mt-1 max-h-[min(420px,60dvh)] overflow-y-auto rounded-control border border-border bg-surface p-1 shadow-[0_8px_24px_var(--color-menu-shadow)]"
        >
          {results.length === 0 && <p className="px-2.5 py-2 text-13 text-muted">{text.none(query.trim())}</p>}
          {results.map((result, index) => (
            <div key={result.key}>
              {result.group !== results[index - 1]?.group && (
                <div className="px-2.5 pt-2 pb-1 text-12 font-bold tracking-[.06em] text-muted uppercase">
                  {text[result.group]}
                </div>
              )}
              <div
                id={`${id}-${index}`}
                role="option"
                aria-selected={index === active}
                onClick={() => open(result)}
                onMouseEnter={() => setHighlighted(index)}
                className={`cursor-pointer rounded-[6px] px-2.5 py-1.5 ${index === active ? 'bg-page-tint' : ''}`}
              >
                <div className="truncate text-14 font-semibold text-text">{result.title}</div>
                <div className="truncate text-12 text-muted">{result.detail}</div>
                {result.found && <div className="truncate text-12 text-body">{result.found}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
