import { useState } from 'react'
import { useShortcuts } from '../hooks/useShortcuts'
import { addCard as text } from '../text/addCard'
import { AddCardDialog } from './AddCardDialog'
import { Button } from './Button'
import { PlusIcon } from './icons'
import { Key } from './Key'

/** The "Add a card" button in the top-left corner of a page, with its popup and the C key. */
export function AddCardButton({ boardId, className = '' }: { boardId?: string; className?: string }) {
  const [isAdding, setIsAdding] = useState(false)
  useShortcuts({ c: () => setIsAdding(true) })

  return (
    <>
      <Button size="bar" onClick={() => setIsAdding(true)} className={`flex-none gap-2 rounded-full ${className}`}>
        <PlusIcon size={18} />
        {text.open}
        <span className="pointer-coarse:hidden">
          <Key isSmall>{text.key}</Key>
        </span>
      </Button>
      {isAdding && <AddCardDialog initialBoardId={boardId} onClose={() => setIsAdding(false)} />}
    </>
  )
}
