import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { common } from '../text/common'
import { findTimeZone, timeZoneRegions, timeZones } from '../timeZones'
import { ChevronDownIcon, GlobeIcon, SearchIcon } from './icons'

const text = common.timeZone

interface TimeZoneSelectProps {
  label: string
  /** A time zone name such as Asia/Kolkata. Empty: the default option. */
  value: string
  onChange: (value: string) => void
  /** Adds a first option with an empty value. */
  defaultLabel?: string
  className?: string
}

/** Searchable list of every world time zone. */
export function TimeZoneSelect({ label, value, onChange, defaultLabel, className = '' }: TimeZoneSelectProps) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const boxRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const selected = findTimeZone(value)

  useEffect(() => {
    if (!isOpen) return
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !boxRef.current?.contains(event.target)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [isOpen])

  const groups = useMemo(() => {
    const query = search.toLowerCase().replace('-', '−').trim()
    const found = timeZones.filter((zone) => `${zone.id} ${zone.offset} ${zone.name}`.toLowerCase().includes(query))
    return timeZoneRegions
      .map((region) => ({ region, zones: found.filter((zone) => zone.region === region) }))
      .filter((group) => group.zones.length > 0)
  }, [search])

  function close() {
    setIsOpen(false)
    setSearch('')
    buttonRef.current?.focus()
  }

  function choose(next: string) {
    onChange(next)
    close()
  }

  const option = 'flex w-full items-center gap-2.5 rounded-[6px] p-2 text-left text-13 pointer-coarse:min-h-11 '
  const optionColor = (isSelected: boolean) =>
    isSelected ? 'bg-primary-soft font-semibold text-link-strong' : 'text-text hover:bg-page-tint'

  return (
    <div
      ref={boxRef}
      className={`relative w-full ${className}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOpen) close()
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined}
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        className="flex h-[42px] w-full items-center gap-2 rounded-control border border-input-border bg-surface px-3 text-14 text-text"
      >
        <span className="text-body">
          <GlobeIcon size={16} />
        </span>
        <span className="flex-1 truncate text-left">
          {selected ? `(${selected.offset}) ${selected.name}` : (defaultLabel ?? value)}
        </span>
        <ChevronDownIcon size={16} />
      </button>
      {isOpen && (
        <div
          id={id}
          role="dialog"
          aria-label={label}
          className="absolute inset-x-0 top-[46px] z-20 overflow-hidden rounded-panel border border-input-border bg-surface shadow-[0_16px_40px_var(--color-menu-shadow)]"
        >
          <label className="flex items-center gap-2 border-b border-border px-3 py-2.5 text-muted">
            <SearchIcon size={16} />
            <input
              ref={(element) => element?.focus()}
              aria-label={text.search}
              placeholder={text.placeholder}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
            />
          </label>
          <div className="max-h-[min(300px,45dvh)] overflow-y-auto overscroll-contain p-1.5">
            {defaultLabel && !search && (
              <button type="button" aria-pressed={!value} onClick={() => choose('')} className={option + optionColor(!value)}>
                {defaultLabel}
              </button>
            )}
            {groups.map(({ region, zones }) => (
              <div key={region} role="group" aria-label={region}>
                <div className="px-2 pt-2.5 pb-1 text-11 font-bold tracking-[.08em] text-muted uppercase">{region}</div>
                {zones.map((zone) => (
                  <button
                    key={zone.id}
                    type="button"
                    aria-pressed={zone.id === value}
                    onClick={() => choose(zone.id)}
                    className={option + optionColor(zone.id === value)}
                  >
                    <span className="w-[76px] flex-none font-[family-name:ui-monospace,Menlo,monospace] text-12 text-body">
                      {zone.offset}
                    </span>
                    <span className="min-w-0 flex-1">{zone.name}</span>
                    <span className="hidden font-[family-name:ui-monospace,Menlo,monospace] text-11 whitespace-nowrap text-muted desktop:inline">
                      {zone.id}
                    </span>
                  </button>
                ))}
              </div>
            ))}
            {groups.length === 0 && <p className="p-4 text-13 text-muted">{text.none}</p>}
          </div>
          <div className="border-t border-border bg-inset px-3 py-2 text-12 text-muted">{text.note}</div>
        </div>
      )}
    </div>
  )
}
