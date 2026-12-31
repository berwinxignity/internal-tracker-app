import { useId, useState } from 'react'
import { usePrivateNote } from '../hooks/usePersonal'
import { personal as text } from '../text/personal'
import { Button } from './Button'

export function CardPrivateNote({ cardId }: { cardId: string }) {
  const { saved, save } = usePrivateNote(cardId)
  const [draft, setDraft] = useState<string>()
  const titleId = useId()
  if (saved === undefined) return null
  const value = draft ?? saved
  const isChanged = value.trim() !== saved

  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="text-12 font-bold tracking-[.06em] text-muted uppercase">
        {text.noteTitle}
      </h3>
      <p className="mb-2 text-12 text-muted">{text.noteHint}</p>
      <textarea
        rows={2}
        maxLength={2000}
        aria-labelledby={titleId}
        placeholder={text.notePlaceholder}
        value={value}
        onChange={(event) => setDraft(event.target.value)}
        className="w-full rounded-control border border-input-border bg-surface px-3 py-2 text-14"
      />
      {isChanged && (
        <div className="mt-2 flex justify-end">
          <Button size="xs" onClick={() => save(value).then(() => setDraft(undefined))}>
            {text.noteSave}
          </Button>
        </div>
      )}
    </section>
  )
}
