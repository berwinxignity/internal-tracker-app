import { common } from '../text/common'

/** While the backend is asked who is signed in. */
export function Loading() {
  return (
    <p role="status" className="grid min-h-dvh place-items-center bg-page text-14 text-muted">
      {common.loading}
    </p>
  )
}
