import type { ReactNode } from 'react'
import type { Pin } from '../hooks/useCard'
import { pins as text } from '../text/pins'

interface PinMarkProps {
  number: number
  pin: Pin
  isHighlighted?: boolean
  onHover?: (isOver: boolean) => void
  onClick: () => void
}

/** A numbered pin on a picture. Its note is shown on hover. */
export function PinMark({ number, pin, isHighlighted = false, onHover, onClick }: PinMarkProps) {
  const note = pin.note.trim() || text.noNote

  return (
    <button
      type="button"
      aria-label={text.pin(number, note)}
      data-tooltip={note}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      onClick={onClick}
      style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
      className={`absolute grid size-6 -translate-1/2 place-items-center rounded-full border-2 border-on-primary text-12 leading-none font-bold text-on-primary hover:z-[5] focus-visible:z-[5] ${
        isHighlighted
          ? 'z-[5] bg-primary-hover shadow-[0_0_0_4px_var(--color-pin-ring)]'
          : 'bg-primary shadow-[0_2px_6px_var(--color-dialog-shadow)]'
      }`}
    >
      {number}
    </button>
  )
}

interface PinnedImageProps {
  src: string
  alt: string
  pins: readonly Pin[]
  /** What a click does. */
  label: string
  onOpen: () => void
  /** Width. */
  className: string
  /** Line under the picture. */
  children: ReactNode
}

/** A picture with its pins, in a comment. A click opens it. */
export function PinnedImage({ src, alt, pins, label, onOpen, className, children }: PinnedImageProps) {
  return (
    <>
      <div className={`relative mt-2.5 rounded-box border border-border bg-inset ${className}`}>
        <button type="button" aria-label={label} onClick={onOpen} className="block w-full cursor-zoom-in">
          <img src={src} alt={alt} className="block h-auto w-full rounded-[9px]" />
        </button>
        {pins.map((pin, index) => (
          <PinMark key={index} number={index + 1} pin={pin} onClick={onOpen} />
        ))}
      </div>
      <p className="mt-1.5 text-12 text-muted">{children}</p>
    </>
  )
}
