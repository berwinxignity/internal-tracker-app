import { useId, useState, type SubmitEvent } from 'react'
import { boardMenu } from '../text/workspaceLayout'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { TextField } from './TextField'

const text = boardMenu.confirmDelete

interface DeleteBoardDialogProps {
  name: string
  onDelete: () => void
  onClose: () => void
}

/** Asks for the board's name before it is deleted. */
export function DeleteBoardDialog({ name, onDelete, onClose }: DeleteBoardDialogProps) {
  const titleId = useId()
  const [typed, setTyped] = useState('')
  const isConfirmed = typed.trim().toLowerCase() === name.trim().toLowerCase()

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isConfirmed) onDelete()
  }

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 px-[18px] py-6 tablet:px-7 tablet:py-[26px]">
        <h2 id={titleId} className="text-19 font-bold wrap-anywhere">
          {text.title(name)}
        </h2>
        <p className="text-14 leading-[1.6] text-body">{text.intro}</p>
        <TextField
          fieldSize="sm"
          label={text.label}
          autoComplete="off"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
        <div className="flex flex-col-reverse justify-end gap-2.5 tablet:flex-row">
          <Button variant="secondary" size="bar" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button type="submit" variant="danger" size="bar" disabled={!isConfirmed}>
            {boardMenu.delete}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
