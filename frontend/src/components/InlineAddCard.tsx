import { useRef, useState } from 'react'
import { isDueDate, MIN_DUE } from '../dates'
import { formatShortDate } from '../formatDate'
import { useKanban } from '../hooks/useKanban'
import type { Member } from '../hooks/usePeople'
import { useShowMessage } from '../hooks/useShowMessage'
import { addCard as text } from '../text/addCard'
import { common } from '../text/common'
import { MAX_CARD_TITLE } from '../validation'
import { AssigneePicker } from './AssigneePicker'
import { Button } from './Button'
import { CalendarIcon, PersonIcon, PlusIcon } from './icons'
import { PersonAvatar } from './PersonAvatar'

interface InlineAddCardProps {
  boardId: string
  stageId: string
  /** Everyone with access to the board. */
  people: readonly Member[]
}

/** "Add card" under a column: a title, and if wanted a due date and assignees. */
export function InlineAddCard({ boardId, stageId, people }: InlineAddCardProps) {
  const { addCard, updateCard } = useKanban(boardId)
  const showMessage = useShowMessage()
  const [isOpen, setIsOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const [assigneeIds, setAssigneeIds] = useState<readonly string[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const isCreating = useRef(false)
  const assigned = people.filter((person) => assigneeIds.includes(person.id))

  function close() {
    setIsOpen(false)
    setTitle('')
    setDue('')
    setAssigneeIds([])
  }

  async function save() {
    const cardTitle = title.trim()
    if (!cardTitle || isCreating.current) return // Enter twice must not add the card twice
    if (due && !isDueDate(due)) return showMessage(common.dueInvalid)
    isCreating.current = true
    setIsSaving(true)
    try {
      const card = await addCard({ title: cardTitle, stageId, assigneeIds })
      if (due) updateCard(card.id, { due })
      close()
    } catch {
      // Not saved (a message says so). Everything typed stays.
    }
    isCreating.current = false
    setIsSaving(false)
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex min-h-9 flex-none items-center gap-2 rounded-control px-2 text-left text-13 font-semibold text-body hover:bg-border hover:text-text pointer-coarse:min-h-11"
      >
        <PlusIcon size={15} />
        {text.inline.open}
      </button>
    )
  }

  const iconButton = 'flex min-h-8 min-w-8 items-center justify-center gap-1 rounded-[6px] px-1 text-muted hover:bg-page-tint hover:text-text pointer-coarse:min-h-10 pointer-coarse:min-w-10'

  return (
    <form
      className="flex flex-none flex-col gap-2 rounded-box border border-primary bg-surface p-2.5"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      onKeyDown={(event) => {
        // Esc in the people list closes the list only.
        const inList = (event.target as Element).closest('[popover]')
        if (event.key === 'Escape' && !inList) close()
      }}
    >
      <textarea
        autoFocus
        rows={2}
        maxLength={MAX_CARD_TITLE}
        aria-label={text.cardTitle}
        placeholder={text.inline.placeholder}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
          event.preventDefault()
          void save()
        }}
        className="w-full resize-none bg-transparent text-14 leading-[1.4] text-text outline-none placeholder:text-muted pointer-coarse:text-16"
      />
      <div className="flex flex-wrap items-center gap-1">
        <span data-tooltip={text.due} className={`relative ${iconButton}`}>
          <CalendarIcon size={16} />
          {due && isDueDate(due) && <span className="text-12 font-semibold text-text">{formatShortDate(due)}</span>}
          {/* Unseen, over the icon: a press opens the device's own calendar. */}
          <input
            type="date"
            aria-label={text.due}
            min={MIN_DUE}
            max="9999-12-31"
            value={due}
            onChange={(event) => setDue(event.target.value)}
            onClick={(event) => event.currentTarget.showPicker?.()}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </span>
        <AssigneePicker
          label={text.inline.assign}
          assigneeIds={assigneeIds}
          onToggle={(id) => setAssigneeIds((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]))}
          onClear={() => setAssigneeIds([])}
          people={people}
        >
          {assigned.length > 0 ? (
            <span className="flex pl-1.5">
              {assigned.map((person) => (
                <PersonAvatar key={person.id} name={person.name} color={person.color} photo={person.photo} className="-ml-1.5 size-6 border-2 border-surface text-[9px] font-bold" />
              ))}
            </span>
          ) : (
            <span className="text-muted">
              <PersonIcon size={16} />
            </span>
          )}
        </AssigneePicker>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="xs" disabled={isSaving || !title.trim()} className="pointer-coarse:h-10">
          {text.inline.submit}
        </Button>
        <Button variant="secondary" size="xs" onClick={close} className="pointer-coarse:h-10">
          {text.inline.cancel}
        </Button>
      </div>
    </form>
  )
}
