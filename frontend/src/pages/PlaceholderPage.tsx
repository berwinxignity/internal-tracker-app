import { TextLink } from '../components/TextLink'
import { useApplyTheme } from '../hooks/useTheme'
import { common, tabTitle } from '../text/common'

/** Temporary page for links to modules that are not built yet, and for unknown addresses. */
export function PlaceholderPage({ title, signInPath }: { title: string; signInPath?: string }) {
  useApplyTheme()

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-page p-6 text-center">
      <title>{tabTitle(title)}</title>
      <h1 className="text-18 font-bold">{title}</h1>
      {signInPath && (
        <TextLink to={signInPath} className="text-14">
          {common.backToSignIn}
        </TextLink>
      )}
    </main>
  )
}
