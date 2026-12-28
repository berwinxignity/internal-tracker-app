import { useId, useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router'
import { useBoards } from '../hooks/useBoards'
import { getKanban, useAllKanbans, useMoveCardToBoard, type Card } from '../hooks/useKanban'
import { usePeople } from '../hooks/usePeople'
import { useShowMessage } from '../hooks/useShowMessage'
import { useTenant } from '../hooks/useTenant'
import { paths } from '../paths'
import { cardPage } from '../text/cardPage'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { ErrorMessage } from './ErrorMessage'
import { Select } from './Select'

const text = cardPage.move
const fieldLabel = 'mb-1.5 block text-13 font-semibold text-label'

interface MoveCardDialogProps {
  boardId: string
  card: Card
  onClose: () => void
}

/** Workspace Admins move an open card to another active board, then see it there. */
export function MoveCardDialog({ boardId, card, onClose }: MoveCardDialogProps) {
  const navigate = useNavigate()
  const showMessage = useShowMessage()
  const { tenantId } = useTenant()
  const { boards } = useBoards()
  const { members } = usePeople()
  const kanbans = useAllKanbans()
  const moveCard = useMoveCardToBoard()
  const titleId = useId()
  const [toId, setToId] = useState('')
  const [stageId, setStageId] = useState('')
  const [isMissing, setIsMissing] = useState(false)
  const from = boards.find(({ id }) => id === boardId)
  const others = boards.filter(({ id }) => id !== boardId)
  const to = others.find(({ id }) => id === toId)
  const stages = to ? getKanban(kanbans, tenantId, to.id).stages : []
  const lost = to ? members.filter(({ id }) => card.assigneeIds.includes(id) && !to.memberIds.includes(id)) : []
  const lostNames = new Intl.ListFormat('en', { type: 'conjunction' }).format(lost.map(({ name }) => name))

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!from || !to || !stageId) return setIsMissing(true)
    moveCard(card, from, to, stageId)
    showMessage(text.done(card.id, to.name))
    navigate(paths.workspaceCard(tenantId, to.id, card.id), { replace: true })
  }

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 px-[18px] py-6 tablet:px-7 tablet:py-[26px]">
        <div>
          <h2 id={titleId} className="text-19 font-bold">
            {text.title}
          </h2>
          <p className="mt-1.5 text-14 leading-[1.55] wrap-anywhere text-body">
            {card.id} · {card.title}
          </p>
        </div>
        {others.length === 0 ? (
          <p className="text-14 text-muted">{text.noBoards}</p>
        ) : (
          <>
            <div>
              <span className={fieldLabel}>{text.board}</span>
              <Select
                label={text.board}
                value={toId}
                options={[{ value: '', label: text.choose }, ...others.map(({ id, name }) => ({ value: id, label: name }))]}
                onChange={(id) => {
                  setToId(id)
                  // Starts in the first stage of the board, as new cards do.
                  setStageId(id ? (getKanban(kanbans, tenantId, id).stages[0]?.id ?? '') : '')
                }}
              />
            </div>
            {isMissing && !to && <ErrorMessage>{text.chooseFirst}</ErrorMessage>}
            {to && (
              <div>
                <span className={fieldLabel}>{text.stage}</span>
                <Select
                  label={text.stage}
                  value={stageId}
                  options={stages.map(({ id, name }) => ({ value: id, label: name }))}
                  onChange={setStageId}
                />
              </div>
            )}
            {to && lost.length > 0 && (
              <div className="rounded-box border border-notice-border bg-notice p-3 text-13 leading-normal wrap-anywhere text-notice-text">
                {text.unassigned(lostNames, to.name)}
              </div>
            )}
            <p className="text-13 text-muted">{text.keeps}</p>
          </>
        )}
        <div className="flex flex-col-reverse justify-end gap-2.5 tablet:flex-row">
          <Button variant="secondary" size="bar" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button type="submit" size="bar" disabled={others.length === 0}>
            {text.submit}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
