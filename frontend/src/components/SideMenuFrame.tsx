import { useLocation } from 'react-router'
import { useActiveSlide } from '../hooks/useActiveSlide'
import { SlideMarker } from './SlideMarker'
import type { ReactNode } from 'react'
import { workspaceLayout as text } from '../text/workspaceLayout'

interface SideMenuFrameProps {
  id: string
  workspaceName: string
  isOpen: boolean
  /** The board is in full screen. */
  isHidden: boolean
  children: ReactNode
}

/** Side menu with the workspace's name. Slides in on tablets and phones. */
export function SideMenuFrame({ id, workspaceName, isOpen, isHidden, children }: SideMenuFrameProps) {
  // The highlight of the open page slides from item to item.
  const { container, marker } = useActiveSlide<HTMLElement>(useLocation().pathname, '[aria-current="page"]')
  return (
    <nav
      ref={container}
      id={id}
      aria-label={text.mainMenu}
      // On computers it must not have a translate, or the popups could not leave the menu.
      className={`fixed inset-y-0 left-0 z-[70] flex w-[min(288px,86vw)] flex-none flex-col gap-0.5 overflow-y-auto bg-surface py-4 desktop:sticky desktop:top-0 desktop:z-30 desktop:h-dvh desktop:translate-none desktop:border-card-border desktop:shadow-none desktop:[transition:width_.3s_ease,padding_.3s_ease,opacity_.2s_ease,visibility_.3s] motion-reduce:[transition:none]! ${
        isHidden
          ? 'px-3 desktop:invisible desktop:w-0 desktop:overflow-hidden desktop:px-0 desktop:opacity-0'
          : 'px-3 desktop:visible desktop:w-[248px] desktop:border-r'
      } ${
        isOpen
          ? 'shadow-[0_0_40px_var(--color-drawer-shadow)] [transition:translate_.25s_ease]'
          : 'invisible -translate-x-[105%] [transition:translate_.25s_ease,visibility_0s_linear_.25s]'
      }`}
    >
      <SlideMarker ref={marker} className="rounded-control bg-primary-soft" />
      <div className="mb-4 flex items-center gap-2.5 rounded-box border border-card-border p-2">
        <span
          aria-hidden="true"
          className="grid size-[34px] flex-none place-items-center rounded-control bg-avatar text-13 font-bold text-avatar-text"
        >
          {workspaceName
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => word.charAt(0).toUpperCase())
            .join('')}
        </span>
        <span className="min-w-0 flex-1 leading-[1.3]">
          <b className="block truncate text-14">{workspaceName}</b>
          <span className="text-12 text-muted">{text.workspace}</span>
        </span>
      </div>
      {children}
    </nav>
  )
}
