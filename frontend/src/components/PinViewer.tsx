import { useId, useRef, useState, type MouseEvent } from 'react'
import type { Author, CommentImage, Pin } from '../hooks/useCard'
import { pins as text } from '../text/pins'
import { Button } from './Button'
import { CloseIcon, TrashIcon } from './icons'
import { PersonAvatar } from './PersonAvatar'
import { PinMark } from './PinnedImage'

const MAX_PINS = 20

interface PinViewerProps {
  image: CommentImage
  person: Author
  title: string
  subtitle: string
  alt: string
  /** Pins can be added and changed. Without it, they can only be read. */
  onChange?: (pins: readonly Pin[]) => void
  onReply?: () => void
  onClose: () => void
}

/** Large view of a picture, with the notes of its pins beside it (below it on tablets and phones). */
export function PinViewer({ image, person, title, subtitle, alt, onChange, onReply, onClose }: PinViewerProps) {
  const { src, pins } = image
  const [highlighted, setHighlighted] = useState<number>()
  const [hasAdded, setHasAdded] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)
  const titleId = useId()
  const canAdd = pins.length < MAX_PINS

  function addPin(event: MouseEvent<HTMLElement>) {
    if (!canAdd) return
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
    // Pressed with the keyboard: the pin goes in the middle.
    const isKeyboard = event.detail === 0
    const toPercent = (distance: number, size: number) => Math.round((distance / size) * 1000) / 10
    const x = isKeyboard ? 50 : toPercent(event.clientX - left, width)
    const y = isKeyboard ? 50 : toPercent(event.clientY - top, height)
    setHasAdded(true)
    onChange?.([...pins, { x, y, note: '' }])
  }

  /** Shows a pin's note in the list. */
  function goTo(index: number) {
    setHighlighted(index)
    const row = listRef.current?.children[index]
    row?.scrollIntoView({ block: 'nearest' })
    row?.querySelector('input')?.focus()
  }

  return (
    <dialog
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="m-auto h-dvh max-h-none w-full max-w-none overflow-hidden bg-surface text-text backdrop:bg-dialog-scrim tablet:h-fit tablet:max-h-[calc(100dvh-48px)] tablet:w-[min(1160px,calc(100%-48px))] tablet:rounded-card tablet:shadow-[0_24px_60px_var(--color-dialog-shadow)]"
    >
      <div className="flex h-full flex-col tablet:max-h-[calc(100dvh-48px)] desktop:min-h-[460px] desktop:flex-row">
        <div className="flex flex-none items-center justify-center bg-image-backdrop p-3.5 desktop:min-w-0 desktop:flex-1 desktop:p-7">
          <div className="relative w-fit select-none">
            <img
              src={src}
              alt={alt}
              draggable={false}
              className="block max-h-[45dvh] max-w-full rounded-control desktop:max-h-[calc(100dvh-104px)]"
            />
            {onChange && (
              <button
                type="button"
                aria-label={text.add}
                onClick={addPin}
                className={`absolute inset-0 rounded-control ${canAdd ? 'cursor-crosshair' : 'cursor-default'}`}
              />
            )}
            {pins.map((pin, index) => (
              <PinMark
                key={index}
                number={index + 1}
                pin={pin}
                isHighlighted={index === highlighted}
                onHover={(isOver) => setHighlighted(isOver ? index : undefined)}
                onClick={() => goTo(index)}
              />
            ))}
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col border-border max-desktop:border-t desktop:w-[330px] desktop:flex-none desktop:border-l">
          <div className="flex items-center gap-2.5 border-b border-border px-4 py-3.5">
            <PersonAvatar {...person} className="size-8 text-11 font-bold" />
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="truncate text-14 font-bold">
                {title}
              </h2>
              <p className="text-12 text-muted">{subtitle}</p>
            </div>
            <button
              type="button"
              aria-label={text.close}
              onClick={onClose}
              className="grid size-9 flex-none place-items-center rounded-control text-body hover:bg-page-tint hover:text-text pointer-coarse:size-11"
            >
              <CloseIcon size={20} />
            </button>
          </div>
          <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 py-2">
            {onChange && (
              <p className="mt-1.5 mb-2 rounded-box border border-dashed border-card-hover bg-unread p-3 text-center text-13 font-semibold text-link-strong">
                {canAdd ? text.add : text.full(MAX_PINS)}
              </p>
            )}
            {pins.length === 0 && <p className="m-2 text-13 text-muted">{text.none}</p>}
            <ul ref={listRef}>
              {pins.map((pin, index) => (
                <li
                  key={index}
                  onMouseEnter={() => setHighlighted(index)}
                  onMouseLeave={() => setHighlighted(undefined)}
                  className={`flex items-start gap-2.5 rounded-control px-2 py-2.5 ${
                    index === highlighted ? 'bg-primary-soft' : ''
                  }`}
                >
                  <span
                    className={`grid size-6 flex-none place-items-center rounded-full bg-primary text-12 leading-none font-bold text-on-primary ${
                      onChange ? 'mt-[5px]' : ''
                    }`}
                  >
                    {index + 1}
                  </span>
                  {onChange ? (
                    <>
                      <input
                        autoFocus={hasAdded && index === pins.length - 1}
                        aria-label={text.noteFor(index + 1)}
                        placeholder={text.notePlaceholder}
                        maxLength={500}
                        value={pin.note}
                        onChange={(event) =>
                          onChange(
                            pins.map((item, position) =>
                              position === index ? { ...item, note: event.target.value } : item,
                            ),
                          )
                        }
                        className="h-[34px] min-w-0 flex-1 rounded-control border border-input-border bg-surface px-2.5 text-14 placeholder:text-muted pointer-coarse:h-10 pointer-coarse:text-16"
                      />
                      <button
                        type="button"
                        aria-label={text.remove(index + 1)}
                        onClick={() => {
                          setHighlighted(undefined)
                          onChange(pins.filter((_, position) => position !== index))
                        }}
                        className="grid size-[34px] flex-none place-items-center rounded-control text-body hover:bg-danger-soft hover:text-danger pointer-coarse:size-10"
                      >
                        <TrashIcon size={18} />
                      </button>
                    </>
                  ) : (
                    <span className="min-w-0 flex-1 text-14 leading-normal wrap-anywhere">
                      {pin.note.trim() || text.noNote}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-center justify-end gap-2.5 border-t border-border px-4 py-3.5">
            {onChange && <span className="mr-auto text-12 text-muted">{text.postHint}</span>}
            {onReply && (
              <Button variant="secondary" size="bar" onClick={onReply}>
                {text.reply}
              </Button>
            )}
            <Button size="bar" onClick={onClose}>
              {onChange ? text.done : text.close}
            </Button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
