import { useId, useState } from 'react'
import { useSavedReplies } from '../hooks/usePersonal'
import { personal as text } from '../text/personal'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { TrashIcon } from './icons'

const field = 'w-full rounded-control border border-input-border bg-surface px-3 py-2 text-14'

/** The person's own saved replies: use one in the comment being written, or add and delete them. */
export function SavedRepliesDialog({ onUse, onClose }: { onUse: (body: string) => void; onClose: () => void }) {
  const { replies, add, remove } = useSavedReplies()
  const [name, setName] = useState('')
  const [body, setBody] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const titleId = useId()

  async function save() {
    setIsSaving(true)
    try {
      await add(name.trim(), body.trim())
      setName('')
      setBody('')
    } catch {
      // Not saved (a message says so). What was typed stays.
    }
    setIsSaving(false)
  }

  return (
    <Dialog size="md" labelledBy={titleId} onClose={onClose}>
      <div className="flex flex-col gap-3 px-[18px] py-[18px] tablet:px-[22px] tablet:py-[22px]">
        <div>
          <h2 id={titleId} className="text-20 font-bold">
            {text.replies}
          </h2>
          <p className="text-13 text-muted">{text.repliesHint}</p>
        </div>
        {replies.length === 0 && <p className="text-14 text-muted">{text.none}</p>}
        <ul className="divide-y divide-divider">
          {replies.map((reply) => (
            <li key={reply.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <b className="block truncate text-14">{reply.name}</b>
                <span className="block truncate text-13 text-muted">{reply.body}</span>
              </span>
              <Button variant="secondary" size="xs" onClick={() => onUse(reply.body)}>
                {text.use}
              </Button>
              <button
                type="button"
                aria-label={text.remove(reply.name)}
                onClick={() => remove(reply.id)}
                className="grid size-8 flex-none place-items-center rounded-control text-body hover:bg-danger-soft hover:text-danger pointer-coarse:size-10"
              >
                <TrashIcon size={17} />
              </button>
            </li>
          ))}
        </ul>
        <h3 className="text-13 font-bold">{text.newTitle}</h3>
        <input maxLength={60} aria-label={text.name} placeholder={text.name} value={name} onChange={(event) => setName(event.target.value)} className={field} />
        <textarea rows={3} maxLength={2000} aria-label={text.body} placeholder={text.body} value={body} onChange={(event) => setBody(event.target.value)} className={field} />
        <div className="flex justify-end gap-2 max-tablet:flex-col-reverse">
          <Button variant="secondary" size="xs" className="max-tablet:h-10" onClick={onClose}>
            {text.close}
          </Button>
          <Button size="xs" className="max-tablet:h-10" disabled={isSaving || !name.trim() || !body.trim()} onClick={save}>
            {text.add}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
