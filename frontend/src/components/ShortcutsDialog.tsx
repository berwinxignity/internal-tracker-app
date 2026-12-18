import { useId } from 'react'
import { shortcuts as text, type ShortcutGroup } from '../text/shortcuts'
import { Dialog } from './Dialog'
import { CloseIcon } from './icons'
import { Key } from './Key'

interface ShortcutsDialogProps {
  groups: readonly ShortcutGroup[]
  onClose: () => void
  /** Shows the welcome guide again. Left out where there is no guide. */
  onShowGuide?: () => void
}

export function ShortcutsDialog({ groups, onClose, onShowGuide }: ShortcutsDialogProps) {
  const titleId = useId()

  return (
    <Dialog size="md" labelledBy={titleId} onClose={onClose}>
      <div className="p-[22px]">
        <div className="mb-1.5 flex items-center justify-between">
          <h2 id={titleId} className="text-18 font-bold">
            {text.title}
          </h2>
          <button
            type="button"
            aria-label={text.close}
            onClick={onClose}
            className="grid size-8 place-items-center rounded-control text-body hover:bg-page-tint hover:text-text pointer-coarse:size-11"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        <p className="mb-2 text-13 text-muted">{text.intro}</p>
        {groups.map(({ title, items }) => (
          <section key={title}>
            <h3 className="mt-3.5 mb-0.5 text-12 font-bold tracking-[.06em] text-muted uppercase">{title}</h3>
            <ul>
              {items.map(({ what, keys }) => (
                <li key={what} className="flex items-center gap-2.5 border-b border-divider py-[7px] text-14 text-label">
                  <span className="flex-1">{what}</span>
                  {keys.map((key) => (
                    <Key key={key}>{key}</Key>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {onShowGuide && (
          <button
            type="button"
            onClick={onShowGuide}
            className="mt-4 h-9 text-14 font-semibold text-link hover:text-link-hover pointer-coarse:h-11"
          >
            {text.showGuide}
          </button>
        )}
      </div>
    </Dialog>
  )
}
