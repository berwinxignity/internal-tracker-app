import { useState } from 'react'
import { boardMenu as text } from '../text/workspaceLayout'
import { Button } from './Button'
import { ArchiveIcon } from './icons'

/** "Archive board" in a menu. It asks first, in the same place. */
export function ArchiveBoardItem({ className, onArchive }: { className: string; onArchive: () => void }) {
  const [isAsking, setIsAsking] = useState(false)

  if (!isAsking) {
    return (
      <button type="button" className={className} onClick={() => setIsAsking(true)}>
        <ArchiveIcon size={18} />
        {text.archive}
      </button>
    )
  }

  return (
    <div role="group" aria-label={text.archive} className="px-3 py-2 text-13">
      <p className="mb-2 text-body">{text.confirmArchive}</p>
      <div className="flex gap-2">
        <Button size="xs" autoFocus onClick={onArchive}>
          {text.archiveYes}
        </Button>
        <Button variant="secondary" size="xs" onClick={() => setIsAsking(false)}>
          {text.archiveNo}
        </Button>
      </div>
    </div>
  )
}
