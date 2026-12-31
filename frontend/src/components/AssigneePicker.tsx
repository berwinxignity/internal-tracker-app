import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useAway } from '../hooks/useAway'
import type { Member } from '../hooks/usePeople'
import { cardPage as text } from '../text/cardPage'
import { leave } from '../text/leave'
import { AwayTag } from './AwayTag'
import { Button } from './Button'
import { CheckIcon, PersonIcon } from './icons'
import { PersonAvatar } from './PersonAvatar'

const WIDTH = 280
const HEIGHT = 320
const row = 'flex w-full items-center gap-2 rounded-[6px] px-2 py-[7px] text-left text-14 font-medium hover:bg-page-tint pointer-coarse:min-h-11'

interface AssigneePickerProps {
  /** Name of the button and the list for screen readers. */
  label: string
  assigneeIds: readonly string[]
  onToggle: (personId: string) => void
  onClear: () => void
  /** Everyone who can be given this card. */
  people: readonly Member[]
  /** What the button shows: the pictures of the assignees, or an empty person. */
  children: ReactNode
}

/**
 * Assigns a card from the board. A native popover, so the column never cuts it off and it closes by itself
 * with Esc or a click beside it.
 */
export function AssigneePicker({ label, assigneeIds, onToggle, onClear, people, children }: AssigneePickerProps) {
  const { getAway } = useAway()
  const id = useId()
  const popover = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [place, setPlace] = useState<CSSProperties>({})
  const [search, setSearch] = useState('')
  /** Someone on leave who was picked. */
  const [asked, setAsked] = useState<Member>()
  const askedAway = asked && getAway(asked)
  const wanted = search.trim().toLowerCase()
  const found = people.filter((person) => `${person.name} ${person.email}`.toLowerCase().includes(wanted))

  // It does not move with the board, so scrolling closes it. Not on touch: the keyboard scrolls the page.
  useEffect(() => {
    if (!isOpen || !window.matchMedia('(pointer: fine)').matches) return
    const close = (event: Event) => {
      if (event.target instanceof Node && !popover.current?.contains(event.target)) popover.current?.hidePopover()
    }
    window.addEventListener('scroll', close, true)
    return () => window.removeEventListener('scroll', close, true)
  }, [isOpen])

  /** Below the button, or above it near the bottom of the screen. */
  function position(button: HTMLElement) {
    const rect = button.getBoundingClientRect()
    const left = Math.max(8, Math.min(rect.right - WIDTH, window.innerWidth - WIDTH - 8))
    const isAbove = rect.bottom + HEIGHT > window.innerHeight && rect.top > window.innerHeight - rect.bottom
    setPlace(isAbove ? { left, bottom: window.innerHeight - rect.top + 4 } : { left, top: rect.bottom + 4 })
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={label}
        onClick={(event) => position(event.currentTarget)}
        className="flex min-h-[26px] min-w-[26px] items-center justify-center rounded-full hover:outline-2 hover:outline-primary pointer-coarse:-my-2 pointer-coarse:min-h-10 pointer-coarse:min-w-10"
      >
        {children}
      </button>
      <div
        ref={popover}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        style={{ width: WIDTH, maxHeight: HEIGHT, ...place }}
        onToggle={(event) => {
          setIsOpen(event.newState === 'open')
          setSearch('')
          setAsked(undefined)
        }}
        // Selecting text here must not drag the card.
        onDragStart={(event) => {
          event.preventDefault()
          event.stopPropagation()
        }}
        className="fixed inset-auto m-0 cursor-auto overflow-y-auto rounded-box border border-border bg-surface p-1.5 text-text shadow-[0_16px_40px_var(--color-menu-shadow)]"
      >
        {isOpen && (
          <>
            <input
              type="search"
              autoFocus={window.matchMedia('(pointer: fine)').matches}
              aria-label={text.picker.search}
              placeholder={text.picker.search}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault()
              }}
              className="mb-1 h-9 w-full rounded-control border border-input-border bg-surface px-2.5 text-14 pointer-coarse:h-11 pointer-coarse:text-16"
            />
            {asked && askedAway ? (
              <div role="alert" className="rounded-box border border-notice-border bg-notice px-3 py-2.5 text-13 leading-normal text-notice-text">
                <b>{askedAway.notice}</b>
                <br />
                {text.onLeave.ask}
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="secondary" size="xs" className="pointer-coarse:h-10" onClick={() => setAsked(undefined)}>
                    {text.onLeave.other}
                  </Button>
                  <Button
                    size="xs"
                    className="pointer-coarse:h-10"
                    onClick={() => {
                      onToggle(asked.id)
                      popover.current?.hidePopover()
                    }}
                  >
                    {text.onLeave.assign}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {!wanted && (
                  <button
                    type="button"
                    onClick={() => {
                      if (assigneeIds.length > 0) onClear()
                      popover.current?.hidePopover()
                    }}
                    className={row}
                  >
                    <span className="grid size-[26px] flex-none place-items-center rounded-full bg-page-tint text-muted">
                      <PersonIcon size={14} />
                    </span>
                    {text.picker.unassigned}
                    {assigneeIds.length === 0 && (
                      <span className="ml-auto text-link">
                        <CheckIcon size={15} />
                      </span>
                    )}
                  </button>
                )}
                {found.map((person) => {
                  const isAssigned = assigneeIds.includes(person.id)
                  const away = getAway(person)
                  return (
                    <button
                      key={person.id}
                      type="button"
                      aria-pressed={isAssigned}
                      onClick={() => {
                        if (!isAssigned && away) return setAsked(person)
                        onToggle(person.id)
                        popover.current?.hidePopover()
                      }}
                      className={row}
                    >
                      <PersonAvatar name={person.name} color={person.color} photo={person.photo} className="size-[26px] text-[10px] font-bold" />
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-anywhere">{person.name}</span>
                        {person.email && <span className="block truncate text-12 text-muted">{person.email}</span>}
                      </span>
                      {away && <AwayTag tooltip={away.notice}>{leave.awayUntil(away.until)}</AwayTag>}
                      {isAssigned && (
                        <span className="flex-none text-link">
                          <CheckIcon size={15} />
                        </span>
                      )}
                    </button>
                  )
                })}
                {found.length === 0 && <p className="px-2 py-1.5 text-13 text-muted">{text.picker.none}</p>}
              </>
            )}
          </>
        )}
      </div>
    </>
  )
}
