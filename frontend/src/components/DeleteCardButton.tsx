import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { useBoardPaths } from '../hooks/useBoardPaths'
import { useDeleteCard } from '../hooks/useDeletedCards'
import { deletedCards as text } from '../text/deletedCards'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { TrashIcon } from './icons'

export function DeleteCardButton({ boardId, cardId }: { boardId: string; cardId: string }) {
  const remove = useDeleteCard(boardId)
  const navigate = useNavigate()
  const boardPaths = useBoardPaths()
  const titleId = useId()
  const [isAsking, setIsAsking] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [isFailed, setIsFailed] = useState(false)

  async function confirm() {
    setIsBusy(true)
    setIsFailed(false)
    try {
      await remove(cardId)
      navigate(boardPaths.board(boardId), { replace: true })
    } catch {
      setIsFailed(true)
      setIsBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsAsking(true)}
        className="flex min-h-10 w-full items-center justify-center gap-2 rounded-control border border-border text-14 font-semibold text-danger hover:bg-danger-soft"
      >
        <TrashIcon size={16} />
        {text.delete}
      </button>
      {isAsking && (
        <Dialog size="sm" labelledBy={titleId} onClose={() => setIsAsking(false)}>
          <div className="flex flex-col gap-3.5 px-[18px] py-6 tablet:px-7">
            <h2 id={titleId} className="text-19 font-bold">
              {text.confirmTitle(cardId)}
            </h2>
            <p className="text-14 leading-[1.6] text-body">{text.confirmText}</p>
            {isFailed && <p className="text-13 text-danger">{text.failed}</p>}
            <div className="flex flex-col-reverse justify-end gap-2.5 tablet:flex-row">
              <Button variant="secondary" size="bar" onClick={() => setIsAsking(false)}>
                {text.cancel}
              </Button>
              <Button variant="danger" size="bar" disabled={isBusy} onClick={confirm}>
                {text.delete}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}
