import { workspaceLayout as text } from '../../text/workspaceLayout'
import { tabTitle } from '../../text/common'

/** Temporary page for modules that are not built yet. */
export function WorkspaceComingSoonPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <title>{tabTitle(text.comingSoon)}</title>
      <h1 className="text-18 font-bold">{text.comingSoon}</h1>
    </main>
  )
}
