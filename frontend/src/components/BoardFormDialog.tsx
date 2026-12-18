import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { CloseIcon, SearchIcon } from './icons'
import { PersonAvatar } from './PersonAvatar'
import { TextField } from './TextField'
import { useBoards, type Board } from '../hooks/useBoards'
import { usePending } from '../hooks/usePending'
import { usePeople } from '../hooks/usePeople'
import { createBoard as text } from '../text/boards'

interface BoardFormDialogProps {
  /** The board to edit. Without it, a new board is made. */
  board?: Board
  onClose: () => void
  onSaved: (boardId: string) => void
}

/** Popup to create or edit a board. */
export function BoardFormDialog({ board: edited, onClose, onSaved }: BoardFormDialogProps) {
  const { boards, createBoard, updateBoard } = useBoards()
  const { isPending, run } = usePending()
  const { activeUsers } = usePeople()
  const titleId = useId()
  const descriptionId = useId()
  const [name, setName] = useState(edited?.name ?? '')
  const [description, setDescription] = useState(edited?.description ?? '')
  const [memberIds, setMemberIds] = useState(edited?.memberIds ?? [])
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string>()
  const nameRef = useRef<HTMLInputElement>(null)
  const query = search.trim().toLowerCase()
  const foundUsers = activeUsers.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(query))

  useEffect(() => nameRef.current?.focus(), [])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    const cleaned = name.trim()
    const isLengthValid = cleaned.length >= 2 && cleaned.length <= 80
    const isTaken = boards.some((board) => board.id !== edited?.id && board.name.toLowerCase() === cleaned.toLowerCase())
    if (!isLengthValid || isTaken) {
      setError(isLengthValid ? text.errors.nameTaken : text.errors.name)
      return nameRef.current?.focus()
    }
    const values = { name: cleaned, description: description.trim(), memberIds }
    if (edited) {
      updateBoard(edited.id, values)
      onSaved(edited.id)
    } else {
      onSaved(await run(() => createBoard(values)))
    }
  }

  return (
    <Dialog size="xl" labelledBy={titleId} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit}>
        <div className="flex items-start justify-between gap-4 px-[18px] pt-[22px] pb-1.5 tablet:px-[26px]">
          <div>
            <h2 id={titleId} className="text-20 font-bold">
              {edited ? text.editTitle : text.title}
            </h2>
            <p className="mt-1.5 text-14 text-muted">{text.intro}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={text.close}
            className="grid size-9 flex-none place-items-center rounded-control text-body hover:bg-page-tint hover:text-text"
          >
            <CloseIcon size={20} />
          </button>
        </div>
        <div className="flex flex-col gap-[18px] px-[18px] pt-4 tablet:px-[26px]">
          <TextField
            ref={nameRef}
            fieldSize="sm"
            label={text.name}
            hint={text.nameHint}
            maxLength={80}
            autoComplete="off"
            value={name}
            error={error}
            onChange={(event) => {
              setName(event.target.value)
              setError(undefined)
            }}
          />
          <div className="flex flex-col gap-1.5 text-13 font-semibold text-label">
            <label htmlFor={descriptionId}>
              {text.description} <span className="text-12 font-normal text-muted">{text.optional}</span>
            </label>
            <textarea
              id={descriptionId}
              maxLength={500}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="min-h-[72px] w-full resize-y rounded-control border border-input-border bg-surface px-3 py-2.5 text-14 font-normal text-text pointer-coarse:text-16"
            />
          </div>
          <fieldset className="min-w-0">
            <legend className="sr-only">{text.members}</legend>
            <div aria-hidden="true" className="mb-1.5 flex justify-between text-13 font-semibold text-label">
              {text.members}
              <span className="text-12 font-normal text-muted">{text.selected(memberIds.length)}</span>
            </div>
            {activeUsers.length > 0 && (
              <label className="flex h-[42px] items-center gap-2 rounded-t-box border border-b-0 border-border px-4 text-muted focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-focus">
                <SearchIcon size={16} />
                <input
                  type="search"
                  aria-label={text.searchMembers}
                  placeholder={text.searchMembers}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  // Enter would create the board.
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.preventDefault()
                  }}
                  className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
                />
              </label>
            )}
            {/* Fixed height, so the popup does not jump while searching. */}
            <div
              className={`relative overflow-y-auto border border-border p-1 text-14 ${
                activeUsers.length > 0 ? 'h-[200px] rounded-b-box' : 'rounded-box'
              }`}
            >
              {foundUsers.map((user) => (
                <label
                  key={user.id}
                  className="flex cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 hover:bg-inset"
                >
                  <input
                    type="checkbox"
                    checked={memberIds.includes(user.id)}
                    onChange={(event) =>
                      setMemberIds(
                        event.target.checked ? [...memberIds, user.id] : memberIds.filter((id) => id !== user.id),
                      )
                    }
                    className="size-[18px] flex-none accent-primary"
                  />
                  <PersonAvatar name={user.name} color={user.color} className="size-[30px] text-11 font-bold" />
                  <span className="min-w-0 wrap-anywhere">
                    <b className="font-semibold">{user.name}</b> <span className="text-13 text-muted">· {user.role}</span>
                  </span>
                </label>
              ))}
              {activeUsers.length > 0 && foundUsers.length === 0 && (
                <p role="status" className="px-3 py-2.5 text-13 wrap-anywhere text-muted">
                  {text.noMatch(search.trim())}
                </p>
              )}
              {activeUsers.length === 0 && <p className="px-3 py-2.5 text-13 text-muted">{text.noMembers}</p>}
            </div>
          </fieldset>
        </div>
        <div className="mt-[18px] flex flex-col-reverse justify-end gap-2.5 border-t border-divider px-[18px] pt-[18px] pb-[22px] tablet:flex-row tablet:px-[26px]">
          <Button variant="secondary" size="dialog" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button type="submit" size="dialog" status={isPending ? 'busy' : 'idle'} disabled={isPending}>
            {edited ? text.save : text.submit}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
