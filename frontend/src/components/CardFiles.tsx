import { useId, useRef, useState, type DragEvent } from 'react'
import { toDay } from '../dates'
import { formatFileSize, isFileSizeAllowed } from '../files'
import { formatDate } from '../formatDate'
import { fileAddress, useCardFiles } from '../hooks/useCardFiles'
import { cardPage } from '../text/cardPage'
import { CloseIcon } from './icons'

const text = cardPage.files

/** Files of a card: download, add (press or drop) and remove. */
export function CardFiles({ cardId, isReadOnly }: { cardId: string; isReadOnly: boolean }) {
  const { files, isFailed, add, remove } = useCardFiles(cardId)
  const [isOver, setIsOver] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [isTooBig, setIsTooBig] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const titleId = useId()

  async function take(chosen: readonly File[]) {
    if (isAdding || chosen.length === 0) return
    setIsTooBig(!chosen.every(isFileSizeAllowed))
    setIsAdding(true)
    await add(chosen.filter(isFileSizeAllowed))
    setIsAdding(false)
  }

  const isFileDrag = (event: DragEvent) => !isReadOnly && event.dataTransfer.types.includes('Files')

  if (isReadOnly && !files?.length) return null
  return (
    <section
      aria-labelledby={titleId}
      onDragOver={(event) => {
        if (!isFileDrag(event)) return
        event.preventDefault()
        setIsOver(true)
      }}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setIsOver(false)
      }}
      onDrop={(event) => {
        if (!isFileDrag(event)) return
        event.preventDefault()
        setIsOver(false)
        void take([...event.dataTransfer.files])
      }}
      className={`rounded-box ${isOver ? 'outline-2 outline-offset-4 outline-primary outline-dashed' : ''}`}
    >
      <h3 id={titleId} className="mb-1.5 text-12 font-bold tracking-[.06em] text-muted uppercase">
        {text.title}
      </h3>
      {isFailed && <p className="text-13 text-danger">{text.loadFailed}</p>}
      <ul>
        {files?.map((file) => (
          <li key={file.id} className="flex items-center gap-2 py-1 text-13 text-muted pointer-coarse:min-h-11">
            <span className="min-w-0 flex-1 wrap-anywhere">
              <a href={fileAddress(file.id)} download={file.name} className="font-semibold text-primary hover:text-primary-hover">
                {file.name}
              </a>{' '}
              · {formatFileSize(file.size)} · {file.by} · {formatDate(toDay(file.at))}
            </span>
            {!isReadOnly && file.canRemove && (
              <button
                type="button"
                aria-label={text.remove(file.name)}
                data-tooltip={text.removeTitle}
                onClick={() => void remove(file)}
                className="grid size-7 flex-none place-items-center rounded-[6px] text-muted hover:bg-page-tint hover:text-danger max-tablet:size-10 pointer-coarse:size-10"
              >
                <CloseIcon size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!isReadOnly && files && (
        <>
          <button
            type="button"
            disabled={isAdding}
            onClick={() => input.current?.click()}
            className="text-13 font-semibold text-primary hover:text-primary-hover max-tablet:min-h-10 pointer-coarse:min-h-10"
          >
            {isAdding ? text.adding : text.add}
          </button>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            onChange={(event) => {
              void take([...(event.target.files ?? [])])
              event.target.value = '' // the same file can be chosen again
            }}
          />
        </>
      )}
      {isTooBig && (
        <p role="alert" className="mt-1 text-13 text-danger">
          {text.tooBig}
        </p>
      )}
    </section>
  )
}
