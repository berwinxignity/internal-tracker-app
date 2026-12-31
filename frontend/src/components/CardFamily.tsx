import { useState } from 'react'
import { Link } from 'react-router'
import { useBoardPaths } from '../hooks/useBoardPaths'
import { useCardFamily } from '../hooks/useCardFamily'
import { family as text } from '../text/family'
import { MAX_CARD_TITLE } from '../validation'
import { Button } from './Button'
import { CloseIcon } from './icons'
import { Select } from './Select'

const link = 'font-semibold text-link hover:text-link-hover'

export function CardFamily({ boardId, cardId, isReadOnly }: { boardId: string; cardId: string; isReadOnly: boolean }) {
  const { parent, children, done, free, stageName, link: linkChild, unlink, leaveParent, create } = useCardFamily(boardId, cardId)
  const boardPaths = useBoardPaths()
  const [title, setTitle] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  // A card that is part of another has no children of its own.
  if (parent) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-14">
        <span className="min-w-0 wrap-anywhere">
          {text.partOf}{' '}
          <Link to={boardPaths.card(boardId, parent.id)} className={link}>
            {parent.id} · {parent.title}
          </Link>
        </span>
        {!isReadOnly && (
          <button type="button" onClick={leaveParent} className={`min-h-6 text-13 max-tablet:min-h-10 pointer-coarse:min-h-10 ${link}`}>
            {text.leave}
          </button>
        )}
      </div>
    )
  }
  if (isReadOnly && children.length === 0) return null

  async function add() {
    const name = title.trim()
    if (!name || isSaving) return
    setIsSaving(true)
    try {
      await create(name)
      setTitle('')
    } catch {
      // Not saved (a message says so). The title stays.
    }
    setIsSaving(false)
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2 text-12 font-bold tracking-[.06em] text-muted uppercase">
        {text.title}
        {children.length > 0 && <span className="normal-case">{text.progress(done, children.length)}</span>}
      </div>
      <ul className="divide-y divide-divider">
        {children.map((child) => (
          <li key={child.id} className="flex items-center gap-2 py-1.5">
            <Link to={boardPaths.card(boardId, child.id)} className={`min-w-0 flex-1 text-14 wrap-anywhere ${link}`}>
              {child.id} · {child.title}
            </Link>
            <span className="flex-none text-12 text-muted">{stageName(child.stageId)}</span>
            {!isReadOnly && (
              <button
                type="button"
                aria-label={text.unlink(child.id)}
                onClick={() => unlink(child.id)}
                className="grid size-7 flex-none place-items-center rounded-[6px] text-muted hover:bg-page-tint hover:text-danger max-tablet:size-10 pointer-coarse:size-10"
              >
                <CloseIcon size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!isReadOnly && (
        <div className="mt-2 flex flex-col gap-2">
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              add()
            }}
          >
            <input
              maxLength={MAX_CARD_TITLE}
              aria-label={text.newChild}
              placeholder={text.newChild}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="h-9 min-w-0 flex-1 rounded-control border border-input-border bg-surface px-3 text-14 pointer-coarse:text-16"
            />
            <Button type="submit" size="xs" disabled={isSaving || !title.trim()}>
              {text.add}
            </Button>
          </form>
          {free.length > 0 && (
            <Select
              label={text.link}
              value=""
              options={[{ value: '', label: text.link }, ...free.map((item) => ({ value: item.id, label: `${item.id} · ${item.title}` }))]}
              onChange={(id) => id && linkChild(id)}
            />
          )}
        </div>
      )}
    </div>
  )
}
